/* AI 抽屉。沿用原设置抽屉的双向滑出和 Shadow DOM，角色与抽屉独立显示。 */
const PickcatAssistantUI = (() => {
    const tokens = `
        :host {
            all: initial;
            /* 和站点同一套 token：中性灰阶 + brand-500 红，见 shequ.pickcat.com 的 --ui-* */
            --primary: #fa322d;
            --primary-weak: rgba(250, 50, 45, 0.12);
            --bg-glass: rgba(255, 255, 255, 0.96);
            --bg-card: #f4f4f4;
            --bg-sunken: #fafafa;
            --text-main: #1a1a1a;
            --text-muted: #8a8a8a;
            --border: #e6e6e6;
            --switch-bg: #d4d4d4;
            --danger: #d92d20;
            --radius-card: 12px;
            --border-ctl: rgba(0,0,0,.14);
            --on-primary: white;
            --float-shadow: 0 24px 64px rgba(0,0,0,.5);
            --drawer-shadow: 0 18px 44px rgba(0,0,0,.45);
            --radius-ctl: 8px;
            --panel-width: min(520px, 96vw);
            --scroll-thumb: rgba(0, 0, 0, 0.16);
            --scroll-thumb-hover: rgba(0, 0, 0, 0.32);
            font-family: system-ui, -apple-system, sans-serif;
        }
        :host(.pickcat-dark) {
            --bg-glass: rgba(26, 26, 26, 0.96);
            --bg-card: #2b2b2b;
            --bg-sunken: #1f1f1f;
            --text-main: #ebebeb;
            --text-muted: #a8a8a8;
            --text-dimmed: #8f8f8f;
            --border: #2b2b2b;
            --border-ctl: rgba(255,255,255,.16);
            --switch-bg: #4a4a4a;
            --danger: #ff6b6b;
            --scroll-thumb: rgba(255, 255, 255, 0.14);
            --scroll-thumb-hover: rgba(255, 255, 255, 0.30);
        }
        *, *::before, *::after { box-sizing: border-box; }
        [hidden], #petPanel [hidden] { display: none; }
        button, textarea { font: inherit; color: inherit; }
        button { padding: 0; background: none; border: 0; cursor: pointer; }
        button:disabled { opacity: .55; cursor: default; }
        button:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
        svg { display: block; width: 20px; height: 20px; flex-shrink: 0; }
        :focus { outline-color: var(--primary); }
        :where(div, textarea, pre) { scrollbar-width: thin; scrollbar-color: var(--scroll-thumb) transparent; }
    `;
    const css = tokens + `
        .pet-root { position: fixed; z-index: 2147483000; }
        .pet-btn {
            display: block; touch-action: none; cursor: grab; height: min(var(--pet-h, 138px), 92dvh);
            opacity: var(--pet-op, 1); filter: drop-shadow(0 10px 22px rgba(0,0,0,.42));
        }
        .pet-btn img {
            height: 100%; max-width: 80vw; object-fit: contain; display: block;
            pointer-events: none; user-select: none; transform: scaleX(var(--pet-flip,1));
            transition: transform .26s cubic-bezier(.22,.61,.36,1);
        }
        .pet-root[data-side="right"] .pet-btn:hover img { transform: translateX(-12px) scaleX(var(--pet-flip,1)); }
        .pet-root[data-side="left"] .pet-btn:hover img { transform: translateX(12px) scaleX(var(--pet-flip,1)); }
        .pet-root.hop .pet-btn { animation: petHop .55s ease; }
        @keyframes petHop { 0%,100% { transform: translateY(0); } 30% { transform: translateY(-8px) rotate(-5deg); } }
        #petPanel {
            position: fixed; top: 0; right: 0; z-index: 2147483002;
            width: var(--panel-width); height: 100vh; height: 100dvh;
            background: var(--bg-glass); backdrop-filter: blur(24px);
            font: 400 13px/1.6 system-ui, -apple-system, sans-serif; color: var(--text-main);
            border-left: 1px solid var(--border); display: flex; flex-direction: column;
            overflow: hidden; visibility: hidden; transform: translateX(100%);
            transition: transform .3s cubic-bezier(.4,0,.2,1), visibility .3s;
        }
        #petPanel.panel-left { right: auto; left: 0; transform: translateX(-100%); border-left: 0; border-right: 1px solid var(--border); }
        #petPanel.open { visibility: visible; transform: translateX(0); box-shadow: var(--drawer-shadow); }
        .pp-head, .pp-row, .pp-title, .pp-tools, .pp-quick, .pp-actions, .pp-legend {
            display: flex; align-items: center; gap: 8px;
        }
        .pp-row { justify-content: space-between; min-width: 0; flex-wrap: wrap; }
        #petNotice { background: var(--bg-card); padding: 8px 16px; color: var(--text-main); flex: none; }
        .pp-head { padding: 12px 20px; border-bottom: 1px solid var(--border); flex: none; }
        .pp-title { flex: 1; font-size: 18px; line-height: 1.4; font-weight: 700; white-space: nowrap; }
        .pp-title svg, .accent { color: var(--primary); }
        .pp-icon, #petSend, #petStop { height: 38px; min-width: 38px; border-radius: var(--radius-ctl); display: grid; place-items: center; }
        .pp-icon { color: var(--text-muted); }
        .pp-icon:hover, .pp-actions button:hover, .pp-chip:hover { background: var(--bg-card); color: var(--text-main); }
        .seg { display: inline-flex; flex-shrink: 0; background: var(--bg-sunken); padding: 3px; border-radius: 10px; }
        .seg button { border-radius: var(--radius-ctl); padding: 4px 12px; font-weight: 600; color: var(--text-muted); }
        .seg button[aria-pressed=true] { background: var(--primary); color: var(--on-primary); }
        #petChatWrap, #petStatWrap, .pp-list { min-height: 0; flex: 1; }
        #petChatWrap { flex-direction: column; }
        #petChatWrap:not([hidden]) { display: flex; }
        .pp-list, #petStatWrap { overflow: auto; overscroll-behavior: contain; padding: 20px; overflow-wrap: anywhere; }
        .pp-list { padding-bottom: 8px; }
        .pp-empty { padding: 12px; min-height: 92%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; text-align: center; }
        .pp-empty svg { color: var(--primary); width: 40px; height: 40px; }
        .pp-empty strong { font-size: 18px; line-height: 1.4; }
        .pp-empty span { max-width: 300px; color: var(--text-muted); }
        .pp-msg { margin: 0 0 20px; }
        .pp-msg.me { margin-left: auto; width: fit-content; max-width: 90%; padding: 8px 12px; background: var(--bg-card); border-radius: var(--radius-card); }
        .pp-msg.err { color: var(--danger); }
        .pp-body, .pp-msg.me { white-space: pre-wrap; }
        .pp-body { tab-size: 4; }
        .pp-body pre, .pp-body code { font: 12px/1.6 ui-monospace, SFMono-Regular, Consolas, monospace; background: var(--bg-card); border-radius: var(--radius-ctl); }
        .pp-body pre { margin: 8px 0; padding: 12px; overflow: auto; }
        .pp-body code { padding: 0 4px; }
        .pp-body strong { font-weight: 700; }
        .pp-msg .pp-label { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; font-weight: 600; font-size: 13.5px; }
        .pp-label svg { color: var(--primary); width: 16px; height: 16px; }
        .pp-use { font-size: 11.5px; color: var(--text-muted); line-height: 1.5; font-variant-numeric: tabular-nums; }
        .pp-actions { flex-wrap: wrap; margin-top: 8px; gap: 4px; }
        .pp-actions button, .pp-link { font-size: 12px; border-radius: var(--radius-ctl); color: var(--text-muted); padding: 4px 8px; }
        .pp-actions button.accent, .pp-link { color: var(--primary); }
        .pp-warn { color: var(--danger); font-size: 12px; margin: 8px 0; }
        .pp-link:hover { text-decoration: underline; }
        .pp-actions .pp-use { margin-left: auto; }
        .pp-actions button:disabled { color: var(--text-muted); }
        .pp-compose { flex: none; border-top: 1px solid var(--border); padding: 12px 20px 16px; background: var(--bg-glass); }
        .pp-quick { overflow-x: auto; padding: 0 0 8px; scrollbar-width: none; }
        .pp-chip { white-space: nowrap; border-radius: 13px; padding: 0 9px; height: 26px; font-size: 11.5px; border: 1px solid var(--border-ctl); }
        .pp-compose-box { border: 1px solid var(--border-ctl); border-radius: var(--radius-card); padding: 12px; background: var(--bg-sunken); }
        .pp-compose-box:focus-within { border-color: var(--primary); box-shadow: 0 0 0 3px var(--primary-weak); }
        #petInput { display: block; width: 100%; background: transparent; border: 0; resize: none; padding: 0; outline: none; min-height: 24px; max-height: min(128px, 20dvh); }
        .pp-tools { margin-top: 8px; }
        #petModel { flex: 1; min-width: 0; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; font-size: 12px; color: var(--text-muted); }
        #petStop, #petSend { color: var(--text-main); padding: 0 16px; font-weight: 600; background: var(--bg-card); border: 1px solid var(--border-ctl); }
        #petSend:not(:disabled):hover { background: var(--primary-weak); color: var(--primary); }
        .pp-footer { padding-top: 8px; display: flex; align-items: center; justify-content: space-between; }
        #petStatWrap { font-variant-numeric: tabular-nums; }
        .usage-heading { font-size: 14px; font-weight: 700; line-height: 1.5; }
        .usage-period { display: flex; gap: 4px; }
        .usage-period button { padding: 4px 8px; font-size: 12px; border-radius: var(--radius-ctl); color: var(--text-muted); }
        .usage-period button[aria-pressed=true] { background: var(--primary-weak); color: var(--primary); font-weight: 600; }
        .usage-section { padding: 16px; border-radius: var(--radius-card); border: 1px solid var(--border); margin-top: 16px; background: var(--bg-sunken); }
        .usage-hero { background: var(--bg-card); }
        .usage-total { font-size: 18px; font-weight: 700; line-height: 1.4; margin: 4px 0; }
        .usage-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; border-top: 1px solid var(--border-ctl); padding-top: 12px; margin-top: 12px; }
        .usage-grid b { display: block; margin-top: 4px; font-size: 14px; font-weight: 700; }
        .usage-track { display: flex; height: 8px; margin: 8px 0; overflow: hidden; border-radius: var(--radius-ctl); background: var(--border); }
        .usage-track i, .usage-bars i { background: var(--primary); }
        .usage-track .output, .usage-bars .output { background: var(--text-main); }
        .usage-track .unknown, .usage-bars .unknown { background: var(--text-muted); }
        .pp-legend { font-size: 12px; color: var(--text-muted); gap: 12px; }
        .pp-legend span::before, .usage-grid > div:nth-child(-n+2) span::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 4px; background: var(--primary); }
        .pp-legend span:nth-child(2)::before, .usage-grid > div:nth-child(2) span::before { background: var(--text-main); }
        .pp-legend span:nth-child(3)::before { background: var(--text-muted); }
        .usage-bars { display: flex; gap: 4px; height: 108px; margin: 12px 0 4px; border-bottom: 1px solid var(--border-ctl); }
        .usage-bars button { display: flex; flex-direction: column-reverse; align-items: center; flex: 1; min-width: 0; height: 100%; }
        .usage-bars button:hover, .usage-bars button:focus-visible { background: var(--primary-weak); }
        .usage-bars i { width: min(100%, 24px); }
        .usage-bars i:last-child { border-radius: 4px 4px 0 0; }
        .usage-day { margin-top: 12px; font-size: 12px; }
        .usage-rank { display: grid; grid-template-columns: minmax(0,1fr) auto; margin-top: 12px; align-items: center; gap: 0 8px; }
        .usage-rank b { font-weight: 600; }
        .usage-rank .usage-track { grid-column: 1 / -1; margin-bottom: 0; height: 4px; }
        .usage-note { margin: 12px 0 0; font-size: 12px; color: var(--text-muted); }
        @media (max-width: 640px) {
            .pp-head { padding: 8px 12px; gap: 4px; }
            .pp-list, #petStatWrap, .pp-compose { padding: 12px; }
            .pp-title { font-size: 14px; }
            .pp-title svg { display: none; }
            .seg button { padding: 4px 8px; }
            .usage-section { padding: 12px; }
            .usage-bars { gap: 2px; }
        }
        @media (max-height: 520px) {
            .pp-compose, .pp-head { padding: 4px 12px; }
            .pp-compose-box { padding: 8px; display: flex; align-items: center; gap: 8px; }
            .pp-tools { margin: 0; }
            #petModel { display: none; }
            .pp-quick { padding-bottom: 4px; }
            .pp-footer { padding-top: 0; }
        }
        @media (max-height: 360px) {
            .pp-footer, .pp-quick { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
            #petPanel, .pet-btn img { transition: none; }
            .pet-root.hop .pet-btn { animation: none; }
        }
    `;
    const paths = {
        spark: 'M10 3C9 10 8 11 2 12c6 1 7 2 8 9 1-7 2-8 8-9-6-1-7-2-8-9Z M19 2v6m-3-3h6M20 16v5m-2.5-2.5h5',
        close: 'm6 6 12 12M18 6 6 18',
        settings: 'M3 7h10m4 0h4M3 17h4m4 0h10M17 7a2 2 0 1 0-4 0 2 2 0 0 0 4 0ZM11 17a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z'
    };
    function icon(name) {
        return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
    }
    function build(root) {
        root.innerHTML = `<style>${css}</style>
        <div class="pet-root" id="petRoot" data-side="right" hidden>
            <button class="pet-btn" id="petBtn" title="打开 AI 助手" aria-label="打开 AI 助手"><img id="petImg" alt="" draggable="false"></button>
        </div>
        <aside id="petPanel" aria-label="AI 助手" inert>
            <div class="pp-head">
                <div class="pp-title">${icon('spark')}AI 助手</div>
                <div class="seg" aria-label="选择视图">
                    <button data-tab="chat" aria-pressed="true">聊天</button>
                    <button data-tab="usage" aria-pressed="false">用量</button>
                </div>
                <button class="pp-icon" id="petSettings" aria-label="AI 设置" title="AI 设置">${icon('settings')}</button>
                <button class="pp-icon" id="petClose" aria-label="收起" title="收起 (Esc)">${icon('close')}</button>
            </div>
            <div id="petNotice" role="status" hidden></div>
            <div id="petChatWrap">
                <div class="pp-list" id="petList" role="log" aria-label="对话" tabindex="0"></div>
                <div class="pp-compose">
                    <div class="pp-quick" id="petQuick">
                        <button class="pp-chip" data-q="sum">总结本页</button>
                        <button class="pp-chip" data-q="polish">润色全文</button>
                        <button class="pp-chip" data-q="md">检查 Markdown</button>
                        <button class="pp-chip" data-q="peer" id="petPeer" hidden>唤起 PickScribe</button>
                    </div>
                    <div class="pp-quick" id="petPeerActs" hidden></div>
                    <div class="pp-compose-box">
                        <textarea id="petInput" aria-label="输入消息" placeholder="问点什么…  Shift + Enter 换行" rows="2"></textarea>
                        <div class="pp-tools">
                            <span id="petModel"></span>
                            <button id="petStop" hidden>停止</button>
                            <button id="petSend">发送</button>
                        </div>
                    </div>
                    <div class="pp-footer">
                        <span class="pp-use" id="petTip">发送时附带当前页正文与近期对话</span>
                        <button class="pp-link" id="petClear">清空对话</button>
                    </div>
                </div>
            </div>
            <div id="petStatWrap" aria-label="AI 用量" tabindex="0" hidden>
                <div class="pp-row">
                    <div class="usage-heading">AI 用量</div>
                    <div class="usage-period">
                        <button data-days="1">今天</button><button data-days="7">近 7 天</button><button data-days="30">近 30 天</button>
                    </div>
                </div>
                <div id="petStat"></div>
                <p class="usage-note">按本机日期统计近 30 天的用量。缓存命中和 PickScribe 自行发起的请求不计入。费用以服务商账单为准。</p>
            </div>
        </aside>`;
    }

    const n = PickcatUsage.number;
    const label = d => d.slice(5).replace('-', '/');
    const total = row => row.calls && row.calls === row.missing ? '—' : n(row.total);
    function detail(row) {
        const parts = [label(row.date), total(row) + ' tokens', n(row.calls) + ' 次'];
        if (row.calls > row.missing + row.unsplit) parts.push('输入 ' + n(row.in), '输出 ' + n(row.out));
        if (row.unsplit) parts.push(n(row.unsplit) + ' 次仅有总量');
        if (row.missing) parts.push(n(row.missing) + ' 次未返回用量');
        return parts.join(' · ');
    }
    function segments(row, max, dimension) {
        if (!max || !row.total) return '';
        const base = Math.max(row.total, row.in + row.out);
        const ratio = 100 * row.total / max / base;
        return [['input', row.in], ['output', row.out], ['unknown', base - row.in - row.out]]
            .filter(([, value]) => value > 0)
            .map(([cls, value]) => `<i class="${cls}" style="${dimension}:${ratio * value}%"></i>`).join('');
    }
    function breakdown(title, rows, sum) {
        if (!rows.length) return '';
        return `<section class="usage-section"><div class="pp-row"><b class="usage-heading">${title}</b><span class="pp-use">调用次数 · tokens</span></div>
            ${rows.map(row => `<div class="usage-rank">
                <span>${escapeHtmlText(row.name)}</span>
                <b><span class="pp-use">${n(row.calls)} 次　</span>${total(row)}</b>
                <div class="usage-track">${segments(row, sum, 'width')}</div>
            </div>`).join('')}</section>`;
    }
    function dashboard(root, data, days) {
        const { totals: t, timeline, byType, byModel } = PickcatUsage.summarize(data, days);
        const last = timeline.at(-1);
        const box = root.getElementById('petStat');
        root.querySelectorAll('[data-days]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.days === days)));
        const max = Math.max(...timeline.map(r => r.total));
        const missing = t.missing ? `有 ${n(t.missing)} 次未返回用量，合计仅含已知 token。` : '';
        const unsplit = t.unsplit ? `${t.missing ? '另有' : '有'} ${n(t.unsplit)} 次只计入总量，无法区分输入和输出。` : '';
        const split = t.calls && t.calls === t.missing + t.unsplit ? () => '—' : n;
        box.innerHTML = `<section class="usage-section usage-hero">
            <div class="pp-row"><span>总用量</span><span class="pp-use">${label(timeline[0].date)}${days > 1 ? ' – ' + label(last.date) : ''}</span></div>
            <div class="usage-total"><span class="accent">${total(t)}</span> tokens</div>
            <div class="usage-track">${segments(t, t.total, 'width')}</div>
            <div class="usage-grid">
                <div><span class="pp-use">输入</span><b>${split(t.in)}</b></div>
                <div><span class="pp-use">输出</span><b>${split(t.out)}</b></div>
                <div><span class="pp-use">调用次数</span><b>${n(t.calls)}</b></div>
            </div>
            ${missing || unsplit ? '<p class="usage-note">' + missing + unsplit + '</p>' : ''}
        </section>
        ${!t.calls ? '<section class="usage-section"><b>这段时间还没有调用记录</b><p class="usage-note">从本次更新开始记录。聊天、总结或修改文章后，这里会按功能和模型显示用量。</p></section>' : ''}
        ${days > 1 && t.calls ? `<section class="usage-section">
            <div class="pp-row"><b class="usage-heading">每日用量</b><div class="pp-legend"><span>输入</span><span>输出</span>${t.unsplit ? '<span>未拆分</span>' : ''}</div></div>
            <div class="usage-bars">${timeline.map((r,i) =>
                `<button data-day="${i}" aria-label="${detail(r)}" title="${detail(r)}">${segments(r, max, 'height')}</button>`).join('')}</div>
            <div class="pp-row pp-use"><span>${label(timeline[0].date)}</span><span>峰值 ${t.calls === t.missing ? '—' : n(max)}</span><span>今天</span></div>
            <div class="usage-day">${detail(last)}</div></section>` : ''}
        ${breakdown('按功能', byType, t.total)}
        ${breakdown('按模型', byModel, t.total)}`;
        const readout = box.querySelector('.usage-day');
        box.querySelectorAll('[data-day]').forEach(btn => {
            btn.onfocus = btn.onpointerenter = btn.onclick = () => { readout.textContent = detail(timeline[+btn.dataset.day]); };
        });
    }
    // 仅渲染有限的 Markdown 子集。原始 HTML、链接、图片一律按文字显示。
    function markdown(value) {
        const lines = String(value).split(/\r?\n/);
        const out = [];
        let code = null;
        for (const line of lines) {
            if (/^\s*`{3}/.test(line)) {
                if (code) { out.push('<pre>' + escapeHtmlText(code.join('\n')) + '</pre>'); code = null; }
                else code = [];
            } else if (code) code.push(line);
            else out.push(escapeHtmlText(line)
                .replace(/^(?:#{1,6})\s+(.+)$/, '<strong>$1</strong>')
                .replace(/\*\*([^*]+)\*\*|`([^`]+)`/g, (_, bold, inline) =>
                    bold ? '<strong>' + bold + '</strong>' : '<code>' + inline + '</code>'));
        }
        if (code) out.push('<pre>' + escapeHtmlText(code.join('\n')) + '</pre>');
        return out.join('\n');
    }
    function usageText(usage) {
        if (!usage) return '';
        if (usage.in == null || usage.out == null) return n(usage.total) + ' tokens';
        return '输入 ' + n(usage.in) + ' · 输出 ' + n(usage.out) + ' tokens';
    }
    function message(m) {
        const item = document.createElement('div');
        item.className = 'pp-msg ' + m.role;
        if (m.role === 'me') {
            item.textContent = m.text;
            return item;
        }
        item.innerHTML = `<div class="pp-label">${icon('spark')}${escapeHtmlText(m.title || 'AI 助手')}</div>
            <div class="pp-body">${m.plain ? escapeHtmlText(m.text) : markdown(m.text)}</div>
            ${m.note ? '<div class="pp-use">' + escapeHtmlText(m.note) + '</div>' : ''}
            ${m.warning ? '<div class="pp-warn">' + escapeHtmlText(m.warning) + '</div>' : ''}`;
        const foot = document.createElement('div');
        foot.className = 'pp-actions';
        for (const action of m.actions || []) {
            const btn = document.createElement('button');
            btn.textContent = action.label;
            if (action.pri) btn.className = 'accent';
            btn.onclick = action.run;
            foot.appendChild(btn);
        }
        if (m.usage) {
            const usage = document.createElement('span');
            usage.className = 'pp-use';
            usage.textContent = usageText(m.usage);
            foot.appendChild(usage);
        }
        if (foot.childElementCount) item.appendChild(foot);
        return item;
    }
    function welcome(ready) {
        return `<div class="pp-empty">${icon('spark')}
            <strong>${ready ? '想聊点什么？' : '连接 AI 助手'}</strong>
            <span>${ready ? '可以问我这页讲了什么，或在编辑页润色全文、检查 Markdown。' : '在 AI 设置中启用助手并填写 API Key，才能开始聊天。'}</span>
            ${ready ? '' : '<button class="pp-link" data-settings>打开 AI 设置</button>'}</div>`;
    }
    return { build, dashboard, message, welcome, tokens, usageText };
})();
