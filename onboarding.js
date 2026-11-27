/*
 * PICKCAT Plus · 新手引导（v2.12.1 · Fluent 风格）
 * 独立 content script：自带 Shadow DOM，在页面之上画一层「聚光灯 + 卡片」。
 * 不改页面结构、不拦页面点击，随时可跳过，也能从「关于」页重播。
 * 视觉参考 Microsoft Edge 的「有哪些新功能」引导页（全屏压暗 + 居中大卡 + 底部胶囊按钮 + 圆点进度）。
 */
(function () {
    'use strict';

    const STORE_KEY = 'pickcat_onboard_v1';
    const HOST_ID = 'pickcat-onboard-host';
    const AUTO_START_DELAY = 1400;

    /* ---------- 目标元素（含 Shadow DOM 内部） ---------- */
    function shadowOf(id) {
        const el = document.getElementById(id);
        return el && el.shadowRoot ? el.shadowRoot : null;
    }

    function panelRoot() {
        return shadowOf('pickcat-settings-host');
    }

    function petRoot() {
        return shadowOf('pickcat-pet-host');
    }

    function panelOpen() {
        const r = panelRoot();
        const p = r && r.getElementById('settings-panel');
        return !!(p && p.classList.contains('open'));
    }

    function visible(el) {
        if (!el || !el.isConnected) return null;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) return null;
        if (r.bottom < 0 || r.top > window.innerHeight) return null;
        return r;
    }

    function asset(name) {
        try {
            return chrome.runtime.getURL(name);
        } catch (e) {
            return name;
        }
    }

    /* ---------- 引导步骤 ---------- */
    const STEPS = [
        {
            art: 'pet',
            kicker: 'PICKCAT Plus',
            title: '扩展安装成功！欢迎使用 Pickcat Plus 喵~',
            text: '这是社区开发者做的非官方增强，不是点猫官方出品。下面花一分钟，把能改的东西都过一遍；所有功能都能单独关掉，关掉就等于它没装过。',
            card: true,
            next: '开始了解'
        },
        {
            art: 'gear',
            kicker: '设置入口',
            title: '所有开关都在这一颗球里',
            text: '屏幕右边的圆球，点一下就滑出设置面板。下面我们从左边这一列开始，一格一格讲。',
            closePanel: true,
            target: function () { return visible(panelRoot() && panelRoot().getElementById('floating-ball')); },
            miss: '点一下屏幕右边的圆球，把设置面板打开。'
        },
        {
            art: 'palette',
            kicker: '外观设置',
            title: '把社区改成你喜欢的样子',
            text: '自定义背景（图床直链 / 传本地图 / 站内图片 ID）、背景遮罩、鼠标指针、倒反天罡布局、创作快捷入口，全都在这第一格里。',
            tab: 'tab-appearance',
            target: function () { return navRect('tab-appearance'); },
            miss: '在设置面板里点左侧的「外观设置」。'
        },
        {
            art: 'keyboard',
            kicker: '输入增强',
            title: '打字这件事，能偷懒就偷懒',
            text: '「加喵」会在你发帖时自动补后缀，按行或按句都行。这一格上面还有个「可视化编辑器」开关：打开后 Markdown 编辑框会变成所见即所得。',
            tab: 'tab-typing',
            target: function () { return navRect('tab-typing'); },
            miss: '在设置面板里点左侧的「输入增强」。'
        },
        {
            art: 'brush',
            kicker: '整站',
            title: '连站点自己的配色都能换',
            text: '主色、页眉页脚、卡片圆角和背景，甚至可以贴自己的 CSS。它只改样式、不动页面结构，所以随时能一键还原。',
            tab: 'tab-sitetheme',
            target: function () { return navRect('tab-sitetheme'); },
            miss: '在设置面板里点左侧的「整站」。'
        },
        {
            art: 'puzzle',
            kicker: '创意工坊',
            title: '主题和插件，都在这儿装',
            text: '主题改外观，插件加功能。每张卡都标了它是「安全 / 均衡 / 自由」哪一档，装之前会告诉你它能碰到什么；自由档要签一次协议。',
            tab: 'tab-workshop',
            target: function () { return navRect('tab-workshop'); },
            miss: '在设置面板里点左侧的「创意工坊」。'
        },
        {
            art: 'pet2',
            kicker: 'AI 助手',
            title: '右下角那只猫也是我',
            text: '点开能聊天、能把这一页缩成几条要点，还能在写帖时帮你润色、纠错、查 Markdown。要联网得自己填 API Key，不填就不发任何请求。',
            tab: 'tab-ai',
            target: function () { return navRect('tab-ai'); },
            miss: '在设置面板里点左侧的「AI 助手」。'
        },
        {
            art: 'sparkle',
            kicker: '再说一句',
            title: '新手引导结束，请尽情享受你的「新社区」！',
            text: '万一哪天页面不对劲：设置 → 创意工坊 → 右上角「应急逃生」，一键停掉全部插件和主题。想再看一遍这段引导，就在「关于」页点「🎓 再看一次新手引导」。',
            card: true,
            next: '开始使用'
        }
    ];

    function navRect(tab) {
        const r = panelRoot();
        return r ? visible(r.querySelector('.nav-item[data-tab="' + tab + '"]')) : null;
    }

    const ART = {
        pet: { img: 'icons/bcm1.png', emoji: '🐱' },
        pet2: { img: 'icons/bcm_small2.png', emoji: '🐱' },
        gear: { emoji: '⚙️' },
        palette: { emoji: '🎨' },
        keyboard: { emoji: '⌨️' },
        brush: { emoji: '🖌️' },
        puzzle: { emoji: '🧩' },
        sparkle: { emoji: '✨' },
        shield: { emoji: '🛑' }
    };

    /* ---------- 状态 ---------- */
    let host = null;
    let root = null;
    let idx = 0;
    let running = false;
    let timer = null;

    function readState(cb) {
        try {
            chrome.storage.local.get([STORE_KEY], function (res) {
                cb((res && res[STORE_KEY]) || null);
            });
        } catch (e) {
            cb(null);
        }
    }

    function writeState(patch) {
        try {
            chrome.storage.local.get([STORE_KEY], function (res) {
                const cur = (res && res[STORE_KEY]) || {};
                chrome.storage.local.set({ [STORE_KEY]: Object.assign({}, cur, patch) });
            });
        } catch (e) {}
    }

    /* ---------- 样式 ---------- */
    const CSS = `
        :host { all: initial; }
        .layer {
            position: fixed; inset: 0; z-index: 2147483600;
            pointer-events: none;
            --accent: #3b6cf0;
            --accent-weak: rgba(59, 108, 240, .18);
            --card-bg: #1f2126;
            --card-line: rgba(255, 255, 255, .09);
            --ttl: #ffffff;
            --txt: #b7bdc7;
            --muted: #8b93a1;
            --bar-bg: rgba(18, 19, 22, .92);
            --dock-bg: rgba(26, 27, 32, .86);
            --shadow: 0 32px 90px rgba(0, 0, 0, .55);
            font: 14px/1.65 "Segoe UI Variable Display", "Segoe UI", -apple-system, "Microsoft YaHei", sans-serif;
            -webkit-font-smoothing: antialiased;
        }
        @media (prefers-color-scheme: light) {
            .layer {
                --accent: #0f6cbd;
                --accent-weak: rgba(15, 108, 189, .16);
                --card-bg: #ffffff;
                --card-line: rgba(0, 0, 0, .08);
                --ttl: #16181d;
                --txt: #565d68;
                --muted: #7b828d;
                --bar-bg: rgba(246, 247, 249, .94);
                --dock-bg: rgba(255, 255, 255, .92);
                --shadow: 0 32px 80px rgba(16, 24, 40, .18);
            }
        }

        /* 遮罩：四块拼一个洞 */
        .veil { position: absolute; background: rgba(12, 13, 16, .78); transition: all .28s cubic-bezier(.22,.61,.36,1); }
        .ring {
            position: absolute; border-radius: 14px; pointer-events: none;
            box-shadow: 0 0 0 3px var(--accent), 0 0 0 10px var(--accent-weak);
            transition: all .28s cubic-bezier(.22,.61,.36,1);
        }

        /* 卡片 */
        .card {
            position: absolute; box-sizing: border-box;
            width: 720px; max-width: calc(100vw - 40px);
            background: var(--card-bg); color: var(--ttl);
            border: 1px solid var(--card-line);
            border-radius: 24px; overflow: hidden;
            box-shadow: var(--shadow);
            pointer-events: auto;
            opacity: 0; transform: translate(-50%, -50%) scale(.96);
            transition: opacity .26s ease, transform .26s cubic-bezier(.22,.61,.36,1),
                        top .3s cubic-bezier(.22,.61,.36,1), left .3s cubic-bezier(.22,.61,.36,1);
        }
        .card.center { left: 50%; top: 50%; }
        .card.in { opacity: 1; transform: translate(-50%, -50%) scale(1); }

        .media {
            position: relative; height: 208px; overflow: hidden;
            display: flex; align-items: center; justify-content: center;
            background: linear-gradient(160deg, #eaf1fb 0%, #f7f9fc 46%, #e6eefb 100%);
        }
        .media .glow {
            position: absolute; width: 460px; height: 460px; border-radius: 50%;
            background: radial-gradient(circle at 50% 45%, rgba(59,108,240,.34), rgba(59,108,240,0) 62%);
            filter: blur(2px);
        }
        .media .grid {
            position: absolute; inset: 0;
            background-image: linear-gradient(rgba(59,108,240,.10) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(59,108,240,.10) 1px, transparent 1px);
            background-size: 28px 28px;
            mask-image: radial-gradient(circle at 50% 50%, #000 30%, transparent 72%);
            -webkit-mask-image: radial-gradient(circle at 50% 50%, #000 30%, transparent 72%);
        }
        .media .art { position: relative; z-index: 1; font-size: 84px; line-height: 1; filter: drop-shadow(0 12px 26px rgba(16,24,40,.22)); animation: floaty 5s ease-in-out infinite; }
        .media .art img { width: auto; height: 150px; object-fit: contain; }
        @keyframes floaty { 0%,100% { transform: translateY(-4px); } 50% { transform: translateY(6px); } }

        .panel { padding: 30px 44px 34px; text-align: center; }
        .kicker {
            font-size: 12px; letter-spacing: .12em; text-transform: uppercase;
            color: var(--muted); font-weight: 600; margin-bottom: 10px;
        }
        .ttl { margin: 0 0 12px; font-size: 27px; line-height: 1.24; font-weight: 650; letter-spacing: -.01em; }
        .txt { margin: 0 auto; max-width: 540px; color: var(--txt); font-size: 14.5px; }

        /* 锚定模式：小一号、不要大图 */
        .card.anchor { width: 392px; }
        .card.anchor .media { display: none; }
        .card.anchor .panel { padding: 22px 24px 24px; text-align: left; }
        .card.anchor .ttl { font-size: 18px; margin-bottom: 8px; }
        .card.anchor .txt { font-size: 13.5px; max-width: none; }
        .card.anchor .kicker { margin-bottom: 6px; }

        /* 底部操作栏 */
        .bar {
            position: absolute; left: 0; right: 0; bottom: 0;
            display: flex; align-items: center; gap: 18px;
            padding: 16px 34px calc(16px + env(safe-area-inset-bottom, 0px));
            pointer-events: none;
        }
        .bar > * { pointer-events: auto; }
        .brand {
            display: flex; align-items: center; gap: 10px;
            color: var(--ttl); font-weight: 600; font-size: 15px;
            opacity: .92; white-space: nowrap;
        }
        .brand i {
            width: 22px; height: 22px; border-radius: 7px; display: inline-block;
            background: linear-gradient(135deg, #fa322d, #ff7a4d);
        }
        .bar .mid { flex: 1; display: flex; justify-content: center; }
        .dock {
            display: inline-flex; flex-direction: column; align-items: center; gap: 10px;
            padding: 10px 18px 12px; border-radius: 22px;
            background: var(--dock-bg); border: 1px solid var(--card-line);
            box-shadow: 0 18px 44px rgba(0, 0, 0, .34);
            backdrop-filter: blur(14px) saturate(140%);
            -webkit-backdrop-filter: blur(14px) saturate(140%);
        }
        .dots { display: flex; align-items: center; gap: 8px; }
        .dots b {
            width: 7px; height: 7px; border-radius: 50%; background: var(--muted);
            opacity: .45; cursor: pointer; transition: all .2s ease;
        }
        .dots b.on { opacity: 1; background: var(--ttl); width: 20px; border-radius: 4px; }
        .ctrls { display: flex; align-items: center; gap: 12px; }

        .circ, .pill, .skip { font: inherit; cursor: pointer; border: 0; }
        .circ {
            width: 52px; height: 52px; border-radius: 50%;
            background: var(--accent); color: #fff; font-size: 19px;
            display: flex; align-items: center; justify-content: center;
            transition: transform .16s ease, filter .16s ease;
        }
        .circ[disabled] { opacity: .38; cursor: default; }
        .circ:hover:not([disabled]), .pill:hover { filter: brightness(1.08); }
        .circ:active:not([disabled]), .pill:active { transform: scale(.97); }
        .pill {
            height: 52px; min-width: 168px; padding: 0 26px; border-radius: 26px;
            background: var(--accent); color: #fff; font-size: 16px; font-weight: 600;
            display: inline-flex; align-items: center; justify-content: center; gap: 10px;
            transition: transform .16s ease, filter .16s ease;
        }
        .pill .ar { font-size: 17px; }
        .skip {
            position: absolute; top: 18px; right: 22px;
            background: rgba(255, 255, 255, .1); color: var(--txt);
            font-size: 13px; padding: 8px 14px; border-radius: 999px;
            border: 1px solid var(--card-line); backdrop-filter: blur(6px);
        }
        .skip:hover { color: var(--ttl); background: rgba(255, 255, 255, .18); }

        @media (max-width: 720px) {
            .card { width: calc(100vw - 24px); border-radius: 20px; }
            .media { height: 150px; }
            .media .art { font-size: 62px; }
            .media .art img { height: 110px; }
            .panel { padding: 22px 20px 26px; }
            .ttl { font-size: 21px; }
            .card.anchor { width: calc(100vw - 24px); }
            .bar { padding: 12px 14px calc(12px + env(safe-area-inset-bottom, 0px)); flex-wrap: wrap; }
            .brand { font-size: 13px; }
            .pill { min-width: 132px; height: 46px; font-size: 15px; }
            .circ { width: 46px; height: 46px; }
        }
        @media (prefers-reduced-motion: reduce) {
            .card, .card.in, .ring, .veil, .media .art { transition: none !important; animation: none !important; }
        }
    `;

    function html() {
        return `
            <div class="layer" part="layer">
                <div class="veil v-top"></div>
                <div class="veil v-bottom"></div>
                <div class="veil v-left"></div>
                <div class="veil v-right"></div>
                <div class="ring"></div>

                <div class="card">
                    <div class="media">
                        <div class="glow"></div>
                        <div class="grid"></div>
                        <div class="art"></div>
                    </div>
                    <div class="panel">
                        <div class="kicker"></div>
                        <h2 class="ttl"></h2>
                        <p class="txt"></p>
                    </div>
                </div>

                <div class="bar">
                    <div class="brand"><i></i>PICKCAT Plus 新手引导</div>
                    <div class="mid">
                        <div class="dock">
                            <div class="dots"></div>
                            <div class="ctrls">
                                <button class="circ" data-act="prev" aria-label="上一步">←</button>
                                <button class="pill" data-act="next">下一步 <span class="ar">→</span></button>
                            </div>
                        </div>
                    </div>
                </div>
                <button class="skip" data-act="skip">跳过</button>
            </div>
        `;
    }

    function q(sel) {
        return root ? root.querySelector(sel) : null;
    }

    function ensureHost() {
        if (host && host.isConnected && host.shadowRoot) {
            root = host.shadowRoot;
            return;
        }
        host = document.getElementById(HOST_ID);
        if (!host) {
            host = document.createElement('div');
            host.id = HOST_ID;
            host.style.cssText = 'all: initial; position: static;';
            (document.body || document.documentElement).appendChild(host);
        }
        root = host.shadowRoot || host.attachShadow({ mode: 'open' });
        if (!root.firstChild) {
            const style = document.createElement('style');
            style.textContent = CSS;
            root.appendChild(style);
            const wrap = document.createElement('div');
            wrap.innerHTML = html();
            while (wrap.firstChild) root.appendChild(wrap.firstChild);
            bind();
        }
    }

    function bind() {
        const layer = q('.layer');
        if (!layer) return;
        layer.addEventListener('click', function (e) {
            const btn = e.target.closest('[data-act]');
            if (!btn) return;
            e.preventDefault();
            const act = btn.getAttribute('data-act');
            if (act === 'next') {
                if (idx >= STEPS.length - 1) finish(false);
                else go(idx + 1);
            } else if (act === 'prev') {
                if (idx > 0) go(idx - 1);
            } else if (act === 'skip') {
                finish(true);
            }
        });
        const dots = q('.dots');
        if (dots) {
            dots.addEventListener('click', function (e) {
                const b = e.target.closest('b');
                if (!b) return;
                const n = Number(b.getAttribute('data-i'));
                if (!isNaN(n)) go(n);
            });
        }
        document.addEventListener('keydown', function (e) {
            if (!running) return;
            if (e.key === 'Escape') { e.preventDefault(); finish(true); }
            else if (e.key === 'ArrowRight') { e.preventDefault(); if (idx >= STEPS.length - 1) finish(false); else go(idx + 1); }
            else if (e.key === 'ArrowLeft') { e.preventDefault(); if (idx > 0) go(idx - 1); }
        }, true);
    }

    /* ---------- 聚光灯 ---------- */
    function paintHole(rect) {
        const t = q('.v-top'), b = q('.v-bottom'), l = q('.v-left'), r = q('.v-right'), ring = q('.ring');
        if (!t) return;
        if (!rect) {
            t.style.cssText = 'left:0;top:0;right:0;bottom:0;';
            [b, l, r].forEach(function (el) { el.style.display = 'none'; });
            if (ring) ring.style.display = 'none';
            return;
        }
        const pad = 10;
        const x = Math.max(0, rect.left - pad);
        const y = Math.max(0, rect.top - pad);
        const rr = Math.min(window.innerWidth, rect.right + pad);
        const bb = Math.min(window.innerHeight, rect.bottom + pad);
        t.style.cssText = 'left:0;top:0;right:0;height:' + y + 'px;';
        b.style.display = 'block';
        b.style.cssText = 'left:0;right:0;top:' + bb + 'px;bottom:0;';
        l.style.display = 'block';
        l.style.cssText = 'left:0;top:' + y + 'px;width:' + x + 'px;height:' + (bb - y) + 'px;';
        r.style.display = 'block';
        r.style.cssText = 'left:' + rr + 'px;right:0;top:' + y + 'px;height:' + (bb - y) + 'px;';
        if (ring) {
            ring.style.display = 'block';
            ring.style.cssText = 'left:' + (x + 2) + 'px;top:' + (y + 2) + 'px;width:' + (rr - x - 4) + 'px;height:' + (bb - y - 4) + 'px;';
        }
    }

    /* ---------- 卡片定位 ---------- */
    function placeCard(step, rect) {
        const card = q('.card');
        if (!card) return;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const barH = q('.bar') ? q('.bar').offsetHeight : 96;

        if (!rect) {
            card.className = 'card center in';
            const hh = card.offsetHeight || 300;
            card.style.left = '50%';
            card.style.top = (Math.max(hh / 2 + 16, (vh - barH) / 2 + 8)) + 'px';
            return;
        }

        card.className = 'card anchor in';
        const w = card.offsetWidth || 392;
        const h = card.offsetHeight || 200;
        const gap = 18;
        const limitTop = 14;
        const limitBottom = vh - barH - 12;
        const targetCx = rect.left + rect.width / 2;

        /* 候选位置：先把「左右两侧」排前面（目标多半是边缘的小按钮），再试上下 */
        const cands = [
            { left: rect.left - gap - w, top: rect.top + rect.height / 2 - h / 2 },  /* 左 */
            { left: rect.right + gap, top: rect.top + rect.height / 2 - h / 2 },      /* 右 */
            { left: targetCx - w / 2, top: rect.bottom + gap },                      /* 下 */
            { left: targetCx - w / 2, top: rect.top - gap - h }                      /* 上 */
        ];

        let best = null;
        for (let i = 0; i < cands.length; i++) {
            const c = cands[i];
            if (c.left >= 14 && c.left + w <= vw - 14 && c.top >= limitTop && c.top + h <= limitBottom) {
                best = c;
                break;
            }
        }
        if (!best) {
            best = {
                left: Math.max(14, Math.min(vw - w - 14, targetCx - w / 2)),
                top: Math.max(limitTop, Math.min(limitBottom - h, rect.bottom + gap))
            };
        }
        card.style.left = (best.left + w / 2) + 'px';
        card.style.top = (best.top + h / 2) + 'px';
    }

    function paintDots() {
        const dots = q('.dots');
        if (!dots) return;
        dots.innerHTML = STEPS.map(function (s, i) {
            return '<b data-i="' + i + '" class="' + (i === idx ? 'on' : '') + '"></b>';
        }).join('');
    }

    function render() {
        const step = STEPS[idx];
        if (!step) return;

        ensureUi(step);

        const card = q('.card');
        const art = q('.art');
        const media = q('.media');
        const kicker = q('.kicker');
        const ttl = q('.ttl');
        const txt = q('.txt');
        const next = q('[data-act="next"]');
        const prev = q('[data-act="prev"]');

        if (kicker) kicker.textContent = step.kicker || ('第 ' + (idx + 1) + ' 步');
        if (ttl) ttl.textContent = step.title;
        if (txt) txt.textContent = step.text;
        if (next) next.innerHTML = (step.next || (idx === STEPS.length - 1 ? '完成' : '下一步')) + ' <span class="ar">→</span>';
        if (prev) prev.disabled = idx === 0;

        const conf = ART[step.art] || {};
        if (art) {
            art.innerHTML = conf.img
                ? '<img src="' + asset(conf.img) + '" alt="">'
                : (conf.emoji || '✨');
        }
        if (media) media.style.display = step.card ? 'flex' : 'none';
        if (card) card.classList.toggle('compact', !step.card);

        paintDots();

        const rect = resolveTarget(step);
        paintHole(rect);
        placeCard(step, rect);
    }

    /* 需要面板/某个 Tab 的步骤：自动把界面摆好，用户不用自己去点 */
    function ensureUi(step) {
        const ui = window.__pickcatUi;
        if (!ui || !step) return;
        try {
            if (step.closePanel && ui.closePanel) ui.closePanel();
            if (step.tab) ui.openTab(step.tab);
            else if (step.openPanel) ui.openPanel();
        } catch (e) {}
    }

    function resolveTarget(step) {
        if (!step.target) return null;
        try {
            return step.target() || null;
        } catch (e) {
            return null;
        }
    }

    function place() {
        if (!running) return;
        const step = STEPS[idx];
        if (!step) return;
        const rect = resolveTarget(step);
        paintHole(rect);
        placeCard(step, rect);
    }

    function go(next) {
        if (next < 0 || next >= STEPS.length) return;
        idx = next;
        writeState({ step: idx, done: false });
        render();
    }

    function finish(skipped) {
        running = false;
        if (timer) { clearInterval(timer); timer = null; }
        writeState({ step: idx, done: true, at: Date.now(), skipped: !!skipped });
        if (host && host.parentNode) host.parentNode.removeChild(host);
        host = null;
        root = null;
    }

    function start(from) {
        ensureHost();
        if (!root) return;
        idx = Math.max(0, Math.min(STEPS.length - 1, from || 0));
        running = true;
        render();
        if (timer) clearInterval(timer);
        timer = setInterval(place, 400);
        window.addEventListener('resize', place);
    }

    function maybeAutoStart() {
        readState(function (st) {
            if (st && st.done) return;
            setTimeout(function () {
                start((st && st.step) || 0);
            }, AUTO_START_DELAY);
        });
    }

    /* 从「关于」页点重播：把 done 置 false，这里负责开 */
    try {
        chrome.storage.onChanged.addListener(function (ch, area) {
            if (area !== 'local' || !ch[STORE_KEY]) return;
            const v = ch[STORE_KEY].newValue;
            if (v && v.done === false) {
                setTimeout(function () { start(v.step || 0); }, 60);
            }
        });
    } catch (e) {}

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', maybeAutoStart, { once: true });
    } else {
        maybeAutoStart();
    }

    window.__pickcatOnboarding = { start: start, finish: finish, go: go };
})();
