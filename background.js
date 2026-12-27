/* PICKCAT Plus · 扩展后台网络出口。AI 统计只写入用量、功能与所选模型。 */
importScripts('ai-usage.js');

// 首次安装打开扩展内页。升级、浏览器重启、手动重看都不重新发放齿轮提示。
const GEAR_HINT_KEY = 'pickcat_gear_hint_v1';
function openWelcome() {
    return chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
    if (reason !== 'install') return;
    try {
        await chrome.storage.local.set({ [GEAR_HINT_KEY]: true });
    } catch { /* 存储不可用时仍然展示欢迎页。 */ }
    try {
        await openWelcome();
    } catch { /* 用户仍可从「关于」手动打开。 */ }
});

// 多个社区页同时进入前台时，只有第一个能领取提示。写入完成后才通知页面。
let claimingHint = false;
async function claimGearHint() {
    if (claimingHint) return false;
    claimingHint = true;
    try {
        const state = await chrome.storage.local.get(GEAR_HINT_KEY);
        if (state[GEAR_HINT_KEY] !== true) return false;
        await chrome.storage.local.remove(GEAR_HINT_KEY);
        return true;
    } finally {
        claimingHint = false;
    }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (msg?.type === 'pickcat-welcome') {
        openWelcome().then(() => sendResponse(true), () => sendResponse(false));
    } else if (msg?.type === 'pickcat-gear-hint') {
        claimGearHint().then(sendResponse, () => sendResponse(false));
    } else return false;
    return true;
});

// 站点配色、尺寸与 CSS 共用一个存储键，跨标签页按提交顺序合并字段。
let themeWrites = Promise.resolve();
async function saveThemeFields(delta) {
    const { pickcatSiteTheme: current } = await chrome.storage.local.get('pickcatSiteTheme');
    const next = { ...current };
    for (const group of ['colors', 'header', 'footer', 'aside', 'main', 'card']) {
        if (delta[group] && typeof delta[group] === 'object') next[group] = { ...next[group], ...delta[group] };
    }
    if (typeof delta.css === 'string') next.css = delta.css;
    await chrome.storage.local.set({ pickcatSiteTheme: next });
}
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (msg?.type !== 'pickcat-theme-patch' || sender?.id !== chrome.runtime.id || !msg.delta) return false;
    const saving = themeWrites.then(() => saveThemeFields(msg.delta));
    themeWrites = saving.catch(() => {});
    saving.then(() => respond(true), () => respond(false));
    return true;
});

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
 *   · 45 秒超时、响应上限 512KB
 *   · 只认 OpenAI 兼容的 /chat/completions 形态
 * ------------------------------------------------------------------------ */
const AI_TIMEOUT = 45000;
const AI_MAX_BYTES = 512 * 1024;

function aiFail(msg) {
    return { ok: false, error: String(msg || 'AI 请求失败') };
}

const AI_INFLIGHT = new Map();

// 同一个 service worker 串行合并多标签页结果。统计失败不丢弃已付费的回答。
let usageWrites = Promise.resolve();
function recordUsage(feature, model, usage) {
    const now = new Date();
    usageWrites = usageWrites.then(async () => {
        const key = PickcatUsage.key;
        const current = await chrome.storage.local.get(key);
        const next = PickcatUsage.record(current[key], now, feature, model, usage);
        await chrome.storage.local.set({ [key]: next });
        return true;
    }).catch(() => false);
    return usageWrites;
}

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
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, AI_TIMEOUT);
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

        const usage = PickcatUsage.normalize(data?.usage);
        const choice = data?.choices?.[0];
        const content = choice?.message?.content;
        const hasText = typeof content === 'string' && content.trim();
        // 被截断或缺少正文的回复也可能已经产生用量。无正文且无用量的错误包不计入。
        const recorded = (hasText || usage) &&
            await recordUsage(req.feature, model === key ? '自定义模型' : model, usage);
        if (!hasText) return aiFail('接口没有返回内容');

        return {
            ok: true,
            text: content,
            model: data.model || model,
            finish_reason: choice.finish_reason ?? null,
            usage, recorded
        };
    } catch (e) {
        if (e && e.name === 'AbortError') return aiFail(timedOut ? '请求超时（45 秒）' : '已停止');
        return aiFail((e && e.message) || '网络错误');
    } finally {
        clearTimeout(timer);
        if (rid) AI_INFLIGHT.delete(rid);
    }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (sender?.id && sender.id !== chrome.runtime.id) return false;
    const scope = sender?.documentId || sender?.tab?.id || 'extension';
    if (msg && msg.type === 'pickcat-ai-cancel') {
        const cid = String((msg.payload && msg.payload.id) || '');
        const c = cid ? AI_INFLIGHT.get(scope + '/' + cid) : null;
        if (c) {
            try { c.abort(); } catch (e) {}
        }
        sendResponse({ ok: true, aborted: !!c });
        return true;
    }
    if (!msg || msg.type !== 'pickcat-ai') return false;
    const payload = msg.payload || {};
    handleAi({ ...payload, id: scope + '/' + payload.id }).then(sendResponse, (e) => sendResponse(aiFail(e && e.message)));
    return true;
});
