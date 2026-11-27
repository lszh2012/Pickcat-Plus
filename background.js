/* ==========================================================================
   PICKCAT Plus · 网络出口（background service worker）
   职责：替创意工坊插件发 HTTP 请求。
   为什么要有它：
     1) content script 的 fetch 会带上页面 origin，跨域被 CORS 挡；
        service worker 有 host_permissions，可以不受 CORS 限制。
     2) 沙盒页面被 CSP 设成 connect-src 'none'，插件自己根本连不上网，
        想联网只能走这条唯一出口 —— 这是浏览器强制的，不是我们说了算。

   出口规则（写死，改这里才算数）：
     · 只允许 https
     · 只允许 GET / POST / PUT / PATCH / DELETE
     · 一律不带 Cookie（credentials: 'omit'）
     · 30 秒超时
     · 响应体上限 512KB，超了直接掐断
     · 只回传 status / 少量响应头 / 响应文本
   ========================================================================== */

const NET_TIMEOUT = 30000;
const NET_MAX_BYTES = 512 * 1024;
const NET_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

function fail(msg) {
    return { ok: false, error: String(msg || '网络请求失败') };
}

async function handleNet(req) {
    let u;
    try {
        u = new URL(String(req.url || ''));
    } catch (e) {
        return fail('非法 URL');
    }
    if (u.protocol !== 'https:') return fail('只允许 https 请求');

    const method = String(req.method || 'GET').toUpperCase();
    if (NET_METHODS.indexOf(method) === -1) return fail('不允许的请求方法：' + method);

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), NET_TIMEOUT);
    try {
        const res = await fetch(u.toString(), {
            method: method,
            headers: (req.headers && typeof req.headers === 'object') ? req.headers : {},
            body: (method === 'GET' || method === 'DELETE') ? undefined : req.body,
            credentials: 'omit',      // 绝不带上任何 Cookie
            cache: 'no-store',
            redirect: 'follow',
            signal: ctrl.signal
        });

        const reader = res.body ? res.body.getReader() : null;
        let text = '';
        if (reader) {
            const decoder = new TextDecoder('utf-8');
            let total = 0;
            for (;;) {
                const step = await reader.read();
                if (step.done) break;
                total += step.value.length;
                if (total > NET_MAX_BYTES) {
                    try { reader.cancel(); } catch (e) { /* ignore */ }
                    return fail('响应超过 512KB，已中断');
                }
                text += decoder.decode(step.value, { stream: true });
            }
            text += decoder.decode();
        } else {
            text = await res.text();
            if (text.length > NET_MAX_BYTES) return fail('响应超过 512KB，已中断');
        }

        return {
            ok: true,
            status: res.status,
            statusText: res.statusText || '',
            url: res.url || u.toString(),
            headers: {
                'content-type': res.headers.get('content-type') || '',
                'x-request-id': res.headers.get('x-request-id') || '',
                'retry-after': res.headers.get('retry-after') || ''
            },
            body: text
        };
    } catch (e) {
        if (e && e.name === 'AbortError') return fail('请求超时（30 秒）');
        return fail((e && e.message) || '网络错误');
    } finally {
        clearTimeout(timer);
    }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || msg.type !== 'pickcat-net') return false;
    // 只接受来自本扩展页面的请求
    if (sender && sender.id && sender.id !== chrome.runtime.id) return false;
    handleNet(msg.payload || {}).then(sendResponse, (e) => sendResponse(fail(e && e.message)));
    return true;   // 异步回包
});

/* --------------------------------------------------------------------------
 * 内置 AI 助手的网络出口
 *
 * 内容脚本直接 fetch 到 api.deepseek.com 会带上页面 origin，被 CORS 挡；
 * service worker 有 host_permissions，可以不受 CORS 限制。
 *
 * 硬规则：
 *   · 只允许 https
 *   · Key 只在内存里过一手，不写日志、不回传
 *   · 30 秒超时、响应上限 512KB
 *   · 只认 OpenAI 兼容的 /chat/completions 形态
 * ------------------------------------------------------------------------ */
const AI_TIMEOUT = 45000;
const AI_MAX_BYTES = 512 * 1024;

function aiFail(msg) {
    return { ok: false, error: String(msg || 'AI 请求失败') };
}

const AI_INFLIGHT = new Map();

async function handleAi(req) {
    const base = String(req.base || '').trim();
    const key = String(req.key || '').trim();
    const model = String(req.model || '').trim();
    const messages = Array.isArray(req.messages) ? req.messages : null;

    if (!base) return aiFail('没有配置接口地址');
    if (!key) return aiFail('没有配置 API Key');
    if (!model) return aiFail('没有选择模型');
    if (!messages || !messages.length) return aiFail('没有要发送的内容');

    let u;
    try {
        u = new URL(base);
    } catch (e) {
        return aiFail('接口地址不是合法 URL');
    }
    if (u.protocol !== 'https:') return aiFail('只允许 https 接口');

    const payload = {
        model: model,
        messages: messages,
        temperature: typeof req.temperature === 'number' ? req.temperature : 0.3,
        max_tokens: Math.max(64, Math.min(4000, Number(req.maxTokens) || 1200)),
        stream: false
    };

    const ctrl = new AbortController();
    const rid = String(req.id || '');
    if (rid) AI_INFLIGHT.set(rid, ctrl);
    const timer = setTimeout(() => ctrl.abort(), AI_TIMEOUT);
    try {
        const res = await fetch(u.toString(), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + key
            },
            body: JSON.stringify(payload),
            credentials: 'omit',
            cache: 'no-store',
            signal: ctrl.signal
        });

        const text = await res.text();
        if (text.length > AI_MAX_BYTES) return aiFail('响应超过 512KB，已中断');

        if (res.status === 401 || res.status === 403) {
            return aiFail('API Key 不对或没权限（' + res.status + '）');
        }
        if (res.status === 402) return aiFail('账户余额不足或没开通');
        if (res.status === 429) return aiFail('请求太频繁了，等一会再试');
        if (res.status >= 500) return aiFail('对方服务器出错（' + res.status + '）');

        let data = null;
        try {
            data = JSON.parse(text);
        } catch (e) {
            return aiFail(res.ok ? '接口返回的不是 JSON' : '接口报错（' + res.status + '）');
        }

        if (!res.ok) {
            const em = (data && data.error && (data.error.message || data.error)) || data.message;
            return aiFail(typeof em === 'string' ? em : ('接口报错（' + res.status + '）'));
        }

        const choice = data && data.choices && data.choices[0];
        const content = choice && choice.message && choice.message.content;
        if (typeof content !== 'string' || !content.trim()) {
            return aiFail('接口没有返回内容');
        }

        const usage = data.usage || null;
        return {
            ok: true,
            text: content,
            model: data.model || model,
            usage: usage ? { in: usage.prompt_tokens || 0, out: usage.completion_tokens || 0 } : null
        };
    } catch (e) {
        if (e && e.name === 'AbortError') return aiFail('请求超时（45 秒）');
        return aiFail((e && e.message) || '网络错误');
    } finally {
        clearTimeout(timer);
        if (rid) AI_INFLIGHT.delete(rid);
    }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === 'pickcat-ai-cancel') {
        const cid = String((msg.payload && msg.payload.id) || '');
        const c = cid ? AI_INFLIGHT.get(cid) : null;
        if (c) {
            try { c.abort(); } catch (e) {}
            AI_INFLIGHT.delete(cid);
        }
        sendResponse({ ok: true, aborted: !!c });
        return true;
    }
    if (!msg || msg.type !== 'pickcat-ai') return false;
    if (sender && sender.id && sender.id !== chrome.runtime.id) return false;
    handleAi(msg.payload || {}).then(sendResponse, (e) => sendResponse(aiFail(e && e.message)));
    return true;
});

/* --------------------------------------------------------------------------
 * 打开扩展内部的页面（比如整页创意工坊）
 *
 * 为什么不让内容脚本直接 window.open('chrome-extension://…/workshop.html')：
 * 内容脚本跑在站点 origin 下，Chrome 会把这种跳转拦成
 * ERR_BLOCKED_BY_CLIENT —— 除非把页面加进 web_accessible_resources，
 * 而那等于允许任何网页用 iframe 套住我们的页面（点击劫持），不划算。
 * 让 service worker 开新标签页就没有这个问题：发起方是扩展自己。
 * ------------------------------------------------------------------------ */
const OPENABLE_PAGES = {
    workshop: 'workshop.html'
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || msg.type !== 'pickcat-open') return false;
    if (sender && sender.id && sender.id !== chrome.runtime.id) return false;

    const page = OPENABLE_PAGES[(msg.payload && msg.payload.page) || ''];
    if (!page) {
        sendResponse({ ok: false, error: '未知页面：' + ((msg.payload && msg.payload.page) || '(空)') });
        return true;
    }

    try {
        chrome.tabs.create({ url: chrome.runtime.getURL(page) }, (tab) => {
            if (chrome.runtime.lastError) {
                sendResponse({ ok: false, error: chrome.runtime.lastError.message });
            } else {
                sendResponse({ ok: true, tabId: tab && tab.id });
            }
        });
    } catch (e) {
        sendResponse({ ok: false, error: (e && e.message) || '打开失败' });
    }
    return true;
});
