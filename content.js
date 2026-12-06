// 控制台策略：默认只说一句话（版本号），排查问题请在设置面板里打开「开发者模式」。
let PICKCAT_DEV = false;
let devPushHook = null;   // 工坊模块挂上来之后，用它把开关同步进沙盒
let pickcatBannerDone = false;
function pickcatVersion() {
    try { return chrome.runtime.getManifest().version; } catch (e) { return '?'; }
}
function dbg() {
    if (!PICKCAT_DEV) return;
    console.info.apply(console, arguments);
}
function pickcatBanner() {
    if (pickcatBannerDone) return;
    pickcatBannerDone = true;
    console.info('[PICKCAT Plus] v' + pickcatVersion() + (PICKCAT_DEV ? ' · 开发者模式已开启' : ''));
}

// ==========================================
// 模块 0：核心数据配置与通信
// ==========================================
let config = {
    logo: '',
    logoLight: '',
    logoDark: '',
    logoSplit: false,
    siteTheme: null,
    hideCat: false,
    kitten4: false,
    categoryList: false,
    creationGrid: false,
    maskEnabled: false,
    bgUrl: '',
    bgBase64: '',
    cursorStyle: 'default',
    customCursor: '',
    // 创作快捷入口：每个编辑器各自的显示开关（总开关仍是 kitten4）
    shortcutOn: {},
    // 用户自己加的创作入口：[{ id, title, url, icon, desc? }]
    customLinks: [],
    // 创作入口统一模型：{ order:[key], prefs:{key:{hidden,title,desc,icon}}, meta:{'site:host':{title,url,icon}} }
    editors: { order: [], prefs: {}, meta: {} }
};

function safeGetURL(path) {
    try {
        if (chrome.runtime && chrome.runtime.id) return chrome.runtime.getURL(path);
    } catch (e) { return path; }
    return path;
}

// 自定义入口的标题 / 简介是用户自己填的，拼进 innerHTML 前必须转义
function escapeHtmlText(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

// 入口图标可能是扩展包内的相对路径（必须转成 chrome-extension:// 才能加载），
// 也可能是自定义入口的 data URI / 外链图标，那种要原样用，否则 getURL 会拼出废地址。
function iconSrc(icon) {
    const v = String(icon == null ? '' : icon).trim();
    if (!v) return safeGetURL('icons/icon32.png');
    // 站内相对路径（`/_ipx/s_28x28/images/...`）必须原样留在站点上，
    // 拼成 chrome-extension:// 会直接 404，图标就白了。
    if (/^(data:image\/|https?:\/\/|\/\/|\/)/i.test(v)) return v;
    return safeGetURL(v);
}

// 读取页面“显式声明”的主题，返回 'dark' | 'light' | null（没声明）
function detectExplicitTheme() {
    const roots = [];
    if (document.documentElement) roots.push(document.documentElement);
    if (document.body && document.body !== document.documentElement) roots.push(document.body);

    for (let i = 0; i < roots.length; i++) {
        const el = roots[i];
        try {
            if (el.classList.contains('dark')) return 'dark';
            if (el.classList.contains('light')) return 'light';

            const theme = (el.getAttribute('data-theme') || '').trim().toLowerCase();
            if (theme === 'dark') return 'dark';
            if (theme === 'light') return 'light';

            const colorMode = (el.getAttribute('data-color-mode') || '').trim().toLowerCase();
            if (colorMode === 'dark') return 'dark';
            if (colorMode === 'light') return 'light';
        } catch (e) { /* 忽略单个节点异常 */ }
    }

    // 没有 class / attribute 时，看 CSS 的 color-scheme（Tailwind v4、原生 dark: 常用）
    if (roots[0]) {
        try {
            const scheme = String(getComputedStyle(roots[0]).colorScheme || '').toLowerCase();
            if (scheme.includes('dark') && !scheme.includes('light')) return 'dark';
            if (scheme.includes('light') && !scheme.includes('dark')) return 'light';
        } catch (e) { /* 忽略 */ }
    }

    return null;
}

function isDarkMode() {
    let explicit = null;
    try { explicit = detectExplicitTheme(); } catch (e) { explicit = null; }

    // ★ 网站自己声明了主题，就听网站的；不再让系统深色覆盖网站的亮色
    if (explicit === 'dark') return true;
    if (explicit === 'light') return false;

    // 网站完全没声明主题，才跟随系统
    try {
        return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (e) {
        return false;
    }
}

// ==========================================
// 模块 9 的声明（提前到这里：createSettingsPanel 在模块 9 之前执行，const 会有 TDZ）
const AI_CFG_KEY = 'pickcat_ai_cfg';
const AI_PET_POS_KEY = 'pickcat_pet_pos';
const AI_MODELS = ['deepseek-chat', 'deepseek-reasoner', 'moonshot-v1-8k', 'gpt-4o-mini'];
const AI_PET_CHOICES = ['icons/bcm1.png', 'icons/bcm2.png', 'icons/bcm_small1.png', 'icons/bcm_small2.png'];
const AI_DEFAULT = {
    enabled: false,
    key: '',
    model: 'deepseek-chat',
    base: 'https://api.deepseek.com/chat/completions',
    autosum: false,
    sumcache: true,
    editor: false,
    petOn: true,
    petImg: '',
    petPick: 'icons/bcm1.png',
    petSize: 138,
    petOpacity: 1,
    petSide: 'auto',
    petMirror: 'auto',
    modelCustom: '',
    systemPrompt: '',
    sumPrompt: '',
    sumSystem: '',
    preferPeer: true
};

let aiCfg = Object.assign({}, AI_DEFAULT);
let aiPetHost = null;
let aiPetRoot = null;
let aiPetOpen = false;
let aiEditorTipScheduled = false;
let aiPetBusy = false;
let aiChatLog = [];
let aiSessionStart = Date.now();
let aiDragState = null;
let aiPetResizeTimer = null;

// 模块 1：外观（背景、遮罩、指针）
// ==========================================
function injectCursorStyle(cursorStyle, customBase64) {
    let cursorStyleTag = document.getElementById('pickcat-cursor-style');
    if (!cursorStyle || cursorStyle === 'default') {
        if (cursorStyleTag) cursorStyleTag.remove();
        return;
    }
    if (!cursorStyleTag) {
        cursorStyleTag = document.createElement('style');
        cursorStyleTag.id = 'pickcat-cursor-style';
        document.head.appendChild(cursorStyleTag);
    }
    // custom 但没存自定义图时，直接当默认指针处理（否则会去请求不存在的 cursors/custom.png）
    if (cursorStyle === 'custom' && !customBase64) {
        if (cursorStyleTag) cursorStyleTag.remove();
        return;
    }
    let normal = cursorStyle === 'custom' ? customBase64 : safeGetURL(`cursors/${cursorStyle}.png`);
    cursorStyleTag.textContent = `
        html, body, div, span, p, h1, h2, h3, h4, h5, h6, li, ul, ol, table, tr, td, th, main, header, footer, section, article, textarea, input, a, button, [role="button"], select, option, summary, img, canvas, svg, video { cursor: url('${normal}'), auto !important; }
        a, a *, button, button *, [role="button"], .cursor-pointer, select, option, summary, [onclick], .btn { cursor: url('${normal}'), pointer !important; }
        input, textarea, [contenteditable="true"], p, span, .prose, .markdown-body { cursor: url('${normal}'), text !important; }
    `;
}

// ==========================================
// 自适应剥离站点「大背景层」
// 站点每次改版都会换容器类名（2026-10 的新版把背景画在
// div.flex.min-h-[var(--page-scroll-height,100dvh)]...bg-muted 上，
// 老的 body / #root / .min-h-dvh 全都不匹配了），所以不再靠写死选择器，
// 改成按「尺寸 + 实际计算出的背景」现场判定：占屏幕 ≥70% 宽、≥50% 高
// 且真的画了底色/背景图的元素才打标记，CSS 只对带标记的元素透明化。
// 标记是纯 attribute，随时可整批摘掉，不动任何 React 节点。
// ==========================================
const BG_STRIP_ATTR = 'data-pickcat-bg-strip';
let bgStripActive = false;
let bgStripObserver = null;
let bgStripTimer = 0;
// 两个来源都可能要求「把站点的大背景层扒掉」：
//   ① 用户自己设了背景图（bgHasCustom）
//   ② 当前主题自带整页背景（bgThemeStrip，主题清单里 pageBackground: true）
// 以前只有 ①，于是主题自己画背景时会被站点那层不透明的 bg-muted 挡住 —— 背景"没了"。
let bgHasCustom = false;
let bgThemeStrip = false;

function syncBgStrip() {
    if (bgHasCustom || bgThemeStrip) {
        if (!bgStripActive) startBgStrip();
        else scheduleBgStrip(0);
    } else {
        stopBgStrip();
    }
}

function ensureBgStripStyle() {
    let st = document.getElementById('pickcat-bg-strip-style');
    if (!st) {
        st = document.createElement('style');
        st.id = 'pickcat-bg-strip-style';
        // 只剥「底色 / 背景图」，绝不碰 backdrop-filter ——
        // 站点（以及 PickScribe 这类扩展）的弹窗毛玻璃就靠它，剥掉之后
        // 遮罩变透明，底下正文直接透上来，看着像「布局崩了」。
        st.textContent = `[${BG_STRIP_ATTR}="1"] { background-color: transparent !important; background-image: none !important; }`;
        (document.head || document.documentElement).appendChild(st);
    }
}

function contentRoot() {
    // 页面的「主内容」根节点。只沿着它的祖先链往上找背景层，
    // 因为背景层一定是包住内容的容器；而弹窗遮罩、第三方扩展的浮层
    // 都是内容的「兄弟」，从祖先链里根本走不到，天然不会误伤。
    return document.querySelector('main') ||
        document.querySelector('#__nuxt') ||
        document.querySelector('article') ||
        document.body;
}

function stripBigBackgrounds() {
    if (!bgStripActive || !document.body) return 0;
    let hits = 0;
    let node = contentRoot();
    while (node && node !== document.documentElement) {
        const parent = node.parentElement;
        if (!parent || parent === document.documentElement) break;
        // 自己的面板 / 提示层一律不碰
        if (parent.id === 'pickcat-settings-host' || parent.id === 'pickcat-ws-toast') {
            node = parent;
            continue;
        }
        const s = getComputedStyle(parent);
        const bgc = s.backgroundColor;
        const paints = (bgc && bgc !== 'rgba(0, 0, 0, 0)' && bgc !== 'transparent')
            || (s.backgroundImage && s.backgroundImage !== 'none');
        // 带毛玻璃的层是遮罩而不是背景，绝不剥（弹窗的模糊全靠它）
        const bf = s.backdropFilter || s.webkitBackdropFilter;
        const isBlur = !!(bf && bf !== 'none');
        // fixed 定位的祖先一定是「盖在页面上的层」，不是背景 —— 弹窗变暗/模糊就靠它
        const isOverlay = s.position === 'fixed';
        // 半透明的底色 = 压暗用的遮罩，不是背景（站点会把 body 的底色临时改成半透明）
        let alpha = 1;
        const mA = /rgba?\(([^)]+)\)/.exec(bgc || '');
        if (mA) {
            const parts = mA[1].split(',');
            if (parts.length >= 4) alpha = parseFloat(parts[3]);
        }
        const isDim = bgc && bgc !== 'transparent' && bgc.indexOf('rgba(') === 0 && alpha < 0.9;
        if (paints && !isBlur && !isOverlay && !isDim) {
            if (parent.getAttribute(BG_STRIP_ATTR) !== '1') {
                parent.setAttribute(BG_STRIP_ATTR, '1');
                hits++;
            }
        }
        node = parent;
    }
    return hits;
}

function scheduleBgStrip(delay) {
    if (bgStripTimer) clearTimeout(bgStripTimer);
    bgStripTimer = setTimeout(() => {
        bgStripTimer = 0;
        try { stripBigBackgrounds(); } catch (e) { /* 布局未就绪时忽略 */ }
    }, typeof delay === 'number' ? delay : 600);
}

function stopBgStrip() {
    bgStripActive = false;
    if (bgStripTimer) { clearTimeout(bgStripTimer); bgStripTimer = 0; }
    if (bgStripObserver) {
        try { bgStripObserver.disconnect(); } catch (e) { /* ignore */ }
        bgStripObserver = null;
    }
    const marked = document.querySelectorAll('[' + BG_STRIP_ATTR + ']');
    for (let i = 0; i < marked.length; i++) marked[i].removeAttribute(BG_STRIP_ATTR);
    const st = document.getElementById('pickcat-bg-strip-style');
    if (st) st.remove();
}

function startBgStrip() {
    ensureBgStripStyle();
    bgStripActive = true;
    // 站点是 SPA，首屏/hydrate/换页都可能晚一步才画出背景层，多打几枪
    [0, 400, 1200, 2600].forEach((d) => {
        setTimeout(() => { if (bgStripActive) { try { stripBigBackgrounds(); } catch (e) { /* ignore */ } } }, d);
    });
    if (!bgStripObserver && document.body) {
        bgStripObserver = new MutationObserver(() => {
            if (bgStripActive) scheduleBgStrip(600);
        });
        bgStripObserver.observe(document.body, { childList: true, subtree: true });
    }
}

function applyBackground(bgUrl, bgBase64, maskEnabled) {
    let finalUrl = bgBase64 ? bgBase64 : bgUrl;
    // 关键：只有真的设了自定义背景，才允许把站点的背景层扒掉。
    // 否则（没设背景时）连 .bg-canvas 这种装饰层一起被 background-image:none 干掉，
    // 会导致「隐藏大猫」开关怎么切都看不到猫。
    const hasBg = !!(finalUrl && String(finalUrl).trim().length >= 5);

    if (!hasBg) {
        document.documentElement.style.removeProperty('background-image');
        document.documentElement.style.removeProperty('background-size');
        document.documentElement.style.removeProperty('background-position');
        document.documentElement.style.removeProperty('background-attachment');
        document.documentElement.style.removeProperty('background-repeat');
    } else {
        // 主题包支持纯 CSS 渐变（不走图床，零请求、零字节）
        const isGradient = /^(repeating-)?(linear|radial|conic)-gradient\(/i.test(String(finalUrl).trim());
        let finalBgImage = isGradient ? String(finalUrl).trim() : `url('${finalUrl}')`;
        if (maskEnabled) {
            const isDark = isDarkMode();
            const maskColor = isDark ? 'rgba(15, 15, 15, 0.85)' : 'rgba(255, 255, 255, 0.85)';
            finalBgImage = `linear-gradient(${maskColor}, ${maskColor}), ${isGradient ? String(finalUrl).trim() : `url('${finalUrl}')`}`;
        }
        document.documentElement.style.setProperty('background-image', finalBgImage, 'important');
        document.documentElement.style.setProperty('background-size', 'cover', 'important');
        document.documentElement.style.setProperty('background-position', 'center', 'important');
        document.documentElement.style.setProperty('background-attachment', 'fixed', 'important');
        document.documentElement.style.setProperty('background-repeat', 'no-repeat', 'important');
    }
    let style = document.getElementById('pickcat-custom-theme-style');
    if (!style) {
        style = document.createElement('style');
        style.id = 'pickcat-custom-theme-style';
        document.head.appendChild(style);
    }
    style.textContent = `
        ${hasBg ? `body { background-color: transparent !important; background-image: none !important; }` : ''}
        .pickcat-grid-layout { display: grid !important; grid-template-columns: repeat(2, minmax(0, 1fr)) !important; gap: 12px !important; width: 100% !important; }
        .pickcat-category-listified { display: flex !important; flex-direction: column !important; gap: 12px !important; width: 100% !important; }
        [data-pickcat-hidden] { display: none !important; }
    `;

    // 站点的大背景层靠「现场判定」处理，别写死类名（站点一改版就失效）
    bgHasCustom = hasBg;
    syncBgStrip();
}


// 替换站点左上角的 PICKCAT logo。
// 移植自社区衍生版 Pickcat Plus Pro（作者 Helen.S / @Helencpu），只取了这一项功能。
// 站点是 SPA，logo 会随路由与明暗切换重渲（而且亮/暗是两张 <img>），
// 所以这里不缓存节点、每轮都按选择器重新扫一遍，并把原 src 存在属性里以便还原。
// 决定「亮色模式该用哪张、暗色模式该用哪张」。
// 规则（用户 2.7.1 的要求）：
//   关掉「明暗分别设置」-> 两张都用通用图（旧行为）；
//   打开 -> 亮色优先 pickcatLogoLight、暗色优先 pickcatLogoDark；
//   只上传了其中一张 -> 另一张也用它（不会出现一半没换）。
const SITE_ORIGIN = 'https://pickcat.dao3.fun';

// 把用户贴进来的东西变成能直接用的图片地址。
// 支持：完整直链 / 站内图床链接（/api/v1/files/<id>）/ 只贴图片 ID / data URI / 裸域名。
function normalizeImgInput(v) {
    let t = String(v == null ? '' : v).trim();
    if (!t) return '';
    // 顺手去掉从 markdown 或 HTML 里复制带来的包裹符号
    t = t.replace(/^[<"'\s]+|[>"'\s]+$/g, '').trim();
    if (!t) return '';
    if (/^data:image\//i.test(t)) return t;
    // 站内帖子里贴图写成 ![图片ID]（或 [图片ID]），直接取括号里那串
    const md = t.match(/^!?\[([^\]\s]{6,})\]$/);
    if (md) t = md[1];
    // 背景框还允许写 CSS：渐变 / url(...) / 颜色值，这些原样放行，别硬拼成图片地址
    if (/^(repeating-)?(linear|radial|conic)-gradient\(/i.test(t)) return t;
    if (/^url\(/i.test(t)) return t;
    if (/^#[0-9a-fA-F]{3,8}$/.test(t)) return t;
    if (/^(rgba?|hsla?|oklch|oklab|lab|lch|color)\(/i.test(t)) return t;
    // 站内图床：可以是完整地址、/api/v1/files/<id>、api/v1/files/<id>，或者只有 <id>
    const m = t.match(/^(?:https?:\/\/(?:www\.)?pickcat\.dao3\.fun)?\/?(?:api\/v1\/)?files\/([A-Za-z0-9_-]{6,})\/?$/i);
    if (m) return SITE_ORIGIN + '/api/v1/files/' + m[1];
    if (/^[A-Za-z0-9_-]{6,}$/.test(t) && t.indexOf('.') < 0) return SITE_ORIGIN + '/api/v1/files/' + t;
    if (/^\/\//.test(t)) return 'https:' + t;
    if (/^\//.test(t)) return SITE_ORIGIN + t;
    if (!/^https?:\/\//i.test(t)) return 'https://' + t;
    return t;
}

// 面板上那行状态文字：区分上传的图 / 站内图床 / 外部链接
function logoValueText(v) {
    const t = String(v || '');
    if (!t) return '未设置';
    if (t.startsWith('data:')) return '已设置（上传的图片）';
    if (t.indexOf('/api/v1/files/') >= 0) return '已设置（站内图床）';
    return '已设置（外部链接）';
}

function logoPair() {
    const single = config.logo || '';
    if (!config.logoSplit) return { light: single, dark: single };
    const L = config.logoLight || config.logoDark || single;
    const D = config.logoDark || config.logoLight || single;
    return { light: L, dark: D };
}

// 把本地图片压到指定最大宽度再转成 data URI（面板里所有「上传图片」共用）
function compressImageFile(file, maxWidth, cb) {
    if (!file) { cb(''); return; }
    const reader = new FileReader();
    reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                const limit = maxWidth || 512;
                let width = img.width, height = img.height;
                if (width > limit) { height = Math.round((height * limit) / width); width = limit; }
                canvas.width = width; canvas.height = height;
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                cb(canvas.toDataURL('image/png'));
            } catch (e) { cb(''); }
        };
        img.onerror = () => cb('');
        img.src = ev.target.result;
    };
    reader.onerror = () => cb('');
    reader.readAsDataURL(file);
}

// ==========================================
// 模块 2.7：整站自定义（本站配色 / 页眉页脚侧栏主内容 / 自定义 CSS）
// 思路与 Pro+ 一致：纯增量 CSS，只覆盖站点收敛在 --ui-* 里的变量；
// 不删节点、不挪节点，避免 Nuxt 重渲染把改动冲掉。
// ==========================================
const SITE_THEME_STYLE_ID = 'pickcat-site-theme-style';
const SITE_THEME_DEFAULTS = {
    colors: { primary: '', bg: '', shell: '', card: '', text: '', muted: '', border: '', radius: '' },
    header: { hide: false, height: '', bg: '', text: '' },
    footer: { hide: false, bg: '', text: '', padding: '' },
    aside: { hide: false, width: '' },
    main: { width: '' },
    card: { shadow: '' },
    css: ''
};

function siteThemeText(v, max) {
    const t = String(v == null ? '' : v).trim();
    return t.slice(0, max || 60);
}

// 尺寸类取值（高度 / 宽度 / 内边距 / 圆角）：只剔掉能冲出这条声明的字符。
// 补单位不在这里做 —— 边输边补会在用户打到一半时把框里改掉，改由失焦时 siteThemeUnitize() 处理。
function siteThemeSize(v, max) {
    const t = String(v == null ? '' : v)
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/[;{}<>\\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (!t) return '';
    return t.slice(0, max || 20);
}

// 失焦时才补单位：`64` → `64px`、`16 24` → `16px 24px`；已经有单位的、auto / % / calc() 原样不动
function siteThemeUnitize(v) {
    const t = String(v == null ? '' : v).trim();
    if (!t) return '';
    return t.split(/\s+/).map(function (w) {
        return /^-?\d*\.?\d+$/.test(w) ? w + 'px' : w;
    }).join(' ');
}

// 圆角滑块只用 0–32px，存量的 0.5rem / 12px 之类都要能换算回来
const SITE_RADIUS_MIN = 0;
const SITE_RADIUS_MAX = 32;
function siteThemeRadiusPx(v) {
    const s = String(v == null ? '' : v).trim().toLowerCase();
    if (!s) return null;
    const m = s.match(/^(-?\d*\.?\d+)\s*(px|rem|em)?$/);
    if (!m) return null;
    let n = parseFloat(m[1]);
    const unit = m[2] || 'px';
    if (unit === 'rem' || unit === 'em') n *= 16;
    if (!isFinite(n)) return null;
    return Math.max(SITE_RADIUS_MIN, Math.min(SITE_RADIUS_MAX, Math.round(n)));
}

function siteThemeNormalize(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    const out = {
        colors: {}, header: {}, footer: {}, aside: {}, main: {}, card: {},
        css: siteThemeText(src.css, 20000)
    };
    const c = src.colors && typeof src.colors === 'object' ? src.colors : {};
    Object.keys(SITE_THEME_DEFAULTS.colors).forEach(function (k) {
        out.colors[k] = siteThemeText(c[k], 40);
    });
    // 圆角走滑块：干净的数值同时容得下老版本手打的 0.5rem / 8px / 50%
    out.colors.radius = siteThemeSize(c.radius, 20);
    const h = src.header && typeof src.header === 'object' ? src.header : {};
    out.header.hide = h.hide === true;
    out.header.height = siteThemeSize(h.height, 20);
    out.header.bg = siteThemeText(h.bg, 60);
    out.header.text = siteThemeText(h.text, 40);
    const f = src.footer && typeof src.footer === 'object' ? src.footer : {};
    out.footer.hide = f.hide === true;
    out.footer.bg = siteThemeText(f.bg, 60);
    out.footer.text = siteThemeText(f.text, 40);
    out.footer.padding = siteThemeSize(f.padding, 20);
    const a = src.aside && typeof src.aside === 'object' ? src.aside : {};
    out.aside.hide = a.hide === true;
    out.aside.width = siteThemeSize(a.width, 20);
    const m = src.main && typeof src.main === 'object' ? src.main : {};
    out.main.width = siteThemeSize(m.width, 20);
    const k = src.card && typeof src.card === 'object' ? src.card : {};
    out.card.shadow = siteThemeText(k.shadow, 20);
    return out;
}

// 自定义 CSS 的消毒：外链图片、@import、脚本一律拆掉（保持「不联网」这条底线）
function siteThemeSanitizeCss(css) {
    let t = String(css || '');
    if (!t) return '';
    t = t.replace(/<\/?(style|script)[^>]*>/gi, '');
    t = t.replace(/@import[^;]*;?/gi, '');
    t = t.replace(/url\(\s*['"]?(?:https?:)?\/\/[^)]*\)/gi, 'none');
    t = t.replace(/expression\s*\(/gi, '');
    t = t.replace(/javascript:/gi, '');
    return t.trim().slice(0, 20000);
}

const SITE_CARD_SHADOWS = {
    none: 'none',
    soft: '0 1px 2px rgba(0,0,0,.06)',
    mid: '0 4px 14px rgba(0,0,0,.10)',
    strong: '0 10px 30px rgba(0,0,0,.18)'
};

function siteThemeCss(t) {
    const parts = [];
    const vars = [];
    const setVar = function (name, val) {
        if (val) vars.push(name + ':' + val + ' !important;');
    };
    const c = t.colors || {};
    setVar('--ui-primary', c.primary);
    setVar('--ui-bg', c.bg);
    setVar('--ui-bg-shell', c.shell);
    setVar('--ui-card-translucent', c.card);
    if (c.card) vars.push('--ui-bg-elevated:' + c.card + ' !important;');
    if (c.bg) vars.push('--ui-bg-muted:' + c.bg + ' !important;');
    setVar('--ui-text', c.text);
    setVar('--ui-text-muted', c.muted);
    setVar('--ui-border', c.border);
    if (c.border) vars.push('--ui-border-muted:' + c.border + ' !important;');
    setVar('--ui-radius', c.radius);
    if (vars.length) parts.push('html:root{' + vars.join('') + '}');

    const h = t.header || {};
    if (h.hide) {
        parts.push('html body header{display:none !important;}');
    } else {
        if (h.height) parts.push('html body header{height:' + h.height + ' !important;min-height:' + h.height + ' !important;}');
        if (h.bg) parts.push('html body header{background:' + h.bg + ' !important;}');
        if (h.text) parts.push('html body header, html body header a, html body header button, html body header span{color:' + h.text + ' !important;}');
    }

    const f = t.footer || {};
    if (f.hide) {
        parts.push('html body footer{display:none !important;}');
    } else {
        if (f.bg) parts.push('html body footer{background:' + f.bg + ' !important;}');
        if (f.text) parts.push('html body footer, html body footer a, html body footer button, html body footer span{color:' + f.text + ' !important;}');
        if (f.padding) parts.push('html body footer{padding:' + f.padding + ' !important;}');
    }

    const a = t.aside || {};
    if (a.hide) {
        parts.push('html body aside{display:none !important;}');
        // 侧栏藏了列还在：主内容把空出来的那一列吃掉
        parts.push('html body main{grid-template-columns:minmax(0,1fr) !important;}');
    } else if (a.width) {
        parts.push('html body aside{width:' + a.width + ' !important;flex-basis:' + a.width + ' !important;max-width:' + a.width + ' !important;}');
    }

    const m = t.main || {};
    if (m.width) parts.push('html body main{max-width:' + m.width + ' !important;margin-left:auto !important;margin-right:auto !important;}');

    const k = t.card || {};
    if (k.shadow && SITE_CARD_SHADOWS[k.shadow]) {
        parts.push('html body article{box-shadow:' + SITE_CARD_SHADOWS[k.shadow] + ' !important;}');
    }

    const userCss = siteThemeSanitizeCss(t.css);
    if (userCss) parts.push(userCss);
    return parts.join('\n');
}

function applySiteTheme() {
    const t = siteThemeNormalize(config.siteTheme);
    const css = siteThemeCss(t);
    const head = document.head || document.documentElement;
    let el = document.getElementById(SITE_THEME_STYLE_ID);
    if (!css) {
        if (el) el.remove();
        return;
    }
    if (!head) return;
    if (!el) {
        el = document.createElement('style');
        el.id = SITE_THEME_STYLE_ID;
    }
    if (el.textContent !== css) el.textContent = css;
    // 始终挂在最后：用户自己的整站设置要压过主题包
    if (head.lastElementChild !== el) head.appendChild(el);
}

// 最近几次自己写进 storage 的整站设置（JSON）。onChanged 是异步的，只记「最后一次」
// 会被更早的回声撞上 —— 用户打字打一半，框里就被回填成 64px 了
const SITE_THEME_RECENT_WRITES = [];
function siteThemeMarkWrite(val) {
    SITE_THEME_RECENT_WRITES.push(JSON.stringify(val));
    if (SITE_THEME_RECENT_WRITES.length > 8) SITE_THEME_RECENT_WRITES.shift();
}

// 整站自定义这一页的 UI（在 createSettingsPanel 里被调用一次）
function buildSiteThemeTab(root) {
    const pane = root.getElementById('tab-sitetheme');
    if (!pane) return null;

    const R = root;
    const E = function (id) { return R.getElementById(id); };
    const colorRow = function (label, id, ph, pickable) {
        return '<div class="st-row"><label>' + label + '</label>'
            + '<input type="text" id="' + id + '" placeholder="' + ph + '">'
            + (pickable === false ? '' : '<input type="color" class="st-color" id="' + id + 'Color" title="点这里挑颜色">')
            + '</div>';
    };
    const switchRow = function (label, id) {
        return '<div class="row-card st-switch"><div class="row-info"><div class="row-title">' + label + '</div></div>'
            + '<label class="toggle-switch"><input type="checkbox" id="' + id + '"><span class="toggle-slider"></span></label></div>';
    };

    pane.innerHTML = ''
        + '<div class="section-title">整站配色</div>'
        + '<div class="row-card st-card">'
        + colorRow('主色', 'stPrimary', '#fa322d')
        + colorRow('页面背景', 'stBg', '留空跟随站点')
        + colorRow('页眉 / 页脚背景', 'stShell', '留空跟随站点')
        + colorRow('卡片背景', 'stCard', '留空跟随站点')
        + colorRow('正文颜色', 'stText', '留空跟随站点')
        + colorRow('次要文字', 'stMuted', '留空跟随站点')
        + colorRow('边框', 'stBorder', '留空跟随站点')
        + '<div class="st-row st-radius-row"><label>全局圆角</label>'
        + '<input type="range" class="st-range" id="stRadius" min="0" max="32" step="1" value="8" title="0 = 直角，越大越圆">'
        + '<span class="st-range-num" id="stRadiusVal">跟随站点</span>'
        + '<button type="button" class="st-follow" id="stRadiusFollow">跟随站点</button>'
        + '</div>'
        + '<div class="st-hint">点右边的色块可以直接挑颜色；也可以手打 #fff、rgba(0,0,0,.5)、oklch(…)。留空 = 跟随站点。圆角拖动滑块即可，点「跟随站点」清除。</div>'
        + '</div>'

        + '<div class="section-title">页眉 / 页脚 / 侧栏 / 主内容</div>'
        + switchRow('隐藏页眉', 'stHeaderHide')
        + '<div class="row-card st-card">'
        + colorRow('页眉高度', 'stHeaderHeight', '例如 64px', false)
        + colorRow('页眉背景', 'stHeaderBg', '留空跟随站点')
        + colorRow('页眉文字色', 'stHeaderText', '留空跟随站点')
        + '</div>'
        + switchRow('隐藏页脚', 'stFooterHide')
        + '<div class="row-card st-card">'
        + colorRow('页脚背景', 'stFooterBg', '留空跟随站点')
        + colorRow('页脚文字色', 'stFooterText', '留空跟随站点')
        + colorRow('页脚内边距', 'stFooterPadding', '例如 16px 24px', false)
        + '</div>'
        + switchRow('隐藏侧栏', 'stAsideHide')
        + '<div class="row-card st-card">'
        + colorRow('侧栏宽度', 'stAsideWidth', '例如 288px', false)
        + colorRow('主内容最大宽度', 'stMainWidth', '例如 1280px', false)
        + '<div class="st-row"><label>卡片阴影</label>'
        + '<select id="stCardShadow"><option value="">跟随站点</option><option value="none">去掉阴影</option><option value="soft">轻</option><option value="mid">中</option><option value="strong">重</option></select></div>'
        + '</div>'

        + '<div class="section-title">高级：自定义 CSS</div>'
        + '<div class="row-card st-card">'
        + '<textarea id="stCss" rows="8" class="st-css" placeholder="例如：&#10;article { border-left: 3px solid var(--ui-primary) !important; }&#10;footer nav { display: flex !important; }"></textarea>'
        + '<div class="st-hint">外链图片 url(http…) 与 @import 会被自动去掉（扩展不联网）。</div>'
        + '</div>'

        + '<div class="st-credit">🪄 整站自定义参考自社区衍生版 PICKCAT Pro+ · 作者 原664766020</div>'
        + '<div style="display:flex; gap:8px; margin-top:14px;">'
        + '<button id="stReset" class="btn-danger" style="flex:1;">恢复默认（清空整站自定义）</button>'
        + '</div>';

    // 样式（注入到 shadow 的 style 里一次即可，这里用内联 <style> 更省事）
    if (!R.getElementById('st-style')) {
        const st = document.createElement('style');
        st.id = 'st-style';
        st.textContent = ''
            + '.st-card{flex-direction:column;align-items:stretch;gap:10px;}'
            + '.st-row{display:flex;align-items:center;gap:10px;}'
            + '.st-row label{width:112px;flex:none;font-size:13px;color:var(--text-muted);}'
            + '.st-row input[type="text"],.st-row select{flex:1;min-width:0;padding:8px 10px;border-radius:var(--radius-ctl);border:1px solid var(--border);background:var(--bg-sunken,var(--bg-card));color:var(--text-main);font-size:13px;}'
            + '.st-css{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:var(--radius-ctl);border:1px solid var(--border);background:var(--bg-sunken,var(--bg-card));color:var(--text-main);font:12px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace;resize:vertical;}'
            + '.st-hint{font-size:11.5px;color:var(--text-muted);line-height:1.5;}'
            + '.st-switch{align-items:center;}'
            + '.st-color{width:36px;flex:none;height:34px;padding:0;border:1px solid var(--border-ctl);border-radius:10px;background:transparent;cursor:pointer;transition:box-shadow .15s,transform .15s;}'
            + '.st-color:hover{transform:translateY(-1px);box-shadow:0 0 0 2px var(--primary-weak);}'
            + '.st-color::-webkit-color-swatch-wrapper{padding:0;}'
            + '.st-color::-webkit-color-swatch{border:none;border-radius:8px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12);}'
            + '.st-color.is-empty{opacity:.5;}'
            + '.st-color.is-empty:hover{opacity:.85;}'
            + '.st-radius-row{gap:8px;}'
            + '.st-range{flex:1;min-width:0;height:22px;margin:0;accent-color:var(--primary);cursor:pointer;background:transparent;}'
            + '.st-range:focus-visible{outline:2px solid var(--primary-weak);outline-offset:2px;border-radius:6px;}'
            + '.st-range-num{flex:none;min-width:52px;text-align:right;font-size:12.5px;font-variant-numeric:tabular-nums;color:var(--text-main);}'
            + '.st-follow{flex:none;padding:4px 8px;font-size:11.5px;line-height:1.4;border-radius:999px;border:1px solid var(--border);background:var(--bg-card);color:var(--text-muted);cursor:pointer;transition:color .15s,border-color .15s;}'
            + '.st-follow[hidden]{display:none;}'
            + '.st-follow:hover:not(:disabled){color:var(--primary);border-color:var(--primary);}'
            + '.st-follow:disabled{opacity:.45;cursor:default;}'
            + '.st-credit{margin-top:12px;font-size:11.5px;line-height:1.6;color:var(--text-muted);opacity:.85;}'
            + '.st-credit b{color:var(--text-main);font-weight:600;}';
        R.appendChild(st);
    }

    // 全局圆角：滑块存 px；radiusFollow = 没设过，交给站点自己的 --ui-radius
    let radiusFollow = true;

    function collect() {
        return {
            colors: {
                primary: E('stPrimary').value,
                bg: E('stBg').value,
                shell: E('stShell').value,
                card: E('stCard').value,
                text: E('stText').value,
                muted: E('stMuted').value,
                border: E('stBorder').value,
                radius: radiusFollow ? '' : (E('stRadius').value + 'px')
            },
            header: { hide: E('stHeaderHide').checked, height: E('stHeaderHeight').value, bg: E('stHeaderBg').value, text: E('stHeaderText').value },
            footer: { hide: E('stFooterHide').checked, bg: E('stFooterBg').value, text: E('stFooterText').value, padding: E('stFooterPadding').value },
            aside: { hide: E('stAsideHide').checked, width: E('stAsideWidth').value },
            main: { width: E('stMainWidth').value },
            card: { shadow: E('stCardShadow').value },
            css: E('stCss').value
        };
    }

    let timer = null;
    function save() {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
            const val = siteThemeNormalize(collect());
            config.siteTheme = val;
            applySiteTheme();
            siteThemeMarkWrite(val);
            chrome.storage.local.set({ pickcatSiteTheme: val });
        }, 260);
    }

    // 颜色选择器 ⇄ 文本框双向同步：挑色写文本，文本是合法 hex 时回填取色器
    const HEX6 = /^#[0-9a-fA-F]{6}$/;
    const PICKERS = Array.prototype.slice.call(pane.querySelectorAll('input.st-color'));
    PICKERS.forEach(function (picker) {
        const txt = E(picker.id.replace(/Color$/, ''));
        if (!txt) return;
        picker.addEventListener('input', function () {
            txt.value = picker.value;
            picker.classList.remove('is-empty');
            save();
        });
        txt.addEventListener('input', function () {
            const v = txt.value.trim();
            if (HEX6.test(v)) picker.value = v.toLowerCase();
        });
    });

    [
        'stPrimary', 'stBg', 'stShell', 'stCard', 'stText', 'stMuted', 'stBorder',
        'stHeaderHeight', 'stHeaderBg', 'stHeaderText',
        'stFooterBg', 'stFooterText', 'stFooterPadding',
        'stAsideWidth', 'stMainWidth', 'stCss'
    ].forEach(function (id) {
        const el = E(id);
        if (el) el.addEventListener('input', save);
    });

    // 尺寸框：输入时一个字都不改（打到一半被补成 64px 很别扭），
    // 失焦（点空白处 / Tab 走 / 点了别的控件）统一检查，没单位才补
    [
        'stHeaderHeight', 'stFooterPadding', 'stAsideWidth', 'stMainWidth'
    ].forEach(function (id) {
        const el = E(id);
        if (!el) return;
        el.addEventListener('blur', function () {
            const before = el.value;
            const after = siteThemeUnitize(before);
            if (after === before.trim()) return;
            el.value = after;
            save();
        });
    });

    // 圆角滑块：拖动即时改页面，存储仍走 260ms 防抖
    const RANGE = E('stRadius');
    const RANGE_NUM = E('stRadiusVal');
    const RANGE_FOLLOW = E('stRadiusFollow');
    function syncRadius() {
        if (!RANGE) return;
        if (RANGE_NUM) RANGE_NUM.textContent = radiusFollow ? '跟随站点' : (RANGE.value + 'px');
        if (RANGE_FOLLOW) {
            RANGE_FOLLOW.hidden = radiusFollow;
            RANGE_FOLLOW.disabled = radiusFollow;
            RANGE_FOLLOW.title = '清除设定，回到站点自己的圆角';
        }
        RANGE.setAttribute('aria-valuetext', radiusFollow ? '跟随站点' : (RANGE.value + 'px'));
    }
    if (RANGE) {
        RANGE.addEventListener('input', function () {
            radiusFollow = false;
            syncRadius();
            config.siteTheme = siteThemeNormalize(collect());
            applySiteTheme();
            save();
        });
    }
    if (RANGE_FOLLOW) {
        RANGE_FOLLOW.addEventListener('click', function () {
            if (radiusFollow) return;
            radiusFollow = true;
            syncRadius();
            save();
        });
    }
    ['stHeaderHide', 'stFooterHide', 'stAsideHide'].forEach(function (id) {
        const el = E(id);
        if (el) el.addEventListener('change', save);
    });
    const shadowSel = E('stCardShadow');
    if (shadowSel) shadowSel.addEventListener('change', save);

    E('stReset').addEventListener('click', function () {
        chrome.storage.local.set({ pickcatSiteTheme: null }, function () {
            siteThemeMarkWrite(null);
            config.siteTheme = null;
            applySiteTheme();
            fill(null);
            Workshop.toast('整站自定义已清空，页面回到原样', 3000, { tone: 'ok' });
        });
    });

    function fill(raw) {
        const t = siteThemeNormalize(raw);
        const set = function (id, v) { const el = E(id); if (el) el.value = v || ''; };
        set('stPrimary', t.colors.primary); set('stBg', t.colors.bg); set('stShell', t.colors.shell);
        set('stCard', t.colors.card); set('stText', t.colors.text); set('stMuted', t.colors.muted);
        set('stBorder', t.colors.border);
        const rn = siteThemeRadiusPx(t.colors.radius);
        radiusFollow = rn === null;
        if (E('stRadius')) E('stRadius').value = String(rn === null ? 8 : rn);
        syncRadius();
        set('stHeaderHeight', t.header.height); set('stHeaderBg', t.header.bg); set('stHeaderText', t.header.text);
        set('stFooterBg', t.footer.bg); set('stFooterText', t.footer.text); set('stFooterPadding', t.footer.padding);
        set('stAsideWidth', t.aside.width); set('stMainWidth', t.main.width); set('stCss', t.css);
        E('stHeaderHide').checked = t.header.hide;
        E('stFooterHide').checked = t.footer.hide;
        E('stAsideHide').checked = t.aside.hide;
        E('stCardShadow').value = t.card.shadow || '';
        PICKERS.forEach(function (picker) {
            const txt = E(picker.id.replace(/Color$/, ''));
            const v = ((txt && txt.value) || '').trim();
            const ok = HEX6.test(v);
            picker.value = ok ? v.toLowerCase() : '#555555';
            picker.classList.toggle('is-empty', !ok);
            picker.title = ok ? '点这里换一种颜色' : '现在跟随站点（未设置）；点这里挑一种颜色';
        });
    }

    fill(config.siteTheme);
    return { fill: fill, save: save };
}

function applyLogo() {
    const SEL = 'a[href="/"] img[src*="pickcat-logo"], img[src*="pickcat-logo"]';
    // 换过之后 src 里就没有 pickcat-logo 了，靠这个标记才找得回来（Pro 原版这里还原会失效）
    const OWN = 'img[data-pickcat-logo]';
    const pair = logoPair();
    const L = (pair.light && String(pair.light).trim()) || '';
    const D = (pair.dark && String(pair.dark).trim()) || '';
    const styleEl = document.getElementById('pickcat-logo-style');

    if (!L && !D) {
        if (styleEl) styleEl.remove();
        document.querySelectorAll(SEL + ', ' + OWN).forEach((img) => {
            const orig = img.getAttribute('data-pickcat-orig-src');
            if (orig === null) return;
            img.setAttribute('src', orig);
            img.removeAttribute('data-pickcat-orig-src');
            img.removeAttribute('data-pickcat-logo');
            img.style.objectFit = '';
        });
        return;
    }

    // 自定义图通常和站点 logo 比例不同：让它在原来的框里完整显示，不要被拉变形
    if (!styleEl) {
        const st = document.createElement('style');
        st.id = 'pickcat-logo-style';
        st.textContent = 'a[href="/"] img[src*="pickcat-logo"], img[data-pickcat-logo] { object-fit: contain !important; }';
        (document.head || document.documentElement).appendChild(st);
    }

    document.querySelectorAll(SEL + ', ' + OWN).forEach((img) => {
        if (!img.hasAttribute('data-pickcat-orig-src')) img.setAttribute('data-pickcat-orig-src', img.getAttribute('src') || '');
        img.setAttribute('data-pickcat-logo', '1');
        // 站点用两张图区分明暗，文件名里带 light / dark；按原图判断该配哪一张
        const orig = String(img.getAttribute('data-pickcat-orig-src') || '').toLowerCase();
        const wantDark = orig.indexOf('dark') >= 0 && orig.indexOf('light') < 0;
        const v = wantDark ? (D || L) : (L || D);
        if (v && img.getAttribute('src') !== v) {
            img.removeAttribute('srcset');
            img.removeAttribute('sizes');
            img.setAttribute('src', v);
        }
        img.style.objectFit = 'contain';
    });
}

function applyHideCat(hide) {
    let style = document.getElementById('pickcat-hide-cat-style');
    if (hide) {
        if (!style) {
            style = document.createElement('style');
            style.id = 'pickcat-hide-cat-style';
            document.head.appendChild(style);
        }
        style.textContent = `
            img[src*="home-decoration"], img[src*="search-decoration"], img[src*="post-composer-decoration"], img[src*="composer-decoration"] { display: none !important; }
            [style*="home-decoration"], [style*="search-decoration"] { background-image: none !important; }
        `;
    } else {
        if (style) style.remove();
    }
}

// ==========================================
// 模块 2：社区优化
// ==========================================
// ---- 创作栏快捷入口（Kitten3 / Kitten4 / BoxPlay / VOXA）----
// 做法统一：克隆站点现有的 KittenN 卡片，只换标题 / 图标 / 链接 / 简介，
// 原节点一根手指都不动，关掉开关就把克隆删掉，页面当场回到原样。
const KITTEN3_DESC = '和搭积木一样有趣的编程';
// key 是「每个编辑器的显示开关」存的键，改 key 会让老用户的关闭状态失效，别乱改
const CREATION_SHORTCUTS = [
    { key: 'kitten4', id: 'pickcat-custom-kitten4', title: 'Kitten4', url: 'https://kitten4.codemao.cn/', icon: 'icons/kitten4.png', desc: '体验全新升级的源码编辑器' },
    { key: 'kitten3', id: 'pickcat-custom-kitten3', title: 'Kitten3', url: 'https://kitten.codemao.cn/', icon: 'icons/kitten3.png', desc: KITTEN3_DESC },
    { key: 'boxplay', id: 'pickcat-custom-boxplay', title: 'BoxPlay', url: 'https://boxplay.dao3.fun/', icon: 'icons/boxplay.png', desc: '把想象变成作品' },
    { key: 'voxa', id: 'pickcat-custom-voxa', title: 'VOXA', url: 'https://staging-local.dao3.fun/voxa/', icon: 'icons/dao3.png', desc: '岛3模型在线编辑器' }
];

// ==========================================
// 创作入口统一模型：站点自带 + 扩展自带 + 用户自定义
// ==========================================
// key 规则（改 key 会让老用户的设置失效，别乱改）：
//   site:<hostname>  站点自己的编辑器卡（MOSS / KittenN / CoCo / 海龟…）
//   sc:<key>         扩展自带的入口（kitten4 / kitten3 / boxplay / voxa）
//   custom:<id>      用户自己加的入口（存在 pickcatCustomLinks 里）
// 站点卡的 key 用域名而不是标题：站点改文案时认不出卡，改域名才会。
const SITE_EDITOR_ATTR = 'data-pickcat-ed-key';
const EDITOR_DESC_ATTR = 'data-pickcat-ed-desc';
const EDITOR_CELL_ATTR = 'data-pickcat-ed-cell';
const EDITOR_ORIG_TITLE = 'data-pickcat-ed-title';
const EDITOR_ORIG_STYLE = 'data-pickcat-ed-style';
const EDITOR_ORIG_SRC = 'data-pickcat-ed-src';
const EDITOR_ORIG_SRCSET = 'data-pickcat-ed-srcset';

// 站点自带入口的默认简介。用户改过就用用户的，没改过就补这一行；
// 用户在面板里把简介清空，表示「这一行不要」，不会再回落到这里。
const EDITOR_DEFAULT_DESCS = {
    'moss.pickcat.dao3.fun': '更自由、更强劲的编辑器',
    'kn.codemao.cn': '三端合一的新一代编辑器',
    'coco.codemao.cn': '让世界没有难做的App',
    'turtle.codemao.cn': '学习python，如此简单'
};

function editorDefaultDesc(key) {
    return EDITOR_DEFAULT_DESCS[String(key || '').replace(/^site:/, '')] || '';
}

function editorHostOf(url) {
    try {
        const u = new URL(String(url || ''), location.href);
        if (!/^https?:$/.test(u.protocol)) return '';
        return u.hostname.toLowerCase();
    } catch (e) { return ''; }
}

// 一个入口元素的 key。先看显式标记（站点改编过 / 我们注入的），再按 href 推。
function editorKeyOf(el) {
    if (!el || !el.getAttribute) return '';
    const marked = el.getAttribute(SITE_EDITOR_ATTR);
    if (marked) return marked;
    const sid = el.getAttribute('data-pickcat-sc');
    if (sid) {
        const hit = CREATION_SHORTCUTS.find(sc => sc.id === sid);
        if (hit) return 'sc:' + hit.key;
        // 多容器场景下我们的 id 会带 -g1 / -g2 后缀，自定义入口的 id 就是它本身
        const plain = String(sid).replace(/^pickcat-custom-/, '').replace(/-g\d+$/, '');
        if (CREATION_SHORTCUTS.some(sc => sc.key === plain)) return 'sc:' + plain;
        return 'custom:' + plain;
    }
    const host = editorHostOf(el.getAttribute('href') || '');
    if (!host) return '';
    if (!/(^|\.)codemao\.cn$|(^|\.)dao3\.fun$/.test(host)) return '';
    return 'site:' + host;
}

// 图片值只放行图片，防止把 javascript: 之类的东西塞进 img.src
function editorImageValue(v) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (/^data:image\//i.test(s)) return s;
    if (/^https?:\/\//i.test(s)) return s.slice(0, 4096);
    if (/^\/api\/v1\/files\//.test(s)) return s;
    if (/^!\[[^\]]+\]$/.test(s)) return s.slice(0, 200);
    if (/^[A-Za-z0-9_-]{6,64}$/.test(s)) return s;
    return '';
}

function sanitizeEditors(raw) {
    const out = { order: [], prefs: {}, meta: {} };
    const src = (raw && typeof raw === 'object') ? raw : {};
    const text = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
    const validKey = (k) => /^(site|sc|custom):/.test(String(k || ''));

    const seen = {};
    (Array.isArray(src.order) ? src.order : []).forEach((k) => {
        const key = String(k || '').trim();
        if (!key || !validKey(key) || seen[key]) return;
        seen[key] = true;
        out.order.push(key);
    });

    const prefs = (src.prefs && typeof src.prefs === 'object') ? src.prefs : {};
    Object.keys(prefs).forEach((k) => {
        if (!validKey(k)) return;
        const p = prefs[k] || {};
        const one = {};
        if (p.hidden === true) one.hidden = true;
        const t = text(p.title, 24);
        if (t) one.title = t;
        // 简介允许空字符串：那表示「不要这一行」，所以看的是字段在不在。
        if (Object.prototype.hasOwnProperty.call(p, 'desc')) one.desc = text(p.desc, 60);
        const icon = editorImageValue(p.icon);
        if (icon) one.icon = icon;
        if (Object.keys(one).length) out.prefs[k] = one;
    });

    const meta = (src.meta && typeof src.meta === 'object') ? src.meta : {};
    Object.keys(meta).forEach((k) => {
        if (!/^site:/.test(k)) return;
        const m = meta[k] || {};
        // 旧版本把页脚的「用户服务协议 / 个人信息保护政策」也误当成创作入口存过，
        // 这里顺手清掉；面板按 url 也能再挡一次。
        if (/\/docs\//i.test(String(m.url || ''))) return;
        out.meta[k] = {
            title: text(m.title, 24),
            url: text(m.url, 300),
            icon: text(m.icon, 500)
        };
    });
    return out;
}

function editorPrefs() {
    if (!config.editors || typeof config.editors !== 'object' ||
        !Array.isArray(config.editors.order)) {
        config.editors = sanitizeEditors(config.editors);
    }
    return config.editors;
}

function editorPrefOf(key) {
    const p = editorPrefs().prefs || {};
    return p[key] || {};
}

// 老版本把扩展自带的 4 个入口存在 pickcatShortcutOn 里，读的时候继续认，写的时候不再写。
function editorHidden(key) {
    const p = editorPrefOf(key);
    if (typeof p.hidden === 'boolean') return p.hidden;
    if (/^sc:/.test(key)) {
        const on = (config.shortcutOn && typeof config.shortcutOn === 'object') ? config.shortcutOn : {};
        return on[key.slice(3)] === false;
    }
    return false;
}

// 一个 key 的最终展示内容：默认值 → 站点缓存 → 用户覆盖
function editorResolve(key) {
    let base = null;
    if (/^sc:/.test(key)) {
        const sc = CREATION_SHORTCUTS.find(x => 'sc:' + x.key === key);
        if (!sc) return null;
        base = { key: key, kind: 'shortcut', title: sc.title, desc: sc.desc, icon: sc.icon, url: sc.url };
    } else if (/^custom:/.test(key)) {
        const id = key.slice(7);
        const link = (config.customLinks || []).find(l => String(l.id) === id);
        if (!link) return null;
        const url = String(link.url || '');
        base = {
            key: key, kind: 'custom',
            title: String(link.title || '').slice(0, 24),
            desc: (link.desc !== undefined) ? String(link.desc || '')
                : url.replace(/^https?:\/\//i, '').replace(/\/$/, '').slice(0, 48),
            icon: String(link.icon || ''),
            url: url
        };
    } else if (/^site:/.test(key)) {
        const m = (editorPrefs().meta || {})[key] || {};
        base = {
            key: key, kind: 'site',
            title: m.title || '', desc: editorDefaultDesc(key),
            icon: m.icon || '', url: m.url || ''
        };
    } else {
        return null;
    }
    const p = editorPrefOf(key);
    if (p.title) base.title = p.title;
    if (Object.prototype.hasOwnProperty.call(p, 'desc')) base.desc = p.desc;
    if (p.icon) base.icon = p.icon;
    base.hidden = editorHidden(key);
    return base;
}

// 传入当前页面上实际出现的 key，按用户排序输出；没排过的排在末尾（保持站点原顺序）
function orderedEditorKeys(keys) {
    const order = editorPrefs().order || [];
    const set = {};
    keys.forEach(k => { if (k) set[k] = true; });
    const out = [];
    order.forEach(k => { if (set[k] && out.indexOf(k) < 0) out.push(k); });
    keys.forEach(k => { if (k && out.indexOf(k) < 0) out.push(k); });
    return out;
}

function editorIndexOf(key, keys) {
    const idx = orderedEditorKeys(keys).indexOf(key);
    return idx < 0 ? 999 : idx;
}

// 取卡片的标题文字：先剔掉我们塞进去的简介小字，否则会被拼成「MOSS更自由、更强劲的编辑器」
function editorTitleText(item) {
    const cell = item.querySelector('span.min-w-0.flex-1') || item.querySelector('span.flex-1');
    if (!cell) return (item.textContent || '').trim();
    const copy = cell.cloneNode(true);
    copy.querySelectorAll('[' + EDITOR_DESC_ATTR + ']').forEach(n => n.remove());
    return (copy.textContent || '').trim();
}

// 站点卡在页面里只改样式/文字，所有原值都记在 dataset 上，便于一键还原。
function applySiteEditorCard(item, key, idx) {
    const p = editorPrefOf(key);
    const descWanted = Object.prototype.hasOwnProperty.call(p, 'desc')
        ? p.desc : editorDefaultDesc(key);

    item.setAttribute(SITE_EDITOR_ATTR, key);
    item.style.order = String(idx);

    if (p.hidden) {
        if (!item.hasAttribute(EDITOR_ORIG_STYLE)) {
            item.setAttribute(EDITOR_ORIG_STYLE, item.getAttribute('style') || '');
        }
        item.style.display = 'none';
    } else if (item.hasAttribute(EDITOR_ORIG_STYLE)) {
        const orig = item.getAttribute(EDITOR_ORIG_STYLE) || '';
        item.setAttribute('style', orig || '');
        if (!orig) item.removeAttribute('style');
        item.removeAttribute(EDITOR_ORIG_STYLE);
        item.style.order = String(idx);
    }

    const cell = item.querySelector('span.min-w-0.flex-1') || item.querySelector('span.flex-1');
    if (!cell) return;

    // 标题：只改原有那个文本节点，不重建结构
    const textNode = Array.prototype.slice.call(cell.childNodes)
        .find(n => n.nodeType === 3 && (n.nodeValue || '').trim());
    if (textNode) {
        if (p.title) {
            if (!cell.hasAttribute(EDITOR_ORIG_TITLE)) {
                cell.setAttribute(EDITOR_ORIG_TITLE, textNode.nodeValue);
            }
            textNode.nodeValue = p.title;
        } else if (cell.hasAttribute(EDITOR_ORIG_TITLE)) {
            textNode.nodeValue = cell.getAttribute(EDITOR_ORIG_TITLE) || textNode.nodeValue;
            cell.removeAttribute(EDITOR_ORIG_TITLE);
        }
    }

    // 简介：标题格改成上下两行，再塞一行小字
    if (descWanted) {
        if (!cell.hasAttribute(EDITOR_CELL_ATTR)) {
            cell.setAttribute(EDITOR_CELL_ATTR, cell.getAttribute('style') || '');
            cell.style.display = 'flex';
            cell.style.flexDirection = 'column';
            cell.style.alignItems = 'flex-start';
            cell.style.justifyContent = 'center';
            cell.style.lineHeight = '1.2';
        }
        let small = cell.querySelector('[' + EDITOR_DESC_ATTR + ']');
        if (!small) {
            small = document.createElement('span');
            small.setAttribute(EDITOR_DESC_ATTR, '');
            small.style.cssText = 'display:block;margin-top:2px;font-size:11px;line-height:1.1rem;' +
                'color:var(--ui-text-muted,currentColor);opacity:.7;max-width:100%;' +
                'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
            cell.appendChild(small);
        }
        if (small.textContent !== descWanted) small.textContent = descWanted;
    } else {
        const small = cell.querySelector('[' + EDITOR_DESC_ATTR + ']');
        if (small) small.remove();
        if (cell.hasAttribute(EDITOR_CELL_ATTR)) {
            const orig = cell.getAttribute(EDITOR_CELL_ATTR) || '';
            cell.setAttribute('style', orig || '');
            if (!orig) cell.removeAttribute('style');
            cell.removeAttribute(EDITOR_CELL_ATTR);
        }
    }

    // 图标
    const img = item.querySelector('img');
    if (img) {
        const want = p.icon ? iconSrc(p.icon) : '';
        if (want) {
            if (!img.hasAttribute(EDITOR_ORIG_SRC)) {
                img.setAttribute(EDITOR_ORIG_SRC, img.getAttribute('src') || '');
                img.setAttribute(EDITOR_ORIG_SRCSET, img.getAttribute('srcset') || '');
            }
            img.removeAttribute('srcset');
            img.removeAttribute('sizes');
            if (img.getAttribute('src') !== want) img.src = want;
            img.style.objectFit = 'contain';
        } else if (img.hasAttribute(EDITOR_ORIG_SRC)) {
            const src = img.getAttribute(EDITOR_ORIG_SRC) || '';
            const srcset = img.getAttribute(EDITOR_ORIG_SRCSET) || '';
            if (src) img.setAttribute('src', src);
            if (srcset) img.setAttribute('srcset', srcset);
            img.removeAttribute(EDITOR_ORIG_SRC);
            img.removeAttribute(EDITOR_ORIG_SRCSET);
            img.style.objectFit = '';
        }
    }
}

function restoreEditorCards() {
    document.querySelectorAll('[' + SITE_EDITOR_ATTR + ']').forEach((item) => {
        if (item.hasAttribute(EDITOR_ORIG_STYLE)) {
            const orig = item.getAttribute(EDITOR_ORIG_STYLE) || '';
            item.setAttribute('style', orig || '');
            if (!orig) item.removeAttribute('style');
            item.removeAttribute(EDITOR_ORIG_STYLE);
        }
        if (item.style) item.style.removeProperty('order');
        item.removeAttribute(SITE_EDITOR_ATTR);

        const cell = item.querySelector('span.min-w-0.flex-1') || item.querySelector('span.flex-1');
        if (cell) {
            const small = cell.querySelector('[' + EDITOR_DESC_ATTR + ']');
            if (small) small.remove();
            if (cell.hasAttribute(EDITOR_ORIG_TITLE)) {
                const textNode = Array.prototype.slice.call(cell.childNodes)
                    .find(n => n.nodeType === 3 && (n.nodeValue || '').trim());
                if (textNode) textNode.nodeValue = cell.getAttribute(EDITOR_ORIG_TITLE) || textNode.nodeValue;
                cell.removeAttribute(EDITOR_ORIG_TITLE);
            }
            if (cell.hasAttribute(EDITOR_CELL_ATTR)) {
                const orig = cell.getAttribute(EDITOR_CELL_ATTR) || '';
                cell.setAttribute('style', orig || '');
                if (!orig) cell.removeAttribute('style');
                cell.removeAttribute(EDITOR_CELL_ATTR);
            }
        }

        const img = item.querySelector('img');
        if (img && img.hasAttribute(EDITOR_ORIG_SRC)) {
            const src = img.getAttribute(EDITOR_ORIG_SRC) || '';
            const srcset = img.getAttribute(EDITOR_ORIG_SRCSET) || '';
            if (src) img.setAttribute('src', src);
            if (srcset) img.setAttribute('srcset', srcset);
            img.removeAttribute(EDITOR_ORIG_SRC);
            img.removeAttribute(EDITOR_ORIG_SRCSET);
            img.style.objectFit = '';
        }
    });
    // 我们自己克隆的入口也把 order 撤掉
    document.querySelectorAll('a[data-pickcat-sc]').forEach((el) => {
        if (el.style) el.style.removeProperty('order');
    });
}

// 把页面上真实出现的站点入口记进 meta：面板在创作栏没渲染的页面上打开也能列出来
function saveEditorMeta(found) {
    const eds = editorPrefs();
    let changed = false;
    Object.keys(found).forEach((key) => {
        const pref = editorPrefOf(key);
        const next = found[key];
        const prev = eds.meta[key] || {};
        // 用户改过名字/图标时，meta 里保留站点原值，这样「恢复默认」才回得去
        const title = pref.title ? (prev.title || next.title) : next.title;
        const icon = pref.icon ? (prev.icon || next.icon) : next.icon;
        if (prev.title === title && prev.url === next.url && prev.icon === icon) return;
        eds.meta[key] = { title: title, url: next.url, icon: icon };
        changed = true;
    });
    if (changed) {
        try { chrome.storage.local.set({ pickcatEditors: sanitizeEditors(eds) }); } catch (e) { }
    }
}

// 容器分组：同一个父节点里的入口算一组，组内各自排序（右侧栏和顶栏弹层是两组，互不影响）
function collectEditorContainers() {
    const groups = [];
    document.querySelectorAll('a[href]').forEach((a) => {
        if (a.closest('#pickcat-settings-host')) return;
        if (a.closest('[data-pickcat-suite]')) return;
        if (a.hasAttribute(CLONE_FLAG)) return;
        if (!isCreationLink(a)) return;
        const parent = a.parentNode;
        if (!parent || !parent.isConnected) return;
        let g = groups.find(x => x.parent === parent);
        if (!g) { g = { parent: parent, items: [] }; groups.push(g); }
        g.items.push(a);
    });
    return groups;
}

// 真正的入口总入口：隐藏、改名、改简介、换图标、排序，全部在这里落地
function applyEditorEntries() {
    if (!config.kitten4) { restoreEditorCards(); return; }
    const groups = collectEditorContainers();
    if (!groups.length) return;

    const foundMeta = {};
    groups.forEach((g) => {
        g.items.forEach((item) => {
            const key = editorKeyOf(item);
            if (!key || !/^site:/.test(key)) return;
            const img = item.querySelector('img');
            foundMeta[key] = {
                title: (item.getAttribute(EDITOR_ORIG_TITLE) || editorTitleText(item)).slice(0, 24),
                url: (item.getAttribute('href') || '').slice(0, 300),
                icon: ((img && img.getAttribute(EDITOR_ORIG_SRC)) || (img && img.getAttribute('src')) || '').slice(0, 500)
            };
        });
    });
    saveEditorMeta(foundMeta);

    groups.forEach((g) => {
        const keys = g.items.map(editorKeyOf).filter(Boolean);
        const ordered = orderedEditorKeys(keys);
        const parentStyle = getComputedStyle(g.parent);
        const canOrder = /flex|grid/.test(parentStyle.display);

        g.items.forEach((item) => {
            const key = editorKeyOf(item);
            if (!key) return;
            const idx = editorIndexOf(key, keys);
            if (/^site:/.test(key)) applySiteEditorCard(item, key, idx);
            else item.style.order = String(idx);
        });

        // 容器不是 flex/grid 时 order 不生效，退化成真的搬节点
        if (!canOrder) {
            const sorted = ordered
                .map(k => g.items.find(x => editorKeyOf(x) === k))
                .filter(Boolean);
            for (let i = 1; i < sorted.length; i++) {
                if (!sorted[i - 1].parentNode) continue;
                g.parent.insertBefore(sorted[i], sorted[i - 1].nextSibling);
            }
        }
    });

    // 网格模式补出来的卡不在上面这些容器里，单独按全局顺序补一次 order
    const allKeys = groups.reduce((acc, g) => acc.concat(g.items.map(editorKeyOf)), []);
    const globalOrder = orderedEditorKeys(allKeys);
    document.querySelectorAll('a[data-pickcat-sc]').forEach((el) => {
        const key = editorKeyOf(el);
        if (!key) return;
        let idx = globalOrder.indexOf(key);
        if (idx < 0) idx = 900;
        el.style.order = String(idx);
    });
}

// 页面上真实出现的入口顺序。面板列表以它为基准，才不会出现
// 「面板里排第三、页面上却在最后」这种两套顺序打架的情况。
function liveEditorKeyOrder() {
    const out = [];
    collectEditorContainers().forEach((g) => {
        g.items.forEach((item) => {
            const key = editorKeyOf(item);
            if (key && out.indexOf(key) < 0) out.push(key);
        });
    });
    return out;
}

function setEditorPatch(key, patch) {
    const eds = sanitizeEditors(editorPrefs());
    const cur = Object.assign({}, eds.prefs[key] || {});
    Object.assign(cur, patch);
    ['hidden', 'title', 'desc', 'icon'].forEach((f) => {
        if (patch[f] === '' && f !== 'desc') delete cur[f];
    });
    if (!Object.keys(cur).length) delete eds.prefs[key];
    else eds.prefs[key] = cur;
    if (eds.order.indexOf(key) < 0) eds.order.push(key);
    config.editors = eds;
    chrome.storage.local.set({ pickcatEditors: eds }, () => loadAllConfigs());
}

function resetEditor(key) {
    const eds = sanitizeEditors(editorPrefs());
    delete eds.prefs[key];
    config.editors = eds;
    chrome.storage.local.set({ pickcatEditors: eds }, () => loadAllConfigs());
}

// 排序落盘：把给定顺序插到 order 最前面，没提到的保持原顺序跟在后面
function commitEditorOrder(keys) {
    const eds = sanitizeEditors(editorPrefs());
    const seen = {};
    const next = [];
    keys.forEach((k) => {
        if (!k || seen[k]) return;
        seen[k] = true;
        next.push(k);
    });
    (eds.order || []).forEach((k) => { if (!seen[k]) { seen[k] = true; next.push(k); } });
    eds.order = next;
    config.editors = eds;
    chrome.storage.local.set({ pickcatEditors: eds }, () => loadAllConfigs());
}

// 用户自己加的入口存在 pickcatCustomLinks 里，字段：{ id, title, url, icon, desc? }
// 这里只负责把「用户自定义」和「扩展自带」拼成同一份可注入清单。

// 当前真正该出现在创作栏里的入口 = 扩展自带里没被单独关掉的 + 用户自定义的（都已套用改名/简介/图标）
function visibleShortcuts() {
    const entries = CREATION_SHORTCUTS.map(sc => editorResolve('sc:' + sc.key))
        .concat((Array.isArray(config.customLinks) ? config.customLinks : [])
            .filter(l => l && l.title && /^https?:\/\//i.test(String(l.url || '')))
            .map(l => editorResolve('custom:' + l.id)))
        .filter(Boolean);
    return entries.filter(e => !e.hidden).map(e => ({
        key: e.key,
        id: 'pickcat-custom-' + (e.kind === 'custom' ? e.key.slice(7) : e.key.slice(3)),
        title: e.title || e.key,
        url: e.url,
        icon: e.icon || 'icons/icon32.png',
        desc: e.desc,
        custom: e.kind === 'custom'
    }));
}

// 所有可能的 id（内置 + 自定义，不论是否隐藏），清历史遗留时用
function allShortcutIds() {
    const ids = CREATION_SHORTCUTS.map(sc => 'pickcat-custom-' + sc.key);
    (Array.isArray(config.customLinks) ? config.customLinks : []).forEach(l => {
        if (l && l.id) ids.push('pickcat-custom-' + l.id);
    });
    return ids;
}

function injectCreationShortcuts() {
    const list = visibleShortcuts();
    // 开关关着（或者一个入口都没开）：把已经插进去的克隆全撤掉（不等刷新）
    if (!config.kitten4 || !list.length) { removeCreationShortcuts(); return; }

    // 单独关掉某个编辑器后，它之前插进去的那几张卡要马上消失
    document.querySelectorAll('a[data-pickcat-sc]').forEach(el => {
        const id = el.getAttribute('data-pickcat-sc');
        if (!list.some(sc => sc.id === id)) el.remove();
    });

    // 清历史遗留：老版本在搜索结果页误把帖子链接当模板，克隆出来的入口长得跟帖子一样。
    // 新克隆都带 data-pickcat-sc 标记，没标记却占着我们的 id 一律删掉。
    const ownIds = allShortcutIds();
    ownIds.forEach(id => {
        document.querySelectorAll('[id="' + id + '"]').forEach(el => {
            if (!el.hasAttribute('data-pickcat-sc')) el.remove();
        });
    });

    // 找站点原生的 KittenN 卡片当模板。
    // 关键：必须是「创作栏里的编辑器入口」，不能是正文里提到 KittenN 的帖子
    // （搜索结果页上那种 a 的 textContent 里也有 KittenN，拿它当模板会把整页带歪）。
    const isEditorEntry = (link) => {
        if (link.hasAttribute('data-pickcat-sc')) return false;
        if (link.closest('[data-pickcat-suite]')) return false;
        if (ownIds.indexOf(link.id) >= 0) return false;
        const href = link.getAttribute('href') || '';
        if (!href) return false;
        if (href.indexOf('/forum') >= 0 || href.indexOf('/post') >= 0 ||
            href.indexOf('/search') >= 0 || href.indexOf('/profile') >= 0) return false;
        if (!(/codemao\.cn/i.test(href) || /dao3\.fun/i.test(href))) return false;
        // 原生入口没有 aria-label（只有主标题 "KittenN"），帖子链接的主标题则是一整句。
        const label = shortLabelOf(link);
        if (!label || label.length > 24) return false;
        return link.textContent.includes('KittenN');
    };

    // 站点的「创作」入口可能同时出现在多个容器里：
    //   · 右侧「创作」栏（页面常驻）
    //   · 顶栏「创作」按钮点开后的弹出菜单（点一次才渲染一次）
    // 每个容器都要各自插一份，否则会出现「首页没注入、个人主页却有」的诡异现象。
    const groups = [];
    document.querySelectorAll('a').forEach(link => {
        if (!isEditorEntry(link)) return;
        const parent = link.parentNode;
        if (!parent || !parent.isConnected) return;
        // 同一个容器只取第一个 KittenN 当模板
        if (groups.some(g => g.parent === parent)) return;
        groups.push({ parent: parent, template: link });
    });
    if (!groups.length) return;

    // 把一个克隆节点改成某个入口的样子：新插的和已经存在的都走这里，
    // 这样用户改名/改简介/换图标之后，创作栏里的卡片不用等重渲染就能跟上。
    const decorate = (node, sc) => {
        node.setAttribute('data-pickcat-sc', sc.id);
        node.setAttribute('aria-label', sc.title);
        if (node.getAttribute('href') !== sc.url) node.setAttribute('href', sc.url);
        node.target = '_blank';

        const img = node.querySelector('img');
        if (img) {
            // 站点的图标是 <img srcset="/_ipx/s_28x28/… 1x, … 2x">。
            // 只改 src 的话浏览器仍会按 srcset 取图 —— 结果要么显示 KittenN 的图标，
            // 要么因为候选地址异常而整个空白（就是一个空的深色方块），所以先摘掉 srcset / sizes。
            img.removeAttribute('srcset');
            img.removeAttribute('sizes');
            img.removeAttribute('loading');
            const want = iconSrc(sc.icon);
            if (img.getAttribute('src') !== want) img.src = want;
            img.style.objectFit = 'contain';
            const shell = img.parentElement;
            if (shell && shell.hasAttribute('data-image-state')) shell.setAttribute('data-image-state', 'loaded');
        }

        const cell = node.querySelector('span.min-w-0.flex-1') || node.querySelector('span.flex-1');
        if (cell) {
            const textNode = Array.prototype.slice.call(cell.childNodes)
                .find(n => n.nodeType === 3 && (n.nodeValue || '').trim());
            if (textNode) {
                if (textNode.nodeValue !== sc.title) textNode.nodeValue = sc.title;
            } else {
                const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
                let t;
                while ((t = walker.nextNode())) {
                    if (t.nodeValue.includes('KittenN')) {
                        t.nodeValue = t.nodeValue.replace('KittenN', sc.title);
                        break;
                    }
                }
            }
            // 副标题那行小字换成自己的简介（原生文案是 KittenN 的「三端合一…」）
            const oldSub = Array.prototype.slice.call(cell.children)
                .find(el => !el.hasAttribute('data-pickcat-sc-desc') &&
                    el.children.length === 0 && el.textContent.trim().startsWith('三端合一'));
            if (oldSub) oldSub.remove();
            let small = cell.querySelector('[data-pickcat-sc-desc]');
            if (sc.desc) {
                if (!small) {
                    small = document.createElement('span');
                    small.setAttribute('data-pickcat-sc-desc', '');
                    small.style.cssText = 'display:block;margin-top:2px;font-size:11px;line-height:1.1rem;' +
                        'color:var(--ui-text-muted,currentColor);opacity:.7;max-width:100%;' +
                        'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                    cell.appendChild(small);
                }
                if (small.textContent !== sc.desc) small.textContent = sc.desc;
            } else if (small) {
                small.remove();
            }
            if (sc.desc || small) {
                if (cell.style.display !== 'flex') {
                    cell.style.display = 'flex';
                    cell.style.flexDirection = 'column';
                    cell.style.alignItems = 'flex-start';
                    cell.style.justifyContent = 'center';
                    cell.style.lineHeight = '1.2';
                }
            }
        }
    };

    groups.forEach((group, gi) => {
        const parent = group.parent;
        const template = group.template;
        let anchor = template;

        list.forEach((sc) => {
            const id = gi === 0 ? sc.id : sc.id + '-g' + gi;
            // 这个容器里已经有我们的入口了：跳到它后面继续（保证顺序稳定、不重复插）
            const existing = parent.querySelector('a[data-pickcat-sc="' + sc.id + '"]');
            if (existing) {
                existing.id = id;
                decorate(existing, sc);
                anchor = existing;
                return;
            }

            const node = template.cloneNode(true);
            node.id = id;
            decorate(node, sc);
            if (!anchor.isConnected || anchor.parentNode !== parent) anchor = template;
            if (!parent.isConnected) return;
            parent.insertBefore(node, anchor.nextSibling);
            anchor = node;
        });
    });
}

function removeCreationShortcuts() {
    document.querySelectorAll('a[data-pickcat-sc]').forEach(el => el.remove());
    // 自定义入口 / 内置入口的 id 都在 pickcat-custom- 命名空间下，连历史遗留一起扫掉
    document.querySelectorAll('[id^="pickcat-custom-"]').forEach(el => el.remove());
}

// 兼容旧调用名（别的地方还在用）
function injectKitten4() { injectCreationShortcuts(); }
function injectKitten3() { /* 已并入 injectCreationShortcuts */ }
function removeKitten4() { removeCreationShortcuts(); }
function removeKitten3() { /* 已并入 removeCreationShortcuts */ }

function processLinks() {
    const currentHost = window.location.hostname;
    document.querySelectorAll('a').forEach(link => {
        const href = link.getAttribute('href');
        if (!href || href.includes('/forum/category/')) return;
        if (!href.startsWith('#') && !href.includes(currentHost) && !href.startsWith('javascript:') && !href.startsWith('/')) {
            link.setAttribute('target', '_blank');
            if (!link.dataset.externalHooked) {
                link.dataset.externalHooked = 'true';
                link.addEventListener('click', function(e) {
                    if (e.button === 0) { e.preventDefault(); e.stopPropagation(); window.open(href, '_blank'); }
                });
            }
        }
    });
}

// ==========================================
// 模块 3：首页倒反天罡
// ==========================================
// ---- 倒反天罡：原节点保留在 DOM 里只是隐藏，另插一个克隆节点做新布局 ----
// 这样做的好处：开关从「开」拨回「关」时，删掉克隆节点 + 去掉隐藏标记就完事，
// 不用刷新页面，也不会破坏 React 管理的原节点。

const CLONE_FLAG = 'data-pickcat-clone';
const HIDDEN_FLAG = 'data-pickcat-hidden';

function revertByKind(kind, containerClass) {
    document.querySelectorAll(`[${CLONE_FLAG}="${kind}"]`).forEach(node => node.remove());
    document.querySelectorAll(`[${HIDDEN_FLAG}="${kind}"]`).forEach(node => node.removeAttribute(HIDDEN_FLAG));
    if (containerClass) {
        document.querySelectorAll('.' + containerClass).forEach(box => box.classList.remove(containerClass));
    }
}

function revertCreationCards() {
    revertByKind('creation', 'pickcat-grid-layout');
    document.querySelectorAll('[' + GRID_SIG_ATTR + ']').forEach(el => el.removeAttribute(GRID_SIG_ATTR));
}

// 网格内容签名：有哪些卡、什么顺序、什么名字/简介，任何一个变了就要重建
const GRID_SIG_ATTR = 'data-pickcat-grid-sig';
function creationGridSignature(container) {
    const keys = Array.from(container.querySelectorAll('a')).filter(isCreationLink)
        .map(el => editorKeyOf(el)).filter(Boolean);
    return JSON.stringify([
        keys,
        editorPrefs().order,
        editorPrefs().prefs,
        (Array.isArray(config.customLinks) ? config.customLinks : [])
            .map(l => [l.id, l.title, l.desc === undefined ? '' : l.desc, l.icon]),
        config.kitten4 === true
    ]);
}

function revertCategoryList() {
    revertByKind('category', 'pickcat-category-listified');
}

// 一个元素「短名字」：优先第一段 span 的文字（创作入口的主标题就是它），
// 其次 aria-label，最后才是整段 textContent。
function shortLabelOf(el) {
    const span = el.querySelector('span');
    const fromSpan = span ? span.textContent.trim() : '';
    const fromAria = (el.getAttribute('aria-label') || '').trim();
    const fromAll = (el.textContent || '').trim();
    return fromSpan || fromAria || fromAll;
}

function isCreationLink(a) {
    // 「创作」区里那一列入口都是外链编辑器（codemao / dao3）
    // 或者我们注入的那几个 pickcat-custom-* 克隆。
    if (a.hasAttribute(CLONE_FLAG)) return false;
    if (a.id && a.id.indexOf('pickcat-custom-') === 0) return true;
    // 站点的创作入口只有一两个词的文字（KittenN / BOX 3 / CoCo编辑器…），
    // 而帖子标题动辄几十个字 —— 用长度就能把它们分开。
    // （注意：原生入口没有 aria-label，所以这里要看可见的主标题文字。）
    const label = shortLabelOf(a);
    if (!label || label.length > 24) return false;
    const href = a.getAttribute('href') || '';
    // 站内的帖子 / 搜索结果 / 作品详情一律不算 —— 这条排除掉的是
    // 「搜索结果里只要标题带 KittenN 就被当成编辑器入口」那种误伤。
    if (!href) return false;
    if (href.indexOf('/forum') >= 0 || href.indexOf('/post') >= 0 || href.indexOf('/search') >= 0) return false;
    if (href.indexOf('/profile') >= 0) return false;
    if (href.indexOf('/docs') >= 0) return false;
    // 页脚那些「用户服务协议 / 个人信息保护政策」也是 codemao / dao3 的外链、
    // 文字也不长，只靠长度分不掉：真入口一定是「图标 + 标题格」两件套。
    if (!a.querySelector('img, svg')) return false;
    if (!a.querySelector('span.min-w-0.flex-1') && !a.querySelector('span.flex-1')) return false;
    if (/codemao\.cn/i.test(href) || /dao3\.fun/i.test(href)) return true;
    return false;
}

function transformCreationCards() {
    if (!config.creationGrid) { revertCreationCards(); return; }

    // 先找「纯文字」的 创作 标题，再验它的下一个兄弟节点里有没有真正的编辑器入口。
    // 以前只取第一个 textContent === '创作' 的元素，搜索结果页上的某个外层容器
    // 也会满足这个条件，于是把整页结果当成创作列表重排了。
    const candidates = Array.from(document.querySelectorAll('h2, h3, div'))
        .filter((el) => el.textContent.trim() === '创作')
        .filter((el) => el.tagName !== 'DIV' || el.children.length === 0);

    let heading = null;
    let listContainer = null;
    for (let i = 0; i < candidates.length; i++) {
        const box = candidates[i].nextElementSibling;
        if (!box || box.tagName !== 'DIV') continue;
        const links = Array.from(box.querySelectorAll('a')).filter(isCreationLink);
        if (links.length === 0) continue;
        heading = candidates[i];
        listContainer = box;
        break;
    }
    if (!heading || !listContainer) { revertCreationCards(); return; }

    // 网格建好之后再改设置（显示开关 / 排序 / 名称简介），以前这里直接 return，
    // 于是网格永远停在旧样子；改成签名比对：内容或顺序真的变了才重建。
    const signature = creationGridSignature(listContainer);
    if (listContainer.classList.contains('pickcat-grid-layout') &&
        listContainer.getAttribute(GRID_SIG_ATTR) === signature) return;
    revertCreationCards();

    const items = Array.from(listContainer.querySelectorAll('a')).filter(isCreationLink);
    if (items.length === 0) return;

    listContainer.classList.add('pickcat-grid-layout');
    listContainer.setAttribute(GRID_SIG_ATTR, signature);
    const itemKeys = items.map(editorKeyOf);
    // 兜底顺序：某个入口这一轮取不到 key（href 被站点改写等）时，
    // order 会落到 999 被甩到网格最后 —— 用页面上的全量顺序补齐。
    const baseKeys = itemKeys.concat(liveEditorKeyOrder().filter(k => itemKeys.indexOf(k) < 0));

    const seenKeys = {};
    items.forEach(item => {
        const key = editorKeyOf(item);
        const ed = key ? editorResolve(key) : null;
        if (ed && ed.hidden) return;
        if (key) seenKeys[key] = true;
        const href = (ed && ed.url) || item.getAttribute('href');
        const titleText = (ed && ed.title) || editorTitleText(item);
        // 简介只认统一模型：站点自带、扩展自带、用户自定义，都从同一处覆盖
        const descText = ed ? ed.desc : '';
        const imgSrc = (ed && ed.icon) ? iconSrc(ed.icon) : (item.querySelector('img')?.getAttribute('src'));

        const clone = document.createElement('a');
        clone.setAttribute(CLONE_FLAG, 'creation');
        clone.className = "overflow-visible flex aspect-square w-full min-w-0 flex-col rounded-lg p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 bg-(--ui-card-translucent) text-default hover:bg-(--ui-card-interactive)";
        if (href) clone.setAttribute('href', href);
        if (href && href.startsWith('http') && !href.includes(location.hostname)) {
            clone.setAttribute('target', '_blank');
        }
        if (titleText) clone.setAttribute('aria-label', titleText);

        let innerHtml = `
            <div data-slot="body" class="p-4 sm:p-6 min-w-0 contents">
                <span class="text-[15px] leading-[1.4] font-bold desktop:text-base">${escapeHtmlText(titleText)}</span>
                <span class="mt-1 text-[11px] leading-4 text-muted">${escapeHtmlText(descText)}</span>
        `;

        if (imgSrc) {
            const finalImgSrc = escapeHtmlText(imgSrc);

            innerHtml += `
                <span class="inline-flex shrink-0 items-center justify-center rounded-md bg-info/10 text-info mt-auto size-9 self-end">
                    <img src="${finalImgSrc}" alt="" class="size-6 object-contain">
                </span>
            `;
        } else {
            innerHtml += `
                <span class="inline-flex shrink-0 items-center justify-center rounded-md bg-info/10 text-info mt-auto size-9 self-end">
                    <svg xmlns="http://www.w3.org/2000/svg" class="iconify iconify--mingcute" width="1em" height="1em" viewBox="0 0 24 24" style="font-size: 24px;"><path fill="none" stroke="currentColor" stroke-width="2" d="M21.526 6.5c.461.798-.064 2.054-1.74 3.656a8 8 0 0 1-13.274 7.665c-2.227.65-3.577.478-4.038-.32m0 0c.828 1.434 4.53.847 11.026-2.903s8.855-6.663 8.026-8.098c-.415-.72-1.744-.82-3.69-.325a.53.53 0 0 1-.484-.121a8 8 0 0 0-13.179 7.61a.53.53 0 0 1-.137.48C2.634 15.58 2.058 16.78 2.474 17.5Z"></path></svg>
                </span>
            `;
        }
        innerHtml += `</div>`;
        clone.innerHTML = innerHtml;

        const parent = item.parentNode;
        if (!parent) return;
        // 排序：卡片是 grid 子项，直接给 order（不搬节点，站点结构一根手指不碰）
        clone.style.order = String(editorIndexOf(key, baseKeys));
        parent.insertBefore(clone, item.nextSibling);
        item.setAttribute(HIDDEN_FLAG, 'creation');
    });

    // 兜底：某个快捷入口没被收成卡（例如克隆节点晚于本次渲染才出现），
    // 就在网格里补一张同款卡，保证开了的几个入口（含自定义）一个都不缺。
    if (config.kitten4) {
        visibleShortcuts().forEach((item) => {
            if (seenKeys[item.key]) return;
            if (listContainer.querySelector('#' + item.id)) return;
            const card = document.createElement('a');
            card.setAttribute(CLONE_FLAG, 'creation');
            card.setAttribute('data-pickcat-shortcut', item.title);
            card.setAttribute('data-pickcat-sc', item.id);
            card.className = "overflow-visible flex aspect-square w-full min-w-0 flex-col rounded-lg p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 bg-(--ui-card-translucent) text-default hover:bg-(--ui-card-interactive)";
            card.setAttribute('href', item.url);
            card.setAttribute('target', '_blank');
            card.setAttribute('aria-label', item.title);
            card.style.order = String(editorIndexOf(item.key, baseKeys));
            card.innerHTML = `
            <div data-slot="body" class="p-4 sm:p-6 min-w-0 contents">
                <span class="text-[15px] leading-[1.4] font-bold desktop:text-base">${escapeHtmlText(item.title)}</span>
                <span class="mt-1 text-[11px] leading-4 text-muted">${escapeHtmlText(item.desc)}</span>
                <span class="inline-flex shrink-0 items-center justify-center rounded-md bg-info/10 text-info mt-auto size-9 self-end">
                    <img src="${escapeHtmlText(iconSrc(item.icon))}" alt="" class="size-6 object-contain">
                </span>
            </div>`;

            listContainer.appendChild(card);
        });
    }
}

function transformCategoriesToList() {
    if (!config.categoryList) { revertCategoryList(); return; }

    const firstCard = document.querySelector(`a[aria-label="创作与作品"]:not([${CLONE_FLAG}])`);
    if (!firstCard) return;

    const listContainer = firstCard.parentElement;
    if (!listContainer) return;
    if (listContainer.classList.contains('pickcat-category-listified')) return;

    const items = Array.from(listContainer.querySelectorAll('a')).filter(a => !a.hasAttribute(CLONE_FLAG));
    if (items.length === 0) return;

    listContainer.classList.add('pickcat-category-listified');

    items.forEach(item => {
        const titleText = item.querySelector('span.font-bold')?.textContent.trim() || item.getAttribute('aria-label') || '';
        const descText = item.querySelector('span.text-muted')?.textContent.trim() || '';
        const href = item.getAttribute('href');

        const iconSpan = item.querySelector('span.inline-flex');
        const iconSvg = iconSpan ? iconSpan.querySelector('svg') : null;
        const iconBgClass = iconSpan ? iconSpan.className : 'bg-info/10 text-info';

        const clone = document.createElement('a');
        clone.setAttribute(CLONE_FLAG, 'category');
        clone.className = "flex items-center gap-4 w-full rounded-lg p-3 bg-(--ui-card-translucent) text-default hover:bg-(--ui-card-interactive) transition-colors";
        if (href) clone.setAttribute('href', href);
        if (href && href.startsWith('http') && !href.includes(location.hostname)) {
            clone.setAttribute('target', '_blank');
        }
        if (titleText) clone.setAttribute('aria-label', titleText);

        let newHtml = '';
        if (iconSvg) {
            // 克隆一份再改，别动原节点
            const svgCopy = iconSvg.cloneNode(true);
            svgCopy.setAttribute('style', 'font-size: 26px;');
            newHtml += `<div class="flex items-center justify-center size-12 shrink-0 rounded-xl ${iconBgClass}">${svgCopy.outerHTML}</div>`;
        }

        newHtml += `<div class="flex flex-col text-left">
            <span class="text-[15px] font-bold">${titleText}</span>
            <span class="text-[12px] text-muted mt-0.5">${descText}</span>
        </div>`;

        newHtml += `<div class="ml-auto text-muted"><svg xmlns="http://www.w3.org/2000/svg" class="iconify iconify--mingcute" width="1em" height="1em" viewBox="0 0 24 24" style="font-size: 20px;"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.343 6.343L15 12l-5.657 5.657"></path></svg></div>`;

        clone.innerHTML = newHtml;

        const parent = item.parentNode;
        if (!parent) return;
        parent.insertBefore(clone, item.nextSibling);
        item.setAttribute(HIDDEN_FLAG, 'category');
    });
}

// ==========================================
// 模块 4：输入增强（加后缀）
// ==========================================
const SUFFIX_ENABLED_KEY = 'pickcat_enabled';
const SUFFIXES_KEY = 'pickcat_suffixes_v2';
const RANDOM_KEY = 'pickcat_random';
const MODE_KEY = 'pickcat_suffix_mode';
const TOAST_ENABLED_KEY = 'pickcat_toast_enabled';

let isSuffixEnabled = false; 
let isConfigLoaded = false;  
let isSuffixRandom = false;
let isToastEnabled = true; 
let suffixesList = [{ text: '喵', enabled: true }];
let currentMode = 'line'; 
let lastToastTime = 0; 

// ==========================================
// 站点同款提示框（右下角升起 / 卡片式 / 可带一个次级链接）
// 样式对齐站点自己的 toast：白卡、细阴影、左边一个线性图标。
// ==========================================
const PAGE_TOAST_ID = 'pickcat-ws-toast';
const PAGE_TOAST_STYLE_ID = 'pickcat-toast-style';

function ensurePageToastStyle() {
    if (document.getElementById(PAGE_TOAST_STYLE_ID)) return;
    const st = document.createElement('style');
    st.id = PAGE_TOAST_STYLE_ID;
    st.textContent = `
        #${PAGE_TOAST_ID} {
            position: fixed; right: 24px; bottom: 24px; z-index: 2147483004;
            display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
            pointer-events: none;
        }
        #${PAGE_TOAST_ID} .pc-toast-card {
            pointer-events: auto; display: flex; align-items: flex-start; gap: 10px;
            width: 344px; max-width: min(344px, calc(100vw - 48px)); padding: 16px 20px;
            border-radius: 14px; background: #ffffff; color: #1a1a1a;
            box-shadow: 0 8px 28px rgba(0, 0, 0, .13), 0 1px 2px rgba(0, 0, 0, .06);
            font: 15px/1.62 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
            transform: translateY(26px) scale(.985); opacity: 0;
            transition: transform .34s cubic-bezier(.22, .61, .36, 1), opacity .3s ease;
            will-change: transform, opacity;
        }
        #${PAGE_TOAST_ID}.pc-in .pc-toast-card { transform: none; opacity: 1; }
        #${PAGE_TOAST_ID}.pc-dark .pc-toast-card {
            background: #2b2b2b; color: #ebebeb;
            box-shadow: 0 8px 28px rgba(0, 0, 0, .55), 0 1px 2px rgba(0, 0, 0, .3);
        }
        #${PAGE_TOAST_ID} .pc-toast-icon { flex: 0 0 auto; width: 20px; height: 20px; margin-top: 1px; opacity: .85; }
        #${PAGE_TOAST_ID} .pc-toast-icon svg { width: 20px; height: 20px; display: block; }
        #${PAGE_TOAST_ID} .pc-toast-body { flex: 1 1 auto; min-width: 0; }
        #${PAGE_TOAST_ID} .pc-toast-text { font-weight: 500; word-break: break-word; }
        #${PAGE_TOAST_ID} .pc-toast-act {
            display: inline-block; margin-top: 8px; padding: 0; border: 0; background: none;
            font: 600 13px/1.4 inherit; font-family: inherit; color: inherit; opacity: .82;
            cursor: pointer; text-decoration: none;
        }
        #${PAGE_TOAST_ID} .pc-toast-act:hover { opacity: 1; text-decoration: underline; }
        @media (prefers-reduced-motion: reduce) {
            #${PAGE_TOAST_ID} .pc-toast-card { transition: opacity .2s ease; transform: none; }
        }
    `;
    (document.head || document.documentElement).appendChild(st);
}

const PC_TOAST_ICONS = {
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".6" fill="currentColor" stroke="none"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.2l2.4 2.4 4.6-4.9"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6L21 19H3z"/><path d="M12 9.4v4.4"/><circle cx="12" cy="16.6" r=".6" fill="currentColor" stroke="none"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a7.6 7.6 0 0 1-7.7 7.6 8.3 8.3 0 0 1-3.2-.6L4.6 20.5l1.5-4.2A7.4 7.4 0 0 1 5 12 7.6 7.6 0 0 1 12.6 4.4 7.6 7.6 0 0 1 20 12z"/></svg>'
};

// 统一的页面提示框。opts: { ms, tone: info|ok|warn|chat, action: { label, onClick } }
function pageToast(text, opts) {
    const o = opts || {};
    if (!document.body) return;
    ensurePageToastStyle();

    let host = document.getElementById(PAGE_TOAST_ID);
    if (!host) {
        host = document.createElement('div');
        host.id = PAGE_TOAST_ID;
        document.body.appendChild(host);
    }
    host.classList.toggle('pc-dark', (function () { try { return isDarkMode(); } catch (err) { return false; } })());

    // 提示框固定在右下角（站点同款位置）。设置面板也占右侧，所以层级必须比它高，
    // 让提示浮在面板之上，而不是被挤到左边去。
    host.style.right = '24px';

    const tone = PC_TOAST_ICONS[o.tone] ? o.tone : 'info';
    host.innerHTML = '<div class="pc-toast-card">' +
        '<span class="pc-toast-icon">' + PC_TOAST_ICONS[tone] + '</span>' +
        '<div class="pc-toast-body"><div class="pc-toast-text"></div>' +
        (o.action && o.action.label ? '<button class="pc-toast-act" type="button"></button>' : '') +
        '</div></div>';

    const cardEl = host.querySelector('.pc-toast-card');
    if (cardEl) { cardEl.style.width = '344px'; cardEl.style.maxWidth = 'min(344px, calc(100vw - 48px))'; }

    const textEl = host.querySelector('.pc-toast-text');
    if (textEl) textEl.textContent = String(text == null ? '' : text);
    const act = host.querySelector('.pc-toast-act');
    if (act && o.action && o.action.label) {
        act.textContent = String(o.action.label);
        act.addEventListener('click', () => {
            hidePageToast();
            try { o.action.onClick(); } catch (err) {}
        });
    }

    host.classList.remove('pc-in');
    void host.offsetHeight;
    host.classList.add('pc-in');
    clearTimeout(host.__hide);
    host.__hide = setTimeout(hidePageToast, o.ms || 3200);
}

function hidePageToast() {
    const host = document.getElementById(PAGE_TOAST_ID);
    if (!host) return;
    clearTimeout(host.__hide);
    host.classList.remove('pc-in');
    clearTimeout(host.__remove);
    host.__remove = setTimeout(() => { if (host && host.parentNode) host.remove(); }, 380);
}

function showToast(text) {
    const now = Date.now();
    if (now - lastToastTime < 10000) return;
    lastToastTime = now;
    pageToast(text, { ms: 2600, tone: 'ok' });
}

function initSuffixModule() {
    function loadConfig() {
        chrome.storage.local.get([SUFFIX_ENABLED_KEY, SUFFIXES_KEY, RANDOM_KEY, MODE_KEY, TOAST_ENABLED_KEY], (result) => {
            isSuffixEnabled = result[SUFFIX_ENABLED_KEY] === true;
            isSuffixRandom = result[RANDOM_KEY] === true;
            // 键不存在视为开：面板里那行「操作提示」就是它的开关，默认按文档承诺的「有提示」走
            isToastEnabled = result[TOAST_ENABLED_KEY] !== false;
            currentMode = result[MODE_KEY] || 'line';
            if (Array.isArray(result[SUFFIXES_KEY])) suffixesList = result[SUFFIXES_KEY];
            isConfigLoaded = true; 
        });
    }
    loadConfig();
    
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local') {
            if (changes[SUFFIX_ENABLED_KEY]) isSuffixEnabled = changes[SUFFIX_ENABLED_KEY].newValue === true;
            if (changes[TOAST_ENABLED_KEY]) isToastEnabled = changes[TOAST_ENABLED_KEY].newValue !== false;
            if (changes[SUFFIXES_KEY]) suffixesList = changes[SUFFIXES_KEY].newValue || [];
            if (changes[RANDOM_KEY]) isSuffixRandom = changes[RANDOM_KEY].newValue === true;
            if (changes[MODE_KEY]) currentMode = changes[MODE_KEY].newValue || 'line';
        }
    });

    function getActiveSuffixes() { return suffixesList.filter(s => s.enabled).map(s => s.text); }
    function getOneSuffix() {
        const active = getActiveSuffixes();
        if (active.length === 0) return '';
        return isSuffixRandom ? active[Math.floor(Math.random() * active.length)] : active[0];
    }
    function endsWithAnySuffix(text) { return getActiveSuffixes().some(s => text.endsWith(s)); }
    function setNativeValue(el, value) {
        const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    }
    function isSearchPage() { return location.pathname.startsWith('/search'); }
    function isSearchInput(el) {
        if (el.tagName !== 'INPUT') return false;
        if (el.type === 'search') return true;
        const placeholder = (el.getAttribute('placeholder') || '').toLowerCase();
        if (placeholder.includes('搜索') || placeholder.includes('search')) return true;
        let parent = el.parentElement;
        for (let i = 0; i < 3 && parent; i++) {
            if ((parent.id + ' ' + parent.className).toLowerCase().includes('search')) return true;
            parent = parent.parentElement;
        }
        return false;
    }
    function findEditable(node) {
        let n = node;
        while (n && n !== document.body) {
            if (n.nodeType === 1) {
                if (n.isContentEditable) return n;
                if (n.tagName === 'TEXTAREA') return n;
                if (n.tagName === 'INPUT' && /^(text|url|email)$/i.test(n.type)) {
                    if (isSearchInput(n)) return null;
                    return n;
                }
            }
            n = n.parentNode;
        }
        return null;
    }
    function processText(text) {
        if (!text) return text;
        const suffix = getOneSuffix();
        if (!suffix) return text;
        if (currentMode === 'sentence') {
            return text.replace(/([。！？；])/g, (match, p1, offset, string) => {
                const before = string.slice(0, offset);
                if (endsWithAnySuffix(before)) return match;
                return suffix + match;
            });
        } else {
            const lines = text.split('\n');
            return lines.map(line => {
                const trimmed = line.replace(/[\s\r]+$/, '');
                if (!trimmed || endsWithAnySuffix(trimmed)) return line;
                return trimmed + suffix + line.slice(trimmed.length);
            }).join('\n');
        }
    }
    // ---------------------------------------------------------------
    // 富文本编辑器里的「加喵」
    // PickScribe 的编辑区（.pcr-editor）也是 contenteditable，但它里面是 <p>/<ul>/<strong> 这些
    // 真 DOM。整段 innerText 重写会把加粗、颜色、列表、表格全压成纯文本，所以这里改成
    // 「找到每个叶子块，往它的最后一个文本节点尾巴上补后缀」，格式一点不动。
    // ---------------------------------------------------------------
    const RICH_EDITOR_SEL = '.pcr-root, .pcr-editor, .ProseMirror';
    const RICH_BLOCK_SEL = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, td, th, dd, figcaption';
    const RICH_SKIP_SEL = 'pre, code, script, style';

    // 这个 contenteditable 是不是富文本编辑器（需要保格式）
    function isRichEditor(el) {
        try { return !!(el && el.closest && el.closest(RICH_EDITOR_SEL)); } catch (e) { return false; }
    }

    // 叶子块 = 块级元素，且内部没有别的块级元素（<li><p>x</p></li> 只算 <p>）
    function richLeafBlocks(root) {
        const blocks = Array.from(root.querySelectorAll(RICH_BLOCK_SEL));
        const leaves = blocks.filter(b => !b.querySelector(RICH_BLOCK_SEL));
        return leaves.length ? leaves : [root];
    }

    // 块里「最后一个有内容的文本节点」，后缀就补在它尾巴上（跳过代码块）
    function richTailTextNode(block) {
        if (block.closest(RICH_SKIP_SEL)) return null;
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, null, false);
        let node = null, last = null;
        while ((node = walker.nextNode())) { if (node.parentNode && node.parentNode.closest(RICH_SKIP_SEL)) continue; if (node.nodeValue && node.nodeValue.trim()) last = node; }
        return last;
    }

    // 往一个文本节点尾巴补后缀，保留它原有的尾部空白
    function appendSuffixToTextNode(node, suffix) {
        const tail = /[\s\u00a0]*$/.exec(node.nodeValue)[0];
        node.nodeValue = node.nodeValue.slice(0, node.nodeValue.length - tail.length) + suffix + tail;
    }

    // 按句模式下，纯文本级替换：标点前的字符就在同一个文本节点里，替换不会拆坏格式
    function insertSuffixBySentence(root, suffix) {
        let changed = false;
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
        let node = null;
        while ((node = walker.nextNode())) {
            if (!node.parentNode || node.parentNode.closest(RICH_SKIP_SEL)) continue;
            const text = node.nodeValue;
            if (!text || !/[。！？；]/.test(text)) continue;
            const next = text.replace(/([。！？；])/g, (match, p1, offset, str) => {
                if (offset > 0 && endsWithAnySuffix(str.slice(0, offset))) return match;
                return suffix + match;
            });
            if (next !== text) { node.nodeValue = next; changed = true; }
        }
        return changed;
    }

    // 把后缀补进富文本编辑区，返回是否真的改了东西
    function ensureRichEditor(el) {
        const suffix = getOneSuffix();
        if (!suffix) return false;
        let changed = false;
        if (currentMode === 'sentence') {
            changed = insertSuffixBySentence(el, suffix);
        } else {
            richLeafBlocks(el).forEach(block => {
                const node = richTailTextNode(block);
                if (!node) return;                                  // 空行
                const trimmed = node.nodeValue.replace(/[\s\u00a0]+$/, '');
                if (!trimmed || endsWithAnySuffix(trimmed)) return;  // 已经带后缀了
                appendSuffixToTextNode(node, suffix);
                changed = true;
            });
        }
        if (changed) el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '' }));
        return changed;
    }

    function insertAtCursor(el) {
        if (currentMode === 'sentence') return;
        const suffix = getOneSuffix();
        if (!suffix) return;
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
            const pos = el.selectionStart ?? el.value.length;
            const before = el.value.slice(0, pos);
            const currentLine = before.split('\n').pop() || '';
            const trimmed = currentLine.replace(/[\s\r]+$/, '');
            if (!trimmed || endsWithAnySuffix(trimmed)) return;
            setNativeValue(el, before + suffix + el.value.slice(pos));
            el.selectionStart = el.selectionEnd = pos + suffix.length;
            el.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (el.isContentEditable) {
            const sel = window.getSelection();
            if (!sel || !sel.rangeCount) return;
            const range = sel.getRangeAt(0);
            const container = range.startContainer;
            const before = container.nodeType === 3 ? container.textContent.slice(0, range.startOffset) : '';
            const trimmed = before.replace(/[\s\r]+$/, '');
            if (!trimmed || endsWithAnySuffix(trimmed)) return;
            const node = document.createTextNode(suffix);
            try { range.insertNode(node); } catch (e) { return; }
            range.setStartAfter(node);
            range.collapse(true);
            sel.removeAllRanges();
            sel.addRange(range);
            el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: suffix }));
        }
    }
    function ensureAllText(el) {
        if (!el) return false;
        let changed = false;
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
            const newText = processText(el.value);
            if (newText !== el.value) {
                setNativeValue(el, newText);
                el.dispatchEvent(new Event('input', { bubbles: true }));
                changed = true;
            }
        } else if (el.isContentEditable) {
            // 富文本编辑器走保格式那条路，别用 innerText 一把抹平
            if (isRichEditor(el)) {
                changed = ensureRichEditor(el);
            } else {
                const newText = processText(el.innerText);
                if (newText !== el.innerText) {
                    el.innerText = newText;
                    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: '' }));
                    changed = true;
                }
            }
        }
        return changed;
    }
    // 只处理「用户刚才真正在写的那一个编辑器」，不再全页重写。
    // 之前点任意空白就把页面上所有可见编辑器都 innerText 重写一遍，在编辑页点一下
    // 就等于触发一轮全页 input 事件，跟富文本的双向同步叠加起来会互相打架。
    let lastEditable = null;
    function pickScanTarget() {
        if (lastEditable && lastEditable.isConnected) return lastEditable;
        // 没记到焦点（比如带草稿进来直接点发布）：挑内容最多的那个可见编辑器当正文
        const cand = Array.from(document.querySelectorAll('textarea, [contenteditable="true"]'))
            .filter(el => el.offsetHeight > 0 && el.offsetWidth > 0);
        if (!cand.length) return null;
        return cand.reduce((best, el) => {
            const len = (el.value != null ? el.value : el.innerText || '').length;
            const bestLen = (best.value != null ? best.value : best.innerText || '').length;
            return len > bestLen ? el : best;
        }, cand[0]);
    }
    function doScanAndToast() {
        const target = pickScanTarget();
        const changed = target ? ensureAllText(target) : false;
        if (isToastEnabled) showToast(changed ? '✅ 已自动加喵' : '✅ 内容已经是后缀结尾了');
    }
    document.addEventListener('keydown', (e) => {
        if (!isConfigLoaded || !isSuffixEnabled || e.key !== 'Enter' || e.shiftKey || isSearchPage()) return;
        // 输入法选词时按 Enter 也会冒泡到 document：isComposing 为 true，或者 keyCode 是 229
        // （部分中文/日文输入法在 Safari、旧版 Chromium 里连 key 都是 'Process'）。
        // 这时候绝对不能插「喵」，否则用户一选词就多个字。
        if (e.isComposing || e.keyCode === 229 || e.key === 'Process') return;
        const el = findEditable(e.target);
        if (el) insertAtCursor(el);
    }, true);
    // 记住用户最近在写哪个框，点「发布」时只补它
    document.addEventListener('focusin', (e) => {
        const el = findEditable(e.target);
        if (el) lastEditable = el;
    }, true);
    document.addEventListener('blur', (e) => {
        if (!isConfigLoaded || !isSuffixEnabled || isSearchPage()) return;
        const el = findEditable(e.target);
        if (el) { lastEditable = el; ensureAllText(el); }
    }, true);
    document.addEventListener('click', (e) => {
        if (!isConfigLoaded || !isSuffixEnabled || isSearchPage()) return;
        let isPublishBtn = false;
        const btn = e.target.closest('button, [type="submit"], [role="button"]');
        if (btn) {
            const btnText = (btn.textContent || '').trim();
            if (/(发布|发送|回复|发表|提交)/.test(btnText) && btnText.length <= 10) isPublishBtn = true;
        }
        const isEditorPage = location.pathname.includes('/editor') || document.querySelector('textarea:focus, [contenteditable="true"]:focus');
        const isInteractive = e.target.closest('button, a, input, textarea, [contenteditable="true"], [role="button"]');
        if (isPublishBtn || (isEditorPage && !isInteractive)) doScanAndToast();
    }, true);
}

// ==========================================
// 模块 5：沉浸式内嵌设置面板 (Shadow DOM)
// ==========================================
let shadowRootInstance = null; 
let panelRefreshHook = null;   // 设置面板的刷新函数（工坊安装/卸载插件后要重绘锁定状态）

// ==========================================
// 模块 5.5：插件设置租约（claims）
// ------------------------------------------------------------
// 设计原则：**永不改写用户自己的 storage 值**。
// 插件要接管某几项设置时，只往 pickcat_ws_claims 里登记一条租约，
// 读取配置时在内存里按「后装的优先」覆盖。卸载 = 撕掉租约，用户原值天然还在。
// 这样即使浏览器崩溃、扩展被重装，用户的设置也不会丢。
// ==========================================
const CLAIMS_KEY = 'pickcat_ws_claims';
const CLAIM_MAX = 5;          // 单个插件最多接管几项
const CLAIM_MAX_PER_KEY = 3;  // 同一个设置项最多被几个插件争抢
// 允许被接管的键 + 值类型（类型不对直接拒绝，防止往 storage 里塞奇怪的东西）
const CLAIM_KEY_TYPES = {
    pickcatBgUrl: 'text',
    pickcatBgBase64: 'text',
    pickcatMaskEnabled: 'bool',
    pickcatCursor: 'cursor',
    pickcatCustomCursor: 'text',
    pickcatHideCat: 'bool',
    pickcatKitten4: 'bool',
    pickcatCategoryList: 'bool',
    pickcatCreationGrid: 'bool'
};
const CURSOR_ENUM = ['default', 'style1', 'style2', 'style3', 'style6', 'custom'];

// 官方放在社区清单里的示例条目：这几个 id 允许保留「官方」标识（写死在这里，社区无法冒充）
const TRUSTED_COMMUNITY_IDS = ['theme-neon'];

// 当前主题皮肤声称适配的配色（用于「用户切到不匹配的模式时提示一次」）
let activeThemeMode = 'any';
let activeThemeName = '';
let themeModeWarned = false;

function checkThemeModeHint() {
    if (activeThemeMode === 'any' || themeModeWarned) return;
    const cur = isDarkMode() ? 'dark' : 'light';
    if (cur === activeThemeMode) return;
    themeModeWarned = true;
    try {
        Workshop.toast((activeThemeMode === 'dark' ? '🌙' : '☀️') + '「' + activeThemeName + '」在' +
            (activeThemeMode === 'dark' ? '深色' : '浅色') + '模式下效果更好', 4200);
    } catch (e) { /* 工坊还没挂载，忽略 */ }
    setTimeout(() => { themeModeWarned = false; }, 30000);   // 30 秒内不重复打扰
}

// 校验一条 claim 的值是否符合类型；不合规返回 undefined
function claimValueOk(key, value) {
    const t = CLAIM_KEY_TYPES[key];
    if (!t) return undefined;
    if (t === 'bool') return (value === true || value === false) ? value : undefined;
    if (t === 'cursor') return (typeof value === 'string' && CURSOR_ENUM.indexOf(value) >= 0) ? value : undefined;
    if (t === 'text') {
        if (typeof value !== 'string' || value.length > 200000) return undefined;
        return value;
    }
    return undefined;
}

// 从 storage 里的 claims 对象取某项的生效值（后装的优先）
function claimedValue(claims, key, fallback) {
    const arr = claims && claims[key];
    if (!Array.isArray(arr) || !arr.length) return fallback;
    const v = arr[arr.length - 1];
    return (v && typeof v === 'object' && 'value' in v) ? v.value : fallback;
}

// 撕掉一条租约（删掉某个插件对某个键的接管），然后立刻重新应用配置
function releaseClaim(key, id, done) {
    chrome.storage.local.get([CLAIMS_KEY], (res) => {
        const claims = (res[CLAIMS_KEY] && typeof res[CLAIMS_KEY] === 'object') ? res[CLAIMS_KEY] : {};
        if (Array.isArray(claims[key])) {
            claims[key] = claims[key].filter((x) => !(x && x.id === id));
            if (!claims[key].length) delete claims[key];
        }
        chrome.storage.local.set({ [CLAIMS_KEY]: claims }, () => {
            loadAllConfigs();
            if (panelRefreshHook) { try { panelRefreshHook(); } catch (e) { /* ignore */ } }
            if (done) done();
        });
    });
}

// 把原生 select 换成站点风格的下拉（系统那个蓝底高亮太出戏）。
// 用「隐藏原生 select + 自绘按钮/菜单」的方式，事件仍然派发到 select 上，原有逻辑一行不用改。
function enhanceSelectBox(sel, scope) {
    if (!sel || sel.dataset.dd === "1") return;
    sel.dataset.dd = "1";

    const wrap = document.createElement("div");
    wrap.className = "dd";
    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(sel);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dd-btn";
    wrap.appendChild(btn);

    const menu = document.createElement("div");
    menu.className = "dd-menu";
    const rootNode = sel.getRootNode ? sel.getRootNode() : document;
    (rootNode && rootNode !== document ? rootNode : document.body).appendChild(menu);

    const sync = () => {
        const opt = sel.options[sel.selectedIndex];
        btn.textContent = opt ? opt.textContent : "";
        menu.innerHTML = Array.prototype.map.call(sel.options, (o, i) =>
            "<div class=\"dd-item\" data-i=\"" + i + "\" aria-selected=\"" + (i === sel.selectedIndex) + "\">" +
            "<span>" + o.textContent + "</span>" +
            (i === sel.selectedIndex ? "<span class=\"tick\">✓</span>" : "") +
            "</div>").join("");
    };

    const close = () => {
        wrap.classList.remove("open");
        menu.classList.remove("show");
        document.removeEventListener("mousedown", onDocDown, true);
        document.removeEventListener("keydown", onKey, true);
        document.removeEventListener("scroll", onScroll, true);
    };
    let ddOpenedAt = 0;
    const onDocDown = (e) => {
        if (Date.now() - ddOpenedAt < 160) return;
        const path = e.composedPath ? e.composedPath() : [];
        if (path.indexOf(wrap) >= 0) return;
        if (wrap.contains(e.target)) return;
        // 菜单挂在 wrap 之外（Shadow Root / body），漏了这句就会「点选项瞬间关掉、选不中」
        if (path.indexOf(menu) >= 0 || menu.contains(e.target)) return;
        close();
    };
    const onKey = (e) => {
        if (e.key === "Escape") { close(); btn.focus(); }
    };
    const onScroll = () => close();

    btn.addEventListener("click", () => {
        const willOpen = !wrap.classList.contains("open");
        document.querySelectorAll(".dd.open").forEach((d) => d.classList.remove("open"));
        if (!willOpen) return;
        sync();
        ddOpenedAt = Date.now();
        const r = btn.getBoundingClientRect();
        menu.style.position = "fixed";
        menu.style.minWidth = r.width + "px";
        menu.style.visibility = "hidden";
        menu.style.display = "block";
        // 先量一下菜单真实尺寸，再夹进视口（面板靠右时不能让它跑出屏幕）
        const mw = menu.offsetWidth || r.width;
        const mh = menu.offsetHeight || 120;
        const vw = window.innerWidth, vh = window.innerHeight;
        let left = Math.min(r.left, vw - mw - 8);
        if (left < 8) left = 8;
        let top = r.bottom + 6;
        if (top + mh > vh - 8) top = Math.max(8, r.top - mh - 6);   // 下面放不下就往上翻
        menu.style.left = left + "px";
        menu.style.top = top + "px";
        menu.style.display = "";
        menu.style.visibility = "";
        wrap.classList.add("open");
        menu.classList.add("show");
        document.addEventListener("mousedown", onDocDown, true);
        document.addEventListener("keydown", onKey, true);
        document.addEventListener("scroll", onScroll, true);
    });

    menu.addEventListener("click", (e) => {
        const row = e.target.closest(".dd-item");
        if (!row) return;
        sel.selectedIndex = Number(row.dataset.i);
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        sync();
        close();
    });

    sel.addEventListener("change", sync);
    sync();
}

function enhanceSelectBoxes(scope) {
    if (!scope) return;
    scope.querySelectorAll("select").forEach((sel) => {
        try { enhanceSelectBox(sel, scope); } catch (e) { /* 单个失败不影响别的 */ }
    });
}

function createSettingsPanel() {
    if (document.getElementById('pickcat-settings-host')) return;

    const host = document.createElement('div');
    host.id = 'pickcat-settings-host';
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadowRootInstance = shadow;

    shadow.innerHTML = `
        <style>
            :host {
                all: initial;
                /* 和站点同一套 token：中性灰阶 + brand-500 红，见 pickcat.dao3.fun 的 --ui-* */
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
                --radius: 8px;
                --radius-ctl: 6px;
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
                --switch-bg: #4a4a4a;
                --danger: #ff6b6b;
                --scroll-thumb: rgba(255, 255, 255, 0.14);
                --scroll-thumb-hover: rgba(255, 255, 255, 0.30);
            }

            * { box-sizing: border-box; }

            /* ★ 可拖动悬浮球：整块 50×50 就是抓手，位置由 JS 写 left/top */
            #hover-zone {
                position: fixed; top: 50%; right: 8px; left: auto;
                width: 50px; height: 108px;
                z-index: 2147483001;
                display: flex; align-items: center; justify-content: center;
                touch-action: none; user-select: none; -webkit-user-select: none;
                /* 贴边三态：缩进量由 --ball-tuck 控制，靠近才整个走出来 */
                --ball-tuck: 26px;
                transform: translate3d(var(--ball-tuck), 0, 0);
                transition: transform 0.32s cubic-bezier(0.22, 0.61, 0.36, 1);
                will-change: transform;
            }
            #hover-zone[data-side="right"][data-state="tucked"] { --ball-tuck: 26px; }
            #hover-zone[data-side="right"][data-state="peek"]   { --ball-tuck: 12px; }
            #hover-zone[data-side="right"][data-state="open"]   { --ball-tuck: 0px; }
            #hover-zone[data-side="left"][data-state="tucked"]  { --ball-tuck: -26px; }
            #hover-zone[data-side="left"][data-state="peek"]    { --ball-tuck: -12px; }
            #hover-zone[data-side="left"][data-state="open"]    { --ball-tuck: 0px; }
            /* 拖动中不要跟手，必须关掉过渡 */
            #hover-zone.dragging { --ball-tuck: 0px; transition: none; }

            #floating-ball {
                width: 50px; height: 50px; border-radius: 50%;
                background: var(--bg-glass); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
                box-shadow: 0 4px 12px rgba(0,0,0,0.15); border: 1px solid var(--border);
                display: flex; align-items: center; justify-content: center;
                cursor: grab;
                transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.25s;
                opacity: 1;
            }
            #hover-zone[data-state="tucked"] #floating-ball { opacity: 0.45; }
            #hover-zone[data-state="peek"] #floating-ball { opacity: 0.8; }
            #hover-zone[data-state="open"] #floating-ball { opacity: 1; }
            #floating-ball svg { width: 28px; height: 28px; fill: var(--text-main); transition: transform 0.5s; pointer-events: none; }

            /* 两个球竖着叠：上面切明暗，下面开设置 */
            #ball-stack { display: flex; flex-direction: column; gap: 8px; }
            #theme-ball {
                width: 50px; height: 50px; border-radius: 50%;
                background: var(--bg-glass); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
                box-shadow: 0 4px 12px rgba(0,0,0,0.15); border: 1px solid var(--border);
                display: flex; align-items: center; justify-content: center;
                cursor: pointer;
                transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.25s;
            }
            #theme-ball svg { width: 26px; height: 26px; fill: var(--text-main); pointer-events: none; }
            #theme-ball .ico-sun { display: none; }
            :host(.pickcat-dark) #theme-ball .ico-moon { display: none; }
            :host(.pickcat-dark) #theme-ball .ico-sun { display: block; }
            #hover-zone[data-state="tucked"] #theme-ball { opacity: 0.45; }
            #hover-zone[data-state="peek"] #theme-ball { opacity: 0.8; }
            #hover-zone[data-state="open"] #theme-ball { opacity: 1; }
            #hover-zone[data-state="open"] #theme-ball:hover { transform: scale(1.06); }

            /* 悬停：浮起来一点，明确"能抓" */
            #hover-zone[data-state="open"] #floating-ball { transform: scale(1.06); }
            #hover-zone[data-state="open"] #floating-ball svg { transform: rotate(15deg) scale(1.1); }
            /* 拖动中：关掉过渡才能跟手 */
            #hover-zone.dragging { cursor: grabbing; }
            #hover-zone.dragging #floating-ball {
                transition: none; opacity: 1; transform: scale(1.02);
                box-shadow: 0 10px 26px rgba(0,0,0,0.28); cursor: grabbing;
            }

            #settings-panel {
                position: fixed; top: 0; right: calc(var(--panel-width) * -1); 
                width: var(--panel-width); height: 100vh;
                background: var(--bg-glass); backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);
                box-shadow: -10px 0 30px rgba(0,0,0,0.1); border-left: 1px solid var(--border);
                z-index: 2147483002; display: flex; flex-direction: column;
                transition: right 0.4s cubic-bezier(0.4, 0, 0.2, 1), left 0.4s cubic-bezier(0.4, 0, 0.2, 1);
                overflow: hidden;
            }
            #settings-panel.open { right: 0; }

            /* 球被拖到屏幕左半边时，面板改成从左滑出 */
            #settings-panel.panel-left {
                right: auto; left: calc(var(--panel-width) * -1);
                border-left: none; border-right: 1px solid var(--border);
                box-shadow: 10px 0 30px rgba(0,0,0,0.1);
            }
            #settings-panel.panel-left.open { left: 0; right: auto; }

            .panel-header {
                display: flex; justify-content: space-between; align-items: center;
                padding: 20px 24px; border-bottom: 1px solid var(--border); flex-shrink: 0;
            }
            .panel-header h2 { margin: 0; font-size: 20px; font-weight: bold; color: var(--text-main); }
            .close-btn {
                background: transparent; border: none; cursor: pointer; padding: 6px;
                border-radius: 50%; display: flex; transition: background 0.2s;
            }
            .close-btn:hover { background: var(--bg-card); }
            .close-btn svg { width: 24px; height: 24px; fill: var(--text-main); }

            .panel-body { display: flex; flex: 1; overflow: hidden; }
            
            /* 侧栏：常驻只占 72px，展开时「浮」在内容上方 ——
               以前展开会真的把宽度撑到 180px，正文被挤窄、文字当场重排，很晃。 */
            .nav-sidebar {
                width: 72px; flex: 0 0 72px; position: relative;
                border-right: 1px solid var(--border);
            }
            .nav-inner {
                position: absolute; top: 0; left: 0; bottom: 0; width: 72px; z-index: 8;
                display: flex; flex-direction: column; align-items: flex-start;
                padding: 16px 12px; gap: 12px; overflow: hidden; white-space: nowrap;
                background: transparent; border-radius: 0 14px 14px 0;
                transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1), background 0.25s, box-shadow 0.25s;
            }
            .nav-inner:hover {
                width: 172px;
                background: var(--bg-card);
                box-shadow: 12px 0 28px rgba(0, 0, 0, 0.22);
            }

            .nav-item {
                display: flex; align-items: center; height: 48px; width: 48px;
                border-radius: 12px; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                color: var(--text-main); overflow: hidden;
            }
            .nav-inner:hover .nav-item { width: 100%; }
            .nav-item svg { width: 24px; height: 24px; fill: currentColor; flex-shrink: 0; margin-left: 12px; }
            .nav-item .nav-text {
                margin-left: 12px; font-size: 14px; font-weight: 500;
                opacity: 0; transition: opacity 0.2s 0.1s;
            }
            .nav-inner:hover .nav-text { opacity: 1; }
            .nav-item:hover { background: var(--bg-card); }
            .nav-item.active {
                background: var(--bg-card);
                color: var(--text-main);
                box-shadow: inset 2px 0 0 var(--primary);
                border-radius: 0 var(--radius-ctl) var(--radius-ctl) 0;
            }
            .nav-item.active svg { color: var(--primary); }
            .nav-item.active .nav-text { color: var(--primary); }

            .content-area { flex: 1; min-width: 0; padding: 24px; overflow-y: auto; display: flex; flex-direction: column; gap: 24px; }
            @media (max-width: 720px) {
                .content-area { padding: 16px 14px; gap: 16px; }
                .row-card { padding: 12px 14px; }
                .about-logo img { max-width: 200px; }
            }
            .nav-item .nav-fig {
            width: 24px; height: 24px; margin-left: 12px; flex-shrink: 0;
            display: flex; align-items: center; justify-content: center;
            font-size: 18px; line-height: 1;
        }
        .nav-item .nav-fig img { width: 22px; height: 22px; border-radius: 5px; object-fit: cover; display: block; }

        .plug-head { display: flex; align-items: center; gap: 10px; }
        .plug-head .plug-name { font-size: 15px; font-weight: 600; color: var(--text-main); }
        .plug-head .plug-meta { font-size: 12px; color: var(--text-muted); }
        .plug-note { margin: 0; font-size: 12px; color: var(--text-muted); line-height: 1.6; }
        .plug-form { display: flex; flex-direction: column; gap: 10px; }
        .plug-form label { font-size: 12px; color: var(--text-muted); }
        .plug-form input, .plug-form select {
            padding: 8px 10px; font-size: 13px; border-radius: var(--radius-ctl);
            border: 1px solid var(--border); background: var(--bg-sunken); color: var(--text-main);
        }
        .plug-form .plug-switch { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-main); cursor: pointer; }
        .plug-form .plug-switch input { width: 15px; height: 15px; margin: 0; accent-color: var(--primary); }
        .plug-form .plug-hint { font-size: 11px; color: var(--text-muted); line-height: 1.55; margin-top: -4px; }
        .plug-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
        .tab-content { display: none; flex-direction: column; gap: 12px; }
            .tab-content.active { display: flex; }

            /* ★ 面板滚动条：细、圆角、不抢视线，hover 时才变亮（替代系统原生滚动条）
               注意：Chrome 里一旦写了 scrollbar-width / scrollbar-color（标准属性），
               ::-webkit-scrollbar 的定制就会被忽略，所以这里只能用 webkit 伪元素。 */
            .content-area, .ws-modal-card {
                scrollbar-gutter: stable;
                overscroll-behavior: contain;
            }
            .content-area::-webkit-scrollbar,
            .ws-modal-card::-webkit-scrollbar { width: 10px; height: 10px; }
            .content-area::-webkit-scrollbar-track,
            .ws-modal-card::-webkit-scrollbar-track { background: transparent; }
            .content-area::-webkit-scrollbar-thumb,
            .ws-modal-card::-webkit-scrollbar-thumb {
                background-color: var(--scroll-thumb);
                border-radius: 999px;
                border: 3px solid transparent;
                background-clip: content-box;
                transition: background-color 0.18s ease;
            }
            .content-area:hover::-webkit-scrollbar-thumb,
            .ws-modal-card:hover::-webkit-scrollbar-thumb {
                background-color: var(--scroll-thumb-hover);
                background-clip: content-box;
            }
            .content-area::-webkit-scrollbar-thumb:active,
            .ws-modal-card::-webkit-scrollbar-thumb:active {
                background-color: var(--primary);
                background-clip: content-box;
            }
            .content-area::-webkit-scrollbar-corner,
            .ws-modal-card::-webkit-scrollbar-corner { background: transparent; }

            /* ★ 被插件接管的设置项标签 */
            .ws-lock-tag {
                display: inline-flex; align-items: center; gap: 4px;
                margin-top: 6px; padding: 3px 8px; border-radius: 999px;
                font-size: 11px; line-height: 1.4; cursor: pointer; user-select: none;
                color: #92400e; background: rgba(251, 191, 36, 0.18);
                border: 1px solid rgba(251, 191, 36, 0.45); white-space: nowrap;
            }
            .ws-lock-tag:hover { background: rgba(251, 191, 36, 0.3); }
            :host(.pickcat-dark) .ws-lock-tag {
                color: #fcd34d; background: rgba(251, 191, 36, 0.14);
                border-color: rgba(251, 191, 36, 0.35);
            }
            .section-title { font-size: 14px; font-weight: bold; color: var(--text-main); margin-bottom: 4px; }

            .row-card {
                background: var(--bg-card); border: 1px solid var(--border);
                border-radius: 12px; padding: 16px; display: flex; justify-content: space-between; align-items: center;
            }
            .row-info { display: flex; flex-direction: column; gap: 4px; }
            .row-title { font-size: 14px; font-weight: 600; color: var(--text-main); }
            .row-desc { font-size: 12px; color: var(--text-muted); }
            /* 第三方来源署名：比说明字更轻，但要让「谁做的」看得见 */
            .row-credit { font-size: 11px; color: var(--text-muted); opacity: .8; margin-top: 3px; line-height: 1.5; }
            .row-credit a { color: var(--primary); text-decoration: none; }
            .row-credit a:hover { text-decoration: underline; }
            .row-credit b { font-weight: 600; }
            /* 关于页：LOGO + 贡献者 */
            .about-logo { display: flex; justify-content: center; align-items: center; padding: 4px 0 16px; }
            .about-logo img { width: 100%; max-width: 260px; height: auto; display: none; }
            .about-logo .logo-light { display: block; }
            :host(.pickcat-dark) .about-logo .logo-light { display: none; }
            :host(.pickcat-dark) .about-logo .logo-dark { display: block; }
            .about-contrib { flex-direction: column; align-items: flex-start; gap: 8px; }
            .about-contrib-title { margin: 0; color: var(--text-main); font-size: 14px; }
            .about-contrib-sub { margin: 0; font-size: 12px; color: var(--text-muted); }
            .about-contrib-list { list-style: none; margin: 6px 0 0; padding: 0; width: 100%; display: flex; flex-direction: column; gap: 10px; }
            .about-contrib-list li { font-size: 12.5px; color: var(--text-main); line-height: 1.5; }
            .about-contrib-list li span { display: block; margin-top: 3px; font-size: 12px; color: var(--text-muted); line-height: 1.6; }
            .about-contrib-foot { margin: 4px 0 0; font-size: 11.5px; color: var(--text-muted); }

        .link-card { flex-direction: column; align-items: flex-start; gap: 8px; }
        .link-card .link-title { margin: 0; color: var(--text-main); font-size: 14px; }
        .link-card .link-status { margin: 0; font-size: 12.5px; color: var(--text-muted); line-height: 1.55; }
        .link-card .link-status.on { color: var(--primary); }
        .link-card .link-btn {
            padding: 8px 14px; border-radius: var(--radius-ctl); cursor: pointer; font: inherit;
            font-size: 12.5px; background: var(--bg-sunken); color: var(--text-main);
            border: 1px solid var(--border);
        }
        .link-card .link-btn:hover { border-color: var(--primary); color: var(--primary); }
        .link-note { margin: 10px 2px 0; font-size: 12px; line-height: 1.6; color: var(--text-dimmed, var(--text-muted)); }
        .link-chips { display: flex; flex-wrap: wrap; gap: 6px; }
        .link-chip {
            padding: 2px 8px; border-radius: 999px; font-size: 11px; line-height: 1.6;
            background: var(--bg-sunken); color: var(--text-muted);
            border: 1px solid var(--border-ctl, var(--border));
        }
        .link-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .link-actions .link-btn { flex: 0 0 auto; }
        .link-actions .link-btn[disabled] { opacity: .45; cursor: not-allowed; }
        .link-card .link-status.link-ok { color: var(--primary); }
        .link-card .link-status.link-err { color: #e5484d; }
        .link-raw { width: 100%; }
        .link-raw summary { font-size: 12px; color: var(--text-muted); cursor: pointer; }
        .link-raw pre {
            margin: 6px 0 0; padding: 8px 10px; max-height: 180px; overflow: auto;
            background: var(--bg-sunken); border-radius: 8px;
            font-size: 11.5px; line-height: 1.5; color: var(--text-muted);
            white-space: pre-wrap; word-break: break-all;
        }
        .link-src { display: flex; align-items: flex-start; gap: 8px; font-size: 12.5px; line-height: 1.6; color: var(--text-main); cursor: pointer; }
        .link-src input { margin-top: 2px; accent-color: var(--primary); }
        .seg { display: inline-flex; padding: 3px; gap: 3px; border-radius: 10px; background: var(--bg-sunken); border: 1px solid var(--border-ctl, var(--border)); }
        .seg-btn {
            padding: 6px 14px; border: 0; border-radius: 8px; background: transparent; cursor: pointer;
            font-size: 12.5px; color: var(--text-muted); transition: background .15s, color .15s;
        }
        .seg-btn:hover { color: var(--text-main); }
        .seg-btn.on { background: var(--primary); color: #fff; }
            .about-link { color: var(--primary); text-decoration: none; }
            .about-link:hover { text-decoration: underline; }
            /* 关于页：检查更新 */
            .dev-row {
                width: 100%; display: flex; align-items: center; gap: 12px;
                padding: 10px 12px; background: var(--bg-sunken);
                border: 1px solid var(--border); border-radius: var(--radius-ctl);
            }
            .dev-row-info { flex: 1; min-width: 0; }
            .dev-row-title { font-size: 13px; color: var(--text-main); }
            .dev-row-desc { font-size: 12px; line-height: 1.55; color: var(--text-muted); margin-top: 3px; }
            .update-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: -2px 0 2px; }
            .update-status { font-size: 12px; color: var(--text-muted); }
            .update-status.new { color: var(--primary); font-weight: 600; }
            .update-status.err { color: #b45309; }
            .update-btn {
                padding: 5px 12px; font: inherit; font-size: 12px; cursor: pointer;
                color: var(--text-main); background: transparent;
                border: 1px solid var(--border); border-radius: 999px;
                transition: background .2s, border-color .2s;
            }
            .update-btn:hover { background: var(--bg-card); border-color: var(--primary); }
            .update-btn:disabled { opacity: .55; cursor: default; }
            .update-btn.primary { color: #fff; background: var(--primary); border-color: var(--primary); }

            .toggle-switch { position: relative; width: 44px; height: 24px; flex-shrink: 0; }
            .toggle-switch input { opacity: 0; width: 0; height: 0; }
            .toggle-slider {
                position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0;
                background-color: var(--switch-bg); transition: .3s; border-radius: 24px;
            }
            .toggle-slider:before {
                position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px;
                background-color: white; transition: .3s; border-radius: 50%; box-shadow: 0 2px 4px rgba(0,0,0,0.2);
            }
            input:checked + .toggle-slider { background-color: var(--primary); }
            input:checked + .toggle-slider:before { transform: translateX(20px); }

            .input-group { display: flex; gap: 8px; width: 100%; margin-top: 8px; }
            .input-group input {
                flex: 1; min-width: 0; padding: 8px 12px; border-radius: 8px;
                border: 1px solid var(--border-ctl, var(--border));
                background: var(--bg-sunken); color: var(--text-main);
                font-size: 13px; outline: none; transition: border-color .15s, box-shadow .15s;
            }
            .input-group input::placeholder { color: var(--text-muted); }
            .input-group input:focus {
                border-color: var(--primary);
                box-shadow: 0 0 0 3px var(--primary-weak);
            }
            .input-group button {
                padding: 8px 16px; background: var(--primary); color: white; border: none;
                border-radius: 8px; cursor: pointer; font-weight: bold;
            }

            .btn-secondary, .btn-danger {
                flex: 1; padding: 8px 12px; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 13px;
                transition: all 0.2s; text-align: center;
            }
            .btn-secondary { background: transparent; color: var(--text-main); border: 1px solid var(--border-ctl); }
            .btn-secondary:hover { background: var(--bg-sunken); border-color: var(--text-muted); }
            .btn-danger { background: transparent; color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.35); }
            .btn-danger:hover { background: rgba(239, 68, 68, 0.08); }

            .cursor-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 8px; }
            .cursor-item {
                padding: 10px; background: var(--bg-card); border: 1px solid var(--border);
                border-radius: 8px; text-align: center; font-size: 13px; color: var(--text-main); cursor: pointer;
            }
            .cursor-item.active { border-color: var(--primary); background: rgba(79,70,229,0.1); color: var(--primary); font-weight: bold; }

            .suffix-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
            .suffix-item { display: flex; justify-content: space-between; padding: 8px; background: var(--bg-card); border-radius: 8px; color: var(--text-main); }

            /* ---------- 外观：编辑器顺序与显示 ---------- */
            .sr-only {
                position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
                overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
            }
            .ed-list { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
            .ed-row {
                border: 1px solid var(--border); border-radius: var(--radius-ctl);
                background: var(--bg-sunken);
                transition: border-color .15s, background .15s, opacity .15s;
            }
            .ed-row:hover { border-color: var(--border-ctl); }
            .ed-row.is-off { opacity: .55; }
            .ed-row.is-open { border-color: var(--primary); }
            .ed-row.is-dragging {
                opacity: .92; border-color: var(--primary);
                box-shadow: 0 8px 20px rgba(0, 0, 0, .18);
            }
            .ed-line { display: flex; align-items: center; gap: 10px; padding: 8px 10px; }
            .ed-handle {
                flex-shrink: 0; color: var(--text-muted); font-size: 12px;
                letter-spacing: -2px; cursor: grab; user-select: none;
            }
            .ed-handle:active { cursor: grabbing; }
            .ed-icon { width: 24px; height: 24px; border-radius: 6px; object-fit: contain; flex-shrink: 0; }
            .ed-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
            .ed-name {
                font-size: var(--fs-sm); font-weight: 600; color: var(--text-main);
                overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            }
            .ed-sub {
                font-size: 11px; color: var(--text-muted);
                overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            }
            .ed-actions { display: flex; gap: 4px; flex-shrink: 0; }
            .ed-mini {
                height: 24px; min-width: 24px; padding: 0 4px; border-radius: 6px; cursor: pointer;
                border: 1px solid var(--border-ctl); background: transparent;
                color: var(--text-main); font-size: 12px; line-height: 1;
            }
            .ed-mini:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
            .ed-mini:disabled { opacity: .3; cursor: default; }
            .ed-mini-wide { padding: 0 8px; }
            .ed-switch { flex-shrink: 0; transform: scale(.85); transform-origin: right center; }
            .ed-edit {
                display: flex; flex-direction: column; gap: 8px;
                padding: 10px 10px 10px; border-top: 1px dashed var(--border); margin-top: 2px;
            }
            .ed-edit input {
                width: 100%; padding: 7px 10px; border-radius: 8px; font-size: 13px;
                border: 1px solid var(--border-ctl, var(--border));
                background: var(--bg-card); color: var(--text-main); outline: none;
            }
            .ed-edit input:focus {
                border-color: var(--primary);
                box-shadow: 0 0 0 3px var(--primary-weak);
            }
            .ed-edit-iconline { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
            .ed-edit-iconline button { flex: 0 0 auto; padding: 6px 10px; font-size: 12px; }
            
            .disabled-area { opacity: 0.4; pointer-events: none; filter: grayscale(1); transition: all 0.3s ease; }
            input[type="file"] { display: none; }

            /* ---------- 创意工坊 ---------- */
            .ws-top { display: flex; gap: 8px; align-items: center; margin-bottom: 10px; }
            .ws-search { flex: 1; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg-card); color: var(--text-main); font-size: 13px; outline: none; }
            .ws-search:focus { border-color: var(--primary); }
            .ws-status { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: var(--text-muted); margin-bottom: 10px; gap: 8px; }
            .ws-tools { display: flex; align-items: center; gap: 6px; flex: 0 0 auto; }
            .ws-tools .ws-btn { flex: 0 0 auto; padding: 5px 9px; font-size: 11.5px; white-space: nowrap; }
            .ws-btn.on { background: var(--danger); border-color: var(--danger); color: #fff; }
            .ws-btn.on:hover { opacity: .9; color: #fff; }
            .ws-btn.active { border-color: var(--primary); color: var(--primary); background: var(--primary-weak); }
            .ws-btn.active:hover { opacity: .9; color: var(--primary); }
            .ws-dev-bar { display: none; gap: 8px; align-items: center; margin-bottom: 10px; padding: 8px 10px; border: 1px dashed var(--border); border-radius: var(--radius); background: var(--bg-sunken); }
            .ws-dev-bar.show { display: flex; }
            #wsDevFile { display: none; }
            .ws-dev-bar .ws-btn { flex: 0 0 auto; padding: 6px 10px; font-size: 12px; }
            .ws-dev-tip { flex: 1; font-size: 11.5px; line-height: 1.6; color: var(--text-muted); }
            .ws-dev-tip code { font-size: 11.5px; padding: 1px 4px; border-radius: 4px; background: var(--bg-card); }
            .ws-badge.dev { background: var(--primary-weak); color: var(--primary); }
            .ws-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
            .ws-chip { padding: 5px 10px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg-card); color: var(--text-muted); font-size: 12px; cursor: pointer; }
            .ws-chip.active { border-color: var(--primary); color: var(--primary); background: rgba(79,70,229,0.12); font-weight: 600; }
            .ws-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
            .ws-card { border: 1px solid var(--border); background: var(--bg-card); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 6px; }
            .ws-card-revoked { opacity: .6; border-style: dashed; }
            .ws-card-revoked .ws-name { text-decoration: line-through; }
            .ws-card-head { display: flex; align-items: center; gap: 6px; }
            .ws-emoji { font-size: 16px; line-height: 1; }
        .ws-ico { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; }
        .ws-ico img { width: 20px; height: 20px; border-radius: 4px; object-fit: cover; display: block; }
            .ws-name { font-size: 13px; font-weight: 600; color: var(--text-main); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
            .ws-badge { font-size: 10px; padding: 1px 5px; border-radius: 4px; background: rgba(34,197,94,0.15); color: #16a34a; white-space: nowrap; }
            .ws-badge.warn { background: rgba(245,158,11,0.15); color: #d97706; }
            .ws-preview { height: 32px; border-radius: 7px; border: 1px solid var(--border); }
            .ws-desc { font-size: 11.5px; line-height: 1.5; color: var(--text-muted); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
            .ws-author { font-size: 10.5px; color: var(--text-muted); opacity: .85; margin: -3px 0 7px 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .ws-tags { display: flex; gap: 4px; flex-wrap: wrap; }
            .ws-tag { font-size: 10px; padding: 1px 5px; border-radius: 4px; background: rgba(99,102,241,0.12); color: var(--primary); }
            .ws-tag.danger { background: rgba(239,68,68,0.12); color: #ef4444; }
            .ws-tag.claim { background: rgba(245,158,11,0.16); color: #b45309; }
            .ws-tag.warn { background: rgba(239,68,68,0.12); color: #ef4444; }
            :host(.pickcat-dark) .ws-tag.claim { background: rgba(245,158,11,0.16); color: #fbbf24; }
            :host(.pickcat-dark) .ws-tag.warn { background: rgba(239,68,68,0.18); color: #fca5a5; }
            .ws-actions { display: flex; gap: 6px; margin-top: 2px; }
            .ws-btn { flex: 1; padding: 6px 8px; font-size: 12px; border-radius: 7px; border: 1px solid var(--border); background: transparent; color: var(--text-main); cursor: pointer; transition: 0.2s; }
            .ws-btn:hover { border-color: var(--primary); color: var(--primary); }
            .ws-btn.primary { background: var(--primary); border-color: var(--primary); color: #fff; }
            .ws-btn.primary:hover { opacity: 0.88; color: #fff; }
            .ws-btn.danger { background: #ef4444; border-color: #ef4444; color: #fff; }
            .ws-installed-head { margin-bottom: 12px; }
            #wsOpenFull {
                display: flex; align-items: center; justify-content: center;
                height: 42px; padding: 0 14px !important;
                line-height: 1; font-size: 14px; font-weight: 600;
                border-radius: var(--radius-ctl);
            }
            .ws-installed-tip {
                margin-top: 8px; font-size: 12px; line-height: 1.6; color: var(--text-muted);
            }

            .ws-empty { grid-column: 1 / -1; text-align: center; color: var(--text-muted); font-size: 12.5px; padding: 26px 8px; line-height: 1.8; }
            .ws-settings { display: none; flex-direction: column; gap: 6px; padding-top: 8px; border-top: 1px dashed var(--border); margin-top: 2px; }
            .ws-settings.open { display: flex; }
            .ws-settings label { font-size: 11px; color: var(--text-muted); }
            .ws-settings input { padding: 6px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-glass); color: var(--text-main); outline: none; }
            .ws-settings select { padding: 6px 8px; font-size: 12px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg-glass); color: var(--text-main); outline: none; cursor: pointer; }
            .ws-settings .ws-switch-row { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-main); cursor: pointer; padding: 2px 0; }
            .ws-settings .ws-switch-row input[type="checkbox"] { width: 15px; height: 15px; margin: 0; padding: 0; cursor: pointer; accent-color: var(--primary); }
            .ws-settings .ws-hint { font-size: 10.5px; color: var(--text-muted); line-height: 1.5; }
            .ws-modal { position: fixed; inset: 0; z-index: 2147483003; display: none; align-items: center; justify-content: center; background: rgba(0,0,0,0.45); }
            .ws-modal.open { display: flex; }
            .ws-modal-card { width: min(400px, 86vw); max-height: 78vh; overflow: auto; background: var(--bg-glass); border: 1px solid var(--border); border-radius: 14px; padding: 18px; box-shadow: 0 20px 60px rgba(0,0,0,0.35); }
            .ws-modal-title { font-size: 15px; font-weight: 700; color: var(--text-main); margin: 0 0 6px; }
            .ws-modal-sub { font-size: 12px; color: var(--text-muted); margin: 0 0 12px; line-height: 1.6; }
            .ws-perm { display: flex; gap: 8px; font-size: 12px; padding: 7px 8px; border-radius: 8px; background: rgba(0,0,0,0.04); margin-bottom: 6px; color: var(--text-main); align-items: flex-start; }
            .ws-perm.high { background: rgba(239,68,68,0.1); }
            .ws-perm.claim { background: rgba(245,158,11,0.14); }
            .ws-perm-txt { flex: 1; line-height: 1.5; }
            .ws-modal-foot { display: flex; gap: 8px; margin-top: 14px; }
            .ws-consent-check { display: flex; gap: 9px; align-items: flex-start; margin-top: 14px; padding: 11px 12px; border-radius: 10px; background: var(--switch-bg); cursor: pointer; font-size: 12.5px; line-height: 1.55; color: var(--text-main); }
            .ws-consent-check input { margin: 2px 0 0; width: 15px; height: 15px; flex-shrink: 0; cursor: pointer; accent-color: var(--primary); }
            .ws-note { margin: 4px 0 0; }
            .ws-note p { margin: 0 0 9px; font-size: 12.5px; line-height: 1.65; color: var(--text-main); }
            .ws-note p:last-child { margin-bottom: 0; }
            .ws-btn[disabled] { opacity: 0.45; cursor: not-allowed; }
            .ws-btn[disabled]:hover { background: var(--primary); }
        
            /* ================= P2：向原站（pickcat.dao3.fun）靠拢 =================
               原站的语言：左侧「图标 + 文字」导航、选中是半透明红底、
               卡片 1px 边框 + 14px 圆角、控件 40px 高、正文 14px。
               这里全部用覆盖的方式写在最后，不改上面的旧规则，方便回滚。 */
            :host {
                --fs-body: 14px;
                --fs-sm: 13px;
                --fs-xs: 12px;
                --fs-title: 15px;
                --h-ctl: 40px;
                --h-btn: 38px;
                --radius: 10px;
                --radius-ctl: 8px;
                --radius-card: 14px;
                --active-bg: rgba(250, 50, 45, 0.12);
                --border-ctl: rgba(0, 0, 0, 0.14);
                --panel-width: min(620px, 96vw);
            }
            :host(.pickcat-dark) {
                --active-bg: rgba(250, 50, 45, 0.18);
                --border-ctl: rgba(255, 255, 255, 0.12);
                --switch-bg: rgba(255,255,255,0.16);
            }

            .panel-header { padding: 18px 22px; }
            .panel-header h2 { font-size: 17px; font-weight: 600; }

            /* 侧栏：176px 常驻，不再「悬停展开 / 浮在内容上」 */
            .nav-sidebar {
                width: 176px; flex: 0 0 176px; padding: 10px 8px;
                border-right: 1px solid var(--border);
            }
            .nav-inner {
                position: static; inset: auto; width: auto; height: auto;
                padding: 0; gap: 2px; overflow: visible;
                background: transparent; box-shadow: none; border-radius: 0;
                transition: none;
            }
            .nav-inner:hover { width: auto; background: transparent; box-shadow: none; }
            .nav-item {
                width: 100%; height: 42px; padding: 0 10px; gap: 10px;
                border-radius: var(--radius-ctl);
                transition: background 0.15s, color 0.15s;
            }
            .nav-item svg { width: 20px; height: 20px; margin-left: 0; }
            .nav-item .nav-fig { margin-left: 0; width: 20px; height: 20px; font-size: 16px; }
            .nav-item .nav-text { margin-left: 0; opacity: 1; font-size: 14px; font-weight: 500; }
            .nav-inner:hover .nav-text { opacity: 1; }
            .nav-item:hover { background: var(--bg-sunken); }
            .nav-item.active {
                background: var(--active-bg); color: var(--primary);
                box-shadow: none; border-radius: var(--radius-ctl);
            }
            .nav-item.active svg { color: var(--primary); }
            .nav-item.active .nav-text { color: var(--primary); font-weight: 600; }

            .content-area { padding: 22px 24px 30px; gap: 18px; }
            .section-title {
                font-size: var(--fs-title); font-weight: 600;
                letter-spacing: .01em; margin-bottom: 2px;
            }
            .row-card {
                border-radius: var(--radius-card); padding: 16px 18px;
                box-shadow: none;
            }
            .row-title { font-size: var(--fs-body); font-weight: 600; }
            .row-desc { font-size: 12.5px; line-height: 1.6; color: var(--text-muted); }

            .input-group input,
            .input-group select {
                height: var(--h-ctl); border-radius: var(--radius-ctl); font-size: var(--fs-body);
            }
            .btn-danger, .btn-secondary { height: var(--h-btn); border-radius: var(--radius-ctl); font-size: var(--fs-body); font-weight: 500; }
            .cursor-item { border-radius: var(--radius-ctl); }

            /* 开关：40×22，选中主色实心 */
            .toggle-switch { width: 40px; height: 22px; }
            .toggle-slider { border-radius: 22px; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); }

            /* 工坊卡片按钮也跟上 40px 的节奏 */
            .ws-btn { height: 34px; border-radius: var(--radius-ctl); font-size: var(--fs-sm); }

            .input-group input::placeholder { font-size: 13px; color: var(--text-muted); }

            /* 窄屏：塌回纯图标，别把正文挤没 */
            @media (max-width: 640px) {
                .nav-sidebar { width: 60px; flex: 0 0 60px; padding: 10px 6px; }
                .nav-item { padding: 0; justify-content: center; }
                .nav-item .nav-text { display: none; }
                .content-area { padding: 16px 14px 22px; }
            }
        /* ---------- 自定义下拉：原生 select 的系统蓝高亮跟站点不搭 ---------- */
        .dd { position: relative; display: inline-block; }
        .dd > select { display: none; }
        .dd-btn {
            height: 38px; min-width: 132px; padding: 0 30px 0 12px;
            border-radius: var(--radius-ctl);
            border: 1px solid var(--border-ctl, var(--border));
            background: var(--bg-sunken, var(--bg-card));
            color: var(--text-main);
            font: inherit; font-size: 13px; text-align: left; white-space: nowrap;
            cursor: pointer; transition: border-color .14s, background .14s;
        }
        .dd-btn:hover { border-color: var(--text-muted); }
        .dd-btn::after {
            content: ""; position: absolute; right: 12px; top: 50%;
            width: 6px; height: 6px; margin-top: -4px;
            border-right: 1.5px solid var(--text-muted);
            border-bottom: 1.5px solid var(--text-muted);
            transform: rotate(45deg); pointer-events: none;
        }
        .dd.open .dd-btn { border-color: var(--primary); }
        .dd-menu {
            position: absolute; top: calc(100% + 6px); left: 0; z-index: 2147483005;
            min-width: 100%; padding: 6px;
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: 10px;
            box-shadow: 0 18px 44px rgba(0, 0, 0, .45);
            display: none;
        }
        .dd-menu.show { display: block; }
        .dd-item {
            display: flex; align-items: center; gap: 8px;
            height: 34px; padding: 0 10px; border-radius: 8px;
            font-size: 13px; color: var(--text-main);
            white-space: nowrap; cursor: pointer;
        }
        .dd-item:hover { background: var(--primary-weak, rgba(250,50,45,.12)); }
        .dd-item[aria-selected="true"] { color: var(--primary); font-weight: 500; }
        .dd-item .tick { margin-left: auto; font-size: 12px; }

        /* ---------- AI 助手：外观 / 接口表单对齐（2026-11-22） ----------
           角色外观的 .row-line 以前一条样式都没有，label 和控件直接贴着挤在一起，
           input 还是原生高度，所以看着又碎又不对齐。这里统一成「左标签 + 右控件」。 */
        .row-line { display: flex; align-items: center; gap: 12px; min-height: 36px; }
        .row-line .rl-label {
            flex: 0 0 auto; min-width: 84px;
            font-size: 13px; color: var(--text-main); letter-spacing: .01em;
        }
        .row-line .rl-val {
            flex: 0 0 52px; text-align: right;
            font-size: 12.5px; color: var(--text-muted);
            font-variant-numeric: tabular-nums;
        }
        .row-line input[type="text"],
        .row-line input[type="number"],
        .row-line select {
            flex: 1 1 auto; min-width: 0; height: var(--h-ctl); padding: 0 10px;
            border: 1px solid var(--border-ctl); border-radius: var(--radius-ctl);
            background: var(--bg-sunken); color: var(--text-main);
            font: inherit; font-size: var(--fs-sm); outline: none;
            transition: border-color .15s;
        }
        .row-line input:focus,
        .row-line select:focus { border-color: var(--primary); }
        /* 下拉会被 enhanceSelectBox() 换成自绘按钮，宽度得跟上同一行的控件 */
        .row-line .dd { flex: 1 1 auto; min-width: 0; display: block; }
        .row-line .dd-btn { width: 100%; height: var(--h-ctl); font-size: var(--fs-sm); }
        /* 滑动条：轨道用 --fill 画「已选」段，明暗两套主题都不用再写规则 */
        .row-line input[type="range"] {
            flex: 1 1 auto; min-width: 0; height: 20px; margin: 0; padding: 0;
            -webkit-appearance: none; appearance: none;
            background: transparent; outline: none; cursor: pointer;
        }
        .row-line input[type="range"]::-webkit-slider-runnable-track {
            height: 4px; border-radius: 999px;
            background: linear-gradient(to right,
                var(--primary) 0 var(--fill, 50%),
                var(--border-ctl, var(--border)) var(--fill, 50%) 100%);
        }
        .row-line input[type="range"]::-webkit-slider-thumb {
            -webkit-appearance: none; appearance: none;
            width: 14px; height: 14px; margin-top: -5px;
            border-radius: 50%; background: #fff;
            border: 2px solid var(--primary);
            box-shadow: 0 1px 3px rgba(0, 0, 0, .22);
        }
        .row-line input[type="range"]::-moz-range-track {
            height: 4px; border-radius: 999px;
            background: var(--border-ctl, var(--border));
        }
        .row-line input[type="range"]::-moz-range-progress {
            height: 4px; border-radius: 999px; background: var(--primary);
        }
        .row-line input[type="range"]::-moz-range-thumb {
            width: 12px; height: 12px; border-radius: 50%; background: #fff;
            border: 2px solid var(--primary); box-shadow: 0 1px 3px rgba(0, 0, 0, .22);
        }

        /* 接口区：.input-group 自带 margin-top:8px，和 row-card 的 gap 叠起来就是双倍留白 */
        .row-card > .input-group { margin-top: 0; }
        /* 模型下拉塞进 .input-group 后会吃到 .input-group button 的红底样式（那就是截图里
           那个红块的真身 —— 自绘按钮也是 button 元素），这里按更高优先级抢回普通控件外观 */
        .input-group .dd { flex: 1 1 auto; min-width: 0; display: block; }
        .input-group .dd-btn {
            width: 100%; height: var(--h-ctl);
            padding: 0 34px 0 12px; font-weight: 400;
            background: var(--bg-sunken);
            border: 1px solid var(--border-ctl);
            color: var(--text-main);
        }
        .input-group .dd-btn:hover { background: var(--bg-card); border-color: var(--text-muted); }

        /* 主按钮：以前 .btn-primary 根本没定义，「保存」掉回浏览器默认灰按钮，
           跟旁边的「清空 Key」不是一套。这里跟 .btn-secondary 同高同圆角，只差主色。 */
        .btn-primary {
            flex: 1; height: var(--h-btn); padding: 0 12px;
            border-radius: var(--radius-ctl); border: 1px solid var(--primary);
            background: var(--primary); color: #fff;
            font: inherit; font-size: var(--fs-body); font-weight: 500;
            text-align: center; cursor: pointer;
            transition: filter .18s;
        }
        .btn-primary:hover { filter: brightness(1.06); }
        .btn-primary:active { filter: brightness(.94); }
</style>

        <div id="hover-zone">
            <div id="ball-stack">
                <div id="theme-ball" title="切换站点明暗（从点击处扩散）">
                    <svg class="ico-moon" viewBox="0 0 24 24"><path d="M20.7 14.6A8.7 8.7 0 0 1 9.4 3.3 9 9 0 1 0 20.7 14.6z"/></svg>
                    <svg class="ico-sun" viewBox="0 0 24 24"><path d="M12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-13.2a1 1 0 0 1 1 1V6a1 1 0 0 1-2 0V4.8a1 1 0 0 1 1-1zm0 16.4a1 1 0 0 1 1 1V20a1 1 0 0 1-2 0v-1.8a1 1 0 0 1 1-1zM4.8 11a1 1 0 0 1 1 1 1 1 0 0 1-1 1H3.8a1 1 0 0 1 0-2h1zm15.4 0a1 1 0 0 1 1 1 1 1 0 0 1-1 1h-1a1 1 0 0 1 0-2h1zM6.4 5a1 1 0 0 1 1.4 0 1 1 0 0 1 0 1.4l-.8.8A1 1 0 0 1 5.6 5.8l.8-.8zm10.4 10.4a1 1 0 0 1 1.4 0 1 1 0 0 1 0 1.4l-.8.8a1 1 0 0 1-1.4-1.4l.8-.8zM17.6 5a1 1 0 0 1 1.4 1.4l-.8.8a1 1 0 0 1-1.4-1.4l.8-.8zM7.2 15.4a1 1 0 0 1 1.4 1.4l-.8.8a1 1 0 0 1-1.4-1.4l.8-.8z"/></svg>
                </div>
                <div id="floating-ball">
                    <svg viewBox="0 0 24 24"><path d="M12 21c-4.5 0-8.5-3-8.5-7.5 0-2.5 1.5-4.5 3-5.5-.5-1-1-2.5-1-4 0-.5.5-1 1-1 1.5 0 3 1.5 3.5 2.5 1-.3 2-.5 3-.5s2 .2 3 .5c.5-1 2-2.5 3.5-2.5.5 0 1 .5 1 1 0 1.5-.5 3-1 4 1.5 1 3 3 3 5.5 0 4.5-4 7.5-8.5 7.5zM8.5 11a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm7 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"/><path d="M19 2l.5 1.5h1.5l-1.2 1 .4 1.5-1.2-1-1.2 1 .4-1.5-1.2-1h1.5z"/></svg>
                </div>
            </div>
        </div>

        <div id="settings-panel">
            <div class="panel-header">
                <h2>PICKCAT Plus 设置</h2>
                <button class="close-btn" id="close-panel">
                    <svg viewBox="0 0 24 24"><path d="M6.225 4.811a1 1 0 0 0-1.414 1.414L10.586 12l-5.775 5.775a1 1 0 1 0 1.414 1.414L12 13.414l5.775 5.775a1 1 0 0 0 1.414-1.414L13.414 12l5.775-5.775a1 1 0 0 0-1.414-1.414L12 10.586 6.225 4.811z"/></svg>
                </button>
            </div>
            
            <div class="panel-body">
                <div class="nav-sidebar">
                    <div class="nav-inner">
                    <div class="nav-item active" data-tab="tab-appearance">
                        <svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0 0 18c1.66 0 3-1.34 3-3 0-.55-.45-1-1-1s-1 .45-1 1c0 .55-.45 1-1 1-3.86 0-7-3.14-7-7s3.14-7 7-7 7 3.14 7 7c0 1.1-.9 2-2 2h-1.5c-1.38 0-2.5 1.12-2.5 2.5S14.62 19 16 19h2c1.66 0 3-1.34 3-3a9 9 0 0 0-9-9z"/></svg>
                        <span class="nav-text">外观设置</span>
                    </div>
                    <div class="nav-item" data-tab="tab-typing">
                        <svg viewBox="0 0 24 24"><path d="M20 5H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 12H4V7h16v10zm-9-2h2V9h-2v6zm-4 0h2v-4H7v4zm8 0h2v-2h-2v2z"/></svg>
                        <span class="nav-text">输入增强</span>
                    </div>
                    <div class="nav-item" data-tab="tab-sitetheme">
                        <svg viewBox="0 0 24 24"><path d="M12 3c-4.97 0-9 3.58-9 8 0 4.42 4.03 8 9 8 1.1 0 2-.9 2-2 0-.5-.2-.95-.5-1.3-.3-.35-.5-.8-.5-1.3 0-1.1.9-2 2-2h1.5c2.49 0 4.5-2.01 4.5-4.5C21 5.02 17.03 3 12 3zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>
                        <span class="nav-text">整站</span>
                    </div>
                    <div class="nav-item" data-tab="tab-workshop">
                        <svg viewBox="0 0 24 24"><path d="M20.5 11H19V7c0-1.1-.9-2-2-2h-4V3.5C13 2.12 11.88 1 10.5 1S8 2.12 8 3.5V5H4c-1.1 0-2 .9-2 2v3.8h1.5c1.49 0 2.7 1.21 2.7 2.7s-1.21 2.7-2.7 2.7H2V20c0 1.1.9 2 2 2h3.8v-1.5c0-1.49 1.21-2.7 2.7-2.7s2.7 1.21 2.7 2.7V22H17c1.1 0 2-.9 2-2v-4h1.5c1.38 0 2.5-1.12 2.5-2.5S21.88 11 20.5 11z"/></svg>
                        <span class="nav-text">创意工坊</span>
                    </div>
                    <div class="nav-item" data-tab="tab-ai">
                        <svg viewBox="0 0 24 24"><path d="M12 2l1.9 5.1L19 9l-5.1 1.9L12 16l-1.9-5.1L5 9l5.1-1.9L12 2zm6.5 11l.95 2.55L22 16.5l-2.55.95L18.5 20l-.95-2.55L15 16.5l2.55-.95L18.5 13zM5.5 14l.8 2.2L8.5 17l-2.2.8L5.5 20l-.8-2.2L2.5 17l2.2-.8L5.5 14z"/></svg>
                        <span class="nav-text">AI 助手</span>
                    </div>
                    <div class="nav-item" data-tab="tab-link">
                        <svg viewBox="0 0 24 24"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>
                        <span class="nav-text">联动</span>
                    </div>
                    <div class="nav-item" data-tab="tab-about">
                        <svg viewBox="0 0 24 24"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>
                        <span class="nav-text">关于</span>
                    </div>
                    </div>
                </div>

                <div class="content-area">
                    <div class="tab-content active" id="tab-appearance">
                        <div class="section-title">自定义背景图</div>
                        <div class="row-card" style="flex-direction: column; align-items: stretch;">
                            <div class="input-group">
                                <input type="text" id="bgInput" placeholder="图片直链 / 站内图片 ID / ![图片ID] ...">
                                <button id="saveBgBtn">保存</button>
                            </div>
                            <div style="display:flex; gap:8px; margin-top:8px;">
                                <input type="file" id="bgFileUpload" accept="image/*">
                                <button id="uploadBgBtn" class="btn-secondary">📁 上传本地图片</button>
                                <button id="clearBgBtn" class="btn-danger">🗑️ 恢复默认</button>
                            </div>
                        </div>

                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">开启背景遮罩</div>
                                <div class="row-desc">保护文字清晰度，背景变暗</div>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="maskToggle">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>


                        <div class="section-title" style="margin-top: 12px;">站点 Logo</div>
                        <div class="row-card" style="flex-direction: column; align-items: stretch;">
                            <div class="input-group">
                                <input type="text" id="logoInput" placeholder="图片直链 / 站内图片 ID / ![图片ID] ...">
                                <button id="saveLogoBtn">保存</button>
                            </div>
                            <div style="display:flex; gap:8px; margin-top:8px;">
                                <input type="file" id="logoFileUpload" accept="image/*">
                                <button id="uploadLogoBtn" class="btn-secondary">📁 上传本地图片</button>
                                <button id="clearLogoBtn" class="btn-danger">🗑️ 恢复默认</button>
                            </div>
                        </div>

                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">替换左上角 PICKCAT logo</div>
                                <div class="row-desc">支持站内图床（<code>/api/v1/files/图片ID</code>，也可以只贴那串 ID）、任意 https 直链，或上传本地图片。几秒内生效；恢复默认即还原</div>
                                <div class="row-credit">🪐 由社区衍生版 Pickcat Plus Pro 提供 · 作者 <b>Helen.S</b>（@Helencpu）</div>
                            </div>
                        </div>


                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">明暗分别设置</div>
                                <div class="row-desc">站点亮/暗是两张 logo。打开后可以各传一张；只传一张时两边都用它</div>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="logoSplitToggle">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>

                        <div id="logoSplitArea" style="display: none; flex-direction: column; gap: 10px;">
                            <div class="row-card" style="flex-direction: column; align-items: stretch;">
                                <div class="row-title" style="margin-bottom: 8px;">☀️ 亮色模式</div>
                                <div class="input-group" style="margin-bottom: 8px;">
                                    <input type="text" id="logoLightInput" placeholder="图片 ID / ![图片ID] / 直链...">
                                    <button id="saveLogoLightBtn">保存</button>
                                </div>
                                <div style="display:flex; gap:8px; align-items:center;">
                                    <input type="file" id="logoLightFile" accept="image/*">
                                    <button id="uploadLogoLightBtn" class="btn-secondary">📁 上传</button>
                                    <button id="clearLogoLightBtn" class="btn-danger">🗑️ 清除</button>
                                </div>
                                <div class="row-desc" id="logoLightState" style="margin-top: 6px;">未设置</div>
                            </div>
                            <div class="row-card" style="flex-direction: column; align-items: stretch;">
                                <div class="row-title" style="margin-bottom: 8px;">🌙 暗色模式</div>
                                <div class="input-group" style="margin-bottom: 8px;">
                                    <input type="text" id="logoDarkInput" placeholder="图片 ID / ![图片ID] / 直链...">
                                    <button id="saveLogoDarkBtn">保存</button>
                                </div>
                                <div style="display:flex; gap:8px; align-items:center;">
                                    <input type="file" id="logoDarkFile" accept="image/*">
                                    <button id="uploadLogoDarkBtn" class="btn-secondary">📁 上传</button>
                                    <button id="clearLogoDarkBtn" class="btn-danger">🗑️ 清除</button>
                                </div>
                                <div class="row-desc" id="logoDarkState" style="margin-top: 6px;">未设置</div>
                            </div>
                        </div>

                        <div class="section-title" style="margin-top: 12px;">个性化组件</div>
                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">隐藏站点装饰图</div>
                                <div class="row-desc">干掉站点自带的装饰插画（发帖页顶部那条等）</div>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="hideCatToggle">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>

                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">创作快捷入口</div>
                                <div class="row-desc">在创作栏追加编辑器入口，关掉即消失</div>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="kitten4Toggle">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div id="shortcut-settings-area" class="disabled-area" style="display: flex; flex-direction: column; gap: 12px;">
                            <div class="row-card" style="flex-direction: column; align-items: stretch;">
                                <div class="row-title">编辑器顺序与显示</div>
                                <div class="row-desc">拖动手柄或点上下箭头调整先后；关掉就不再出现在创作栏，站点自带的和自己加的都在这里管</div>
                                <div class="ed-list" id="editorList"></div>
                                <div class="row-desc" id="editorHint" style="margin-top: 8px;">打开首页的创作栏后回到这里，站点自带的入口会列出来</div>
                                <div class="sr-only" id="editorLive" aria-live="polite"></div>
                            </div>
                            <div class="row-card" style="flex-direction: column; align-items: stretch;">
                                <div class="row-title">自定义创作入口</div>
                                <div class="row-desc">名称、链接、简介，图标可选；加完会出现在上面的列表里，可以继续排序</div>
                                <div class="input-group">
                                    <input type="text" id="newLinkTitle" placeholder="名称，如 我的工坊" maxlength="24">
                                    <input type="text" id="newLinkUrl" placeholder="https://…">
                                </div>
                                <div class="input-group">
                                    <input type="text" id="newLinkDesc" placeholder="简介（可选，一句话）" maxlength="60">
                                </div>
                                <div class="input-group">
                                    <button id="pickLinkIconBtn" class="btn-secondary">选择图标（可选）</button>
                                    <button id="addLinkBtn">添加</button>
                                </div>
                                <input type="file" id="linkIconFile" accept="image/*">
                                <input type="file" id="editorIconFile" accept="image/*">
                                <div class="row-desc" id="linkIconState" style="margin-top: 6px;">未选择图标，默认用扩展图标</div>
                            </div>
                        </div>
                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">倒反天罡：分区改列表</div>
                                <div class="row-desc">让方块分区变成横条</div>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="categoryListToggle">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">倒反天罡：创作改网格</div>
                                <div class="row-desc">让编辑器列表变成方块</div>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="creationGridToggle">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>

                        <div class="section-title" style="margin-top: 12px;">鼠标指针</div>
                        <div class="cursor-grid" id="cursorGrid">
                            <div class="cursor-item" data-val="default">默认</div>
                            <div class="cursor-item" data-val="style1">款式1</div>
                            <div class="cursor-item" data-val="style2">款式2</div>
                            <div class="cursor-item" data-val="style3">款式3</div>
                            <div class="cursor-item" data-val="style6">万圣</div>
                            <div class="cursor-item" data-val="custom">✨ 自定义</div>
                        </div>
                        <input type="file" id="customCursorFile" accept="image/png">
                    </div>

                    <div class="tab-content" id="tab-typing">
                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">可视化编辑器（富文本）</div>
                                <div class="row-desc">帖子编辑页把 Markdown 输入框换成类 Word 的富文本编辑器</div>
                                <div class="row-credit">⚡ 由 <a href="https://github.com/GrantPome/PickScribe" target="_blank" rel="noopener">PickScribe</a> 提供支持 · 原作者 <b>Grant</b>（@GrantPome）</div>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="editorToggle">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div class="row-card">
                            <div class="row-info">
                                <div class="row-title">启用自动加后缀</div>
                            </div>
                            <label class="toggle-switch">
                                <input type="checkbox" id="suffixEnableToggle">
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        
                        <div id="suffix-settings-area" style="display: flex; flex-direction: column; gap: 12px;">
                            <div class="row-card" style="flex-direction: column; align-items: stretch;">
                                <div class="row-title">当前后缀列表</div>
                                <div class="suffix-list" id="suffixList"></div>
                                <div class="input-group">
                                    <input type="text" id="newSuffixInput" placeholder="输入新后缀 (如: 喵~)">
                                    <button id="addSuffixBtn">添加</button>
                                </div>
                            </div>

                            <div class="row-card">
                                <div class="row-info">
                                    <div class="row-title">加后缀模式</div>
                                </div>
                                <select id="suffixMode" style="padding:6px; border-radius:6px; border:1px solid var(--border); background:var(--bg-card); color:var(--text-main);">
                                    <option value="line">按行加 (换行时)</option>
                                    <option value="sentence">按句加 (标点前)</option>
                                </select>
                            </div>

                            <div class="row-card">
                                <div class="row-info">
                                    <div class="row-title">随机选一个</div>
                                </div>
                                <label class="toggle-switch">
                                    <input type="checkbox" id="randomToggle">
                                    <span class="toggle-slider"></span>
                                </label>
                            </div>

                            <div class="row-card">
                                <div class="row-info">
                                    <div class="row-title">操作提示</div>
                                    <div class="row-desc">加喵完成后在右下角提示一次，10 秒内不重复弹</div>
                                </div>
                                <label class="toggle-switch">
                                    <input type="checkbox" id="toastToggle">
                                    <span class="toggle-slider"></span>
                                </label>
                            </div>
                        </div>
                    </div>

                    <div class="tab-content" id="tab-workshop">
                        <div class="ws-installed-head">
                            <button class="ws-btn primary" id="wsOpenFull" style="width:100%; padding:11px 14px;">🧩 打开创意工坊（整页）</button>
                            <div class="ws-installed-tip">这里只管你已经装过的东西：改设置、停用、卸载。想装新的，去工坊逛。</div>
                            <button class="ws-btn primary" id="wsUpdateAll" type="button" style="display:none; width:100%; margin-top:10px;">更新全部</button>
                        </div>
                        <div class="ws-top" style="display:none">
                            <input type="text" class="ws-search" id="wsSearch" placeholder="搜索主题 / 插件 / 作者…">
                            <button class="ws-btn" id="wsRefresh" title="从 jsDelivr 重新拉取社区清单"
                                style="flex:0 0 auto; white-space:nowrap; padding:8px 10px; font-size:12px;">🌐 同步</button>
                        </div>
                        <div class="ws-status">
                            <span id="wsStatusText">已安装 0 个 · 运行中 0 个</span>
                            <div class="ws-tools">
                                <button class="ws-btn" id="wsDevMode" type="button"
                                    title="开发者模式：从本机选一个 .js 插件载入测试。代码只存在本机，不会上传到任何地方">开发者模式</button>
                                <button class="ws-btn" id="wsSafeMode" type="button"
                                    title="应急逃生：一键停用所有插件、摘掉主题皮肤，页面回到原生样子。安装状态不变，再点一次就恢复">应急逃生</button>
                            </div>
                        </div>
                        <div class="ws-dev-bar" id="wsDevBar">
                            <button class="ws-btn primary" id="wsDevPick" type="button">选择 .js 文件…</button>
                            <input type="file" id="wsDevFile" accept=".js,.mjs,text/javascript,application/javascript">
                            <div class="ws-dev-tip">
                                只在本机沙盒里跑，不会上传。文件开头可写注释声明能力：<br>
                                <code>/* @pickcat name: 我的插件 permissions: dom-read, ui-interaction hosts: api.example.com version: 0.0.1 */</code>
                            </div>
                        </div>
                        <div class="ws-chips" id="wsChips" style="display:none">
                            <div class="ws-chip active" data-filter="all">全部</div>
                            <div class="ws-chip" data-filter="theme">个性主题</div>
                            <div class="ws-chip" data-filter="plugin">功能增强</div>
                            <div class="ws-chip" data-filter="ai">AI·第三方</div>
                        </div>
                        <div class="ws-grid" id="wsGrid">
                            <div class="ws-empty">正在加载工坊清单…</div>
                        </div>
                    </div>

                    <div class="tab-content" id="tab-sitetheme"></div>

                    <div class="tab-content" id="tab-ai"></div>

                    <div class="tab-content" id="tab-link">
                        <div class="section-title">联动</div>

                        <div class="row-card link-card">
                            <h3 class="link-title">PickScribe · 开发者接入</h3>
                            <p class="link-status" id="linkStatus">正在找 PickScribe…</p>
                            <div class="link-chips" id="linkChips"></div>
                            <button class="link-btn" id="linkBtn" type="button">了解 PickScribe</button>
                        </div>

                        <p class="link-note">连上之后，读正文 / 读编辑器 / 写编辑器 / 唤起对方助手这些动作都在右下角角色的面板里；「AI 总结用哪边的正文」在「AI 助手」设置里选。</p>
                        <p class="link-note">两个扩展各自独立运行，只通过页面消息互相打招呼，不共享账号、Cookie 或输入内容。读取与写入都由 PickScribe 自己的确认窗把关。</p>
                    </div>

                    <div class="tab-content" id="tab-about">
                        <div class="about-logo">
                            <img class="logo-light" src="${safeGetURL('icons/black_logo_about.png')}" alt="PICKCAT Plus">
                            <img class="logo-dark" src="${safeGetURL('icons/white_logo_about.png')}" alt="PICKCAT Plus">
                        </div>
                        <div class="row-card" style="flex-direction: column; align-items: flex-start; gap: 12px;">
                            <h3 style="margin:0; color:var(--text-main);">PICKCAT Plus v2.99.1 <span style="font-size:11px;font-weight:600;letter-spacing:.04em;padding:1px 6px;border-radius:5px;background:var(--primary-weak,rgba(250,50,45,.12));color:var(--primary);vertical-align:middle;">BETA</span></h3>
                            <div class="update-row">
                                <span id="updateStatus" class="update-status">检查中…</span>
                                <button id="updateBtn" class="update-btn" type="button">检查更新</button>
                            </div>
                            <div class="dev-row">
                                <div class="dev-row-info">
                                    <div class="dev-row-title">开发者模式</div>
                                    <div class="dev-row-desc">在控制台输出详细信息，排查问题时再开</div>
                                </div>
                                <label class="toggle-switch">
                                    <input type="checkbox" id="devModeToggle">
                                    <span class="toggle-slider"></span>
                                </label>
                            </div>
                            <p style="margin:0; font-size:13px; color:var(--text-muted); line-height:1.6;">
                                一个由社区开发者手搓的非官方 PICKCAT 增强插件。<br>
                                旨在提供更顺手、更沉浸的社区体验。
                            </p>
                            <div style="display:flex; flex-direction:column; gap:6px;">
                                <a href="https://github.com/lszh2012/Pickcat-Plus" target="_blank" rel="noopener" style="color:var(--primary); font-size:13px; text-decoration:none;">👉 访问 GitHub 仓库</a>
                                <a href="https://pickcat.dao3.fun/profile/01a0d3af-d524-7801-a9df-dea9be93072a" target="_blank" rel="noopener" style="color:var(--primary); font-size:13px; text-decoration:none;">🐾 我的 PICKCAT 主页</a>
                                <button id="onboardReplay" type="button" style="align-self:flex-start; background:none; border:none; padding:0; color:var(--primary); font-size:13px; cursor:pointer;">🎓 再看一次新手引导</button>
                                <button id="openUi2" type="button" style="align-self:flex-start; background:none; border:none; padding:0; color:var(--primary); font-size:13px; cursor:pointer;">🎛 打开新版设置面板（实验）</button>
                            </div>
                            <div style="margin-top:16px; width:100%; display:flex; gap:8px;">
                                <button id="resetAllBtn" style="flex:1; padding:10px; background:#ef4444; color:white; border:none; border-radius:8px; cursor:pointer; font:inherit;">🔄 重置所有设置</button>
                                <button id="resetCancelBtn" style="display:none; padding:10px 14px; background:transparent; color:var(--text-muted); border:1px solid var(--border); border-radius:8px; cursor:pointer; font:inherit;">取消</button>
                            </div>
                        </div>

                        <div class="row-card about-contrib">
                            <h3 class="about-contrib-title">🐾 贡献者</h3>
                            <p class="about-contrib-sub">没有他们，这个扩展会少一大半东西。</p>
                            <ul class="about-contrib-list">
                                <li>
                                    <b>Grant</b>（石榴 · <a class="about-link" href="https://github.com/GrantPome" target="_blank" rel="noopener">@GrantPome</a>）
                                    <span>PickScribe 的作者。本扩展的「可视化编辑器」源自他的项目，裁剪后内置。</span>
                                </li>
                                <li>
                                    <b>Helen.S</b>（<a class="about-link" href="https://github.com/Helencpu" target="_blank" rel="noopener">@Helencpu</a>）
                                    <span>「万圣夜惊魂」主题作者；蛛网装饰件的形态也来自她的实现。</span>
                                </li>
                                <li>
                                    <b>Bli-Hus × Xuzho</b>
                                    <span>类 WinUI 的社区概念设计，工坊和面板的视觉方向参考了这份设计。</span>
                                </li>
                                <li>
                                    <b>lszh2012</b>（<a class="about-link" href="https://github.com/lszh2012" target="_blank" rel="noopener">@lszh2012</a>）
                                    <span>扩展本体、创意工坊与工具链；「加喵」源自同为本人开发的 pickcat-miao。</span>
                                </li>
                            </ul>
                            <p class="about-contrib-foot">想把自己写进来？欢迎来 GitHub 投稿主题或插件喵～</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    const floatingBall = shadow.getElementById('floating-ball');
    const themeBall = shadow.getElementById('theme-ball');
    const panel = shadow.getElementById('settings-panel');
    const closeBtn = shadow.getElementById('close-panel');
    const hoverZone = shadow.getElementById('hover-zone');
    
    /* ---------- 悬浮球：可拖动 + 位置记忆 ---------- */
    const BALL_KEY = 'pickcatBallPos';
    const BALL_SIZE = 50;
    const BALL_STACK_H = 108;   /* 两个球 50 + 8 间距 + 50 */
    const BALL_GAP = 8;
    let ballPos = null;
    let dragState = null;

    function clampBall(x, y) {
        const maxX = Math.max(BALL_GAP, window.innerWidth - BALL_SIZE - BALL_GAP);
        const maxY = Math.max(BALL_GAP, window.innerHeight - BALL_STACK_H - BALL_GAP);
        return {
            x: Math.min(Math.max(BALL_GAP, Number(x) || 0), maxX),
            y: Math.min(Math.max(BALL_GAP, Number(y) || 0), maxY)
        };
    }

    function updatePanelSide() {
        const cx = (ballPos ? ballPos.x : window.innerWidth) + BALL_SIZE / 2;
        panel.classList.toggle('panel-left', cx < window.innerWidth / 2);
    }

    function applyBallPos(p) {
        hoverZone.style.left = p.x + 'px';
        hoverZone.style.top = p.y + 'px';
        hoverZone.style.right = 'auto';
        /* 不要写 transform：贴边三态的位移就靠 CSS 的 --ball-tuck */
        hoverZone.style.transform = '';
        updatePanelSide();
        setBallSide(p.x + BALL_SIZE / 2 < window.innerWidth / 2 ? 'left' : 'right');
    }

    /* ---------- 贴边三态：隐藏 → 靠近露一半 → 悬停全显 ---------- */
    let ballState = 'tucked';

    function setBallSide(side) {
        if (hoverZone.dataset.side !== side) hoverZone.dataset.side = side;
    }

    function setBallState(next) {
        if (dragState) next = 'open';
        if (ballState === next) return;
        ballState = next;
        hoverZone.dataset.state = next;
    }

    /* 用指针到球的距离判三态：比在边上铺一条隐形感应条更稳，
       球被拖到任意位置都成立，也不会挡住页面本身的边角点击。
       这里不用 rAF —— 页面在后台或掉帧时 rAF 会被节流，球就不跟随了；
       改成「时间戳节流」，每 40ms 最多量一次 rect，开销可以忽略。 */
    let ballLastPointer = null;
    let ballLastEval = 0;

    function evalBallProximity() {
        if (dragState) { setBallState('open'); return; }
        const pt = ballLastPointer;
        if (!pt) return;
        const r = hoverZone.getBoundingClientRect();
        /* 矩形外扩后的距离：0 表示落在球里 */
        const dx = Math.max(r.left - pt.x, 0, pt.x - r.right);
        const dy = Math.max(r.top - pt.y, 0, pt.y - r.bottom);
        const d = Math.hypot(dx, dy);
        if (d <= 6) setBallState('open');
        else if (d <= 90) setBallState('peek');
        else setBallState('tucked');
    }

    window.addEventListener('pointermove', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;   // 触屏没有「悬停」，别乱跳
        ballLastPointer = { x: e.clientX, y: e.clientY };
        const now = Date.now();
        if (now - ballLastEval < 40) return;
        ballLastEval = now;
        evalBallProximity();
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
        ballLastPointer = null;
        setBallState('tucked');
    });
    window.addEventListener('blur', function () { setBallState('tucked'); });
    /* 面板一开就把球收起来（原来靠 display:none，现在改成让位） */
    hoverZone.dataset.state = 'tucked';

    function defaultBallPos() {
        return clampBall(window.innerWidth - BALL_SIZE - BALL_GAP, window.innerHeight / 2 - BALL_STACK_H / 2);
    }

    function openPanel() {
        updatePanelSide();
        panel.classList.add('open');
        hoverZone.style.display = 'none';
    }

    /* 默认走新版面板（ui/panel.js）；用户把「使用新版设置面板」关掉、
       或者新版脚本没加载时，回退旧面板。 */
    let uiV2On = true;
    try {
        chrome.storage.local.get(['pickcat_ui_v2'], function (res) {
            if (res && res.pickcat_ui_v2 === false) uiV2On = false;
        });
        chrome.storage.onChanged.addListener(function (ch, area) {
            if (area === 'local' && ch && ch.pickcat_ui_v2) uiV2On = ch.pickcat_ui_v2.newValue !== false;
        });
    } catch (e) {}

    function openSettingsEntry() {
        if (uiV2On && window.PC && typeof window.PC.openPanel === 'function') {
            try {
                window.PC.openPanel();
                return;
            } catch (e) {
                console.warn('[pickcat] 新版设置面板打不开，回退旧面板：' + ((e && e.message) || e));
            }
        }
        openPanel();
    }

    /* ---------- 站点明暗切换：View Transition 圆形扩散（照 Bewly 的做法） ---------- */
    function siteDarkNow() {
        const h = document.documentElement;
        if (!h) return false;
        const c = (h.className || '').toLowerCase();
        if (/(^|\s)dark(\s|$)/.test(c)) return true;
        if (/(^|\s)light(\s|$)/.test(c)) return false;
        const dt = (h.getAttribute('data-theme') || '').toLowerCase();
        if (dt === 'dark') return true;
        if (dt === 'light') return false;
        try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
    }

    function setSiteThemeClass(dark) {
        const h = document.documentElement;
        if (!h) return;
        const next = dark ? 'dark' : 'light';
        const rest = (h.className || '').split(/\s+/).filter(function (c) { return c && c !== 'dark' && c !== 'light'; });
        rest.push(next);
        h.className = rest.join(' ');
        /* 站点自己的切换按钮也认这个键，刷新后不会丢 */
        try { localStorage.setItem('pickcat-theme', next); } catch (e) {}
    }

    function syncThemeBallIcon() {
        if (!themeBall) return;
        themeBall.setAttribute('title', siteDarkNow() ? '切换到亮色' : '切换到深色');
    }

    /* 切换期间必须把过渡关掉：否则页面上所有 `transition: background .3s` 会跟着慢慢变色，
       跟圆形扩散打架。影子根不吃 document 的样式，得往每个 shadowRoot 各插一份。 */
    function killTransitionsIn(root) {
        try {
            const st = document.createElement('style');
            /* 只关过渡，别动 animation-duration：
               带 !important 的 animation-duration 会把视图过渡的伪元素动画一起压成 0.001s，
               表现就是「没有渐变、直接闪」——上一版就是这么翻车的。 */
            st.textContent = '*,*::before,*::after{transition:none !important}';
            (root === document ? document.head : root).appendChild(st);
            return st;
        } catch (e) { return null; }
    }

    /* 站点自己的色板对象在主世界（@nuxtjs/color-mode 的 $colorMode）。
       content script 跑在隔离世界，碰不到页面 JS 挂在 DOM 上的扩展属性，
       所以改由 page/theme-main.js（world: "MAIN"）代劳，这里只发消息等回执。 */
    let themeReqSeq = 0;
    /* 正在做视图过渡时别再开第二个：两个 startViewTransition 叠加会把快照拍花 */
    let themeVtBusy = false;

    function askPageTheme(dark) {
        return new Promise(function (res) {
            const id = 't' + (++themeReqSeq) + '_' + Date.now();
            let done = false;
            const finish = function (ok) {
                if (done) return;
                done = true;
                try { window.removeEventListener('message', onMsg); } catch (e) {}
                res(!!ok);
            };
            const onMsg = function (ev) {
                if (ev.source && ev.source !== window) return;
                const d = ev.data;
                if (!d || d.__pickcatThemeReply !== 1 || d.id !== id) return;
                finish(d.ok);
            };
            try { window.addEventListener('message', onMsg, false); } catch (e) {}
            try {
                window.postMessage({ __pickcatTheme: 1, id: id, want: dark ? 'dark' : 'light' }, '*');
            } catch (e) { finish(false); return; }
            /* 主世界没装（老版本浏览器 / 桥没加载）时不要干等 */
            setTimeout(function () { finish(false); }, 1200);
        });
    }

    function flipSiteTheme(ev) {
        const dark = !siteDarkNow();
        const x = ev && typeof ev.clientX === 'number' ? ev.clientX : window.innerWidth / 2;
        const y = ev && typeof ev.clientY === 'number' ? ev.clientY : window.innerHeight / 2;

        let reduce = false;
        try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

        const apply = function () {
            return askPageTheme(dark).then(function (ok) {
                if (!ok) setSiteThemeClass(dark);   // 主世界桥没响应，退回改类
                syncThemeBallIcon();
            });
        };

        if (!document.startViewTransition || reduce) { apply(); return; }

        /* 连着点两下时，第二下直接切完，别让两个过渡互相打架 */
        if (themeVtBusy) { apply(); return; }
        themeVtBusy = true;

        const kill = [killTransitionsIn(document)];
        [shadow, document.getElementById('pickcat-pet-host'), document.getElementById('pickcat-panel-host')]
            .forEach(function (host) {
                if (host && host.shadowRoot) kill.push(killTransitionsIn(host.shadowRoot));
            });

        /* 关键一：把浏览器默认的交叉淡入淡出关掉。不关的话两个整页快照会在圆形裁剪下面
           互相叠加，看起来就是一层糊掉的重影（这是“不流畅”的主要来源）。
           关键二：扩展自己的两块 UI 单独命名，走独立的短淡入淡出，
           不至于被冻在旧配色里整整半秒再“啪”一下变。 */
        const vtFix = document.createElement('style');
        vtFix.textContent =
            '::view-transition-old(root),::view-transition-new(root)' +
            '{animation:none;mix-blend-mode:normal}' +
            '::view-transition-group(pickcat-ui),::view-transition-group(pickcat-pet){animation-duration:.18s}';
        try { document.head.appendChild(vtFix); } catch (e) {}

        const named = [];
        [['pickcat-ui', document.getElementById('pickcat-settings-host')],
         ['pickcat-pet', document.getElementById('pickcat-pet-host')]].forEach(function (pair) {
            if (!pair[1]) return;
            try {
                pair[1].style.setProperty('view-transition-name', pair[0]);
                named.push(pair[1]);
            } catch (e) {}
        });

        /* 等 <html> 的类真的变了再让浏览器拍「新画面」：
           站点的 color-mode 是异步应用类的，直接同步返回会出现「旧画面 → 旧画面」的空动画。 */
        const waitTheme = function () {
            const want = dark ? 'dark' : 'light';
            const re = new RegExp('(^|\\s)' + want + '(\\s|$)');
            const hit = function () { return re.test(document.documentElement.className || ''); };
            return new Promise(function (res) {
                let done = false;
                const finish = function () { if (!done) { done = true; try { mo.disconnect(); } catch (e) {} res(); } };
                const mo = new MutationObserver(function () { if (hit()) finish(); });
                try { mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
                if (hit()) finish();
                setTimeout(finish, 180);
            });
        };

        const cleanup = function () {
            themeVtBusy = false;
            try { vtFix.remove(); } catch (e) {}
            named.forEach(function (el) { try { el.style.removeProperty('view-transition-name'); } catch (e) {} });
            kill.forEach(function (s) { try { if (s) s.remove(); } catch (e) {} });
        };

        const vt = document.startViewTransition(function () {
            return apply().then(waitTheme);
        });
        try {
            /* 默认交叉淡入淡出已经被上面的 CSS 关掉了，所以这里的圆形裁剪就是唯一的动画。
               两个方向都裁「新画面」：View Transition 里 ::view-transition-new 默认叠在 old 之上，
               裁 old 是看不见的（它被 new 盖住）——上一版暗转亮没效果就是这个原因。 */
            vt.ready.then(function () {
                const r = Math.hypot(
                    Math.max(x, window.innerWidth - x),
                    Math.max(y, window.innerHeight - y)
                );
                const at = ' at ' + x + 'px ' + y + 'px';
                document.documentElement.animate(
                    { clipPath: ['circle(0px' + at + ')', 'circle(' + r + 'px' + at + ')'] },
                    {
                        duration: 460,
                        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
                        fill: 'both',
                        pseudoElement: '::view-transition-new(root)'
                    }
                );
            }).catch(function () {});
            vt.finished.then(cleanup).catch(cleanup);
            /* finished 在某些情况下（页面不可见、被新过渡顶掉）可能不触发，兜底复位 */
            setTimeout(function () { if (themeVtBusy) cleanup(); }, 1600);
        } catch (e) {
            cleanup();
        }
    }


    if (themeBall) {
        themeBall.addEventListener('click', flipSiteTheme);
        syncThemeBallIcon();
    }

    /* 给「新手引导」（另一个 content script，同一隔离环境共享 window）留的桥 */
    try {
        window.__pickcatUi = {
            isOpen: function () { return !!(panel && panel.classList.contains('open')); },
            openPanel: function () {
                try { if (!panel.classList.contains('open')) openPanel(); } catch (e) {}
            },
            openTab: function (tabId) {
                try {
                    if (!panel.classList.contains('open')) openPanel();
                    const nav = shadow.querySelector('.nav-item[data-tab="' + tabId + '"]');
                    if (nav && !nav.classList.contains('active')) nav.click();
                } catch (e) {}
            }
        };
    } catch (e) {}

    /* 给「首页右侧胶囊」（dock.js，同一隔离环境共享 window）留的桥 */
    try {
        window.__pickcatDock = {
            toggleTheme: function () { try { flipSiteTheme(null); } catch (e) {} },
            openSettings: function () {
                try {
                    if (window.PC && typeof window.PC.openPanel === 'function' && uiV2On !== false) window.PC.openPanel();
                    else openPanel();
                } catch (e) {}
            }
        };
    } catch (e) {}

    hoverZone.addEventListener('pointerdown', (e) => {
        /* 明暗球是独立按钮，别让它启动拖拽 */
        if (e.target && e.target.closest && e.target.closest('#theme-ball')) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const rect = hoverZone.getBoundingClientRect();
        dragState = {
            id: e.pointerId,
            offX: e.clientX - rect.left,
            offY: e.clientY - rect.top,
            startX: e.clientX,
            startY: e.clientY,
            moved: false
        };
        try { hoverZone.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
        e.preventDefault();
    });

    // 移动/抬起挂在 window 上：即使指针飞快跑出球外（甚至没拿到 capture）也不会掉
    window.addEventListener('pointermove', (e) => {
        if (!dragState || dragState.id !== e.pointerId) return;
        if (!dragState.moved) {
            if (Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) < 4) return;
            dragState.moved = true;
            hoverZone.classList.add('dragging');
        }
        ballPos = clampBall(e.clientX - dragState.offX, e.clientY - dragState.offY);
        applyBallPos(ballPos);
    });

    function endDrag(e) {
        if (!dragState || dragState.id !== e.pointerId) return;
        const moved = dragState.moved;
        dragState = null;
        hoverZone.classList.remove('dragging');
        try { hoverZone.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }

        // 没拖动 = 点击，开面板
        if (!moved) {
            openSettingsEntry();
            return;
        }
        // 松手时贴近左右边缘就吸住，避免球半挂在屏幕外
        if (ballPos) {
            if (ballPos.x <= 40) ballPos.x = BALL_GAP;
            else if (ballPos.x >= window.innerWidth - BALL_SIZE - 40) ballPos.x = window.innerWidth - BALL_SIZE - BALL_GAP;
            if (ballPos.y <= 40) ballPos.y = BALL_GAP;
            else if (ballPos.y >= window.innerHeight - BALL_STACK_H - 40) ballPos.y = window.innerHeight - BALL_STACK_H - BALL_GAP;
            ballPos = clampBall(ballPos.x, ballPos.y);
            applyBallPos(ballPos);
            try { chrome.storage.local.set({ [BALL_KEY]: ballPos }); } catch (err) { /* 忽略 */ }
        }
    }

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    window.addEventListener('resize', () => {
        if (!ballPos) return;
        ballPos = clampBall(ballPos.x, ballPos.y);
        applyBallPos(ballPos);
    });

    // 恢复上次拖到的位置；第一次用就贴右边中间（和以前一样的位置）
    try {
        chrome.storage.local.get([BALL_KEY], (res) => {
            if (dragState) return; // 用户已经开始拖了，别用旧坐标覆盖
            const saved = res && res[BALL_KEY];
            ballPos = (saved && typeof saved.x === 'number' && typeof saved.y === 'number')
                ? clampBall(saved.x, saved.y)
                : defaultBallPos();
            applyBallPos(ballPos);
        });
    } catch (err) {
        ballPos = defaultBallPos();
        applyBallPos(ballPos);
    }

    closeBtn.addEventListener('click', () => {
        panel.classList.remove('open');
        setTimeout(() => { hoverZone.style.display = 'flex'; }, 300); 
    });

    /* 新版设置面板（ui/panel.js）用：写存储 + 立刻重跑一遍应用逻辑。
       只做「落盘 + 重新应用」，不暴露任何内部函数，面板坏了也不影响主程序。 */
    try {
        window.__pickcatHost = {
            apply: function (patch, done) {
                try {
                    chrome.storage.local.set(patch, function () {
                        try { loadAllConfigs(done); } catch (e) { if (done) done(); }
                    });
                } catch (e) {
                    if (done) done();
                }
            },
            refresh: function (done) {
                try { loadAllConfigs(done); } catch (e) { if (done) done(); }
            },
            /* 打开整页工坊：只能让 background 开标签页，内容脚本直接开会被拦 */
            openWorkshop: function () {
                try {
                    chrome.runtime.sendMessage({ type: 'pickcat-open', payload: { page: 'workshop' } });
                } catch (e) {}
            },
            /* 回退通道：打开旧版面板并切到指定 tab */
            openOldPanel: function (tabId) {
                try {
                    if (window.__pickcatUi) window.__pickcatUi.openTab(tabId || 'tab-appearance');
                } catch (e) {}
            },
            /* AI 配置：面板写部分字段，这里合并进当前值再应用（会落盘 + 重挂角色） */
            setAiCfg: function (patch) {
                try {
                    aiApplyCfg(Object.assign({}, aiCfg, patch || {}));
                } catch (e) {}
            },
            /* ---- 创意工坊：已装列表与操作，供新版面板直接管理 ---- */
            wsList: function () {
                try {
                    return catalog.filter(function (i) {
                        return !i.hidden && isInstalled(i.id);
                    }).map(function (i) {
                        const rec = state.installed[i.id] || {};
                        return {
                            id: i.id,
                            name: i.name || i.id,
                            type: i.type || 'plugin',
                            emoji: i.emoji || '',
                            icon: i.icon || '',
                            version: rec.version || i.version || '',
                            enabled: rec.enabled !== false,
                            hasSettings: !!(i.settings && i.settings.length),
                            community: i.source === 'community',
                            desc: i.desc || ''
                        };
                    });
                } catch (e) {
                    return [];
                }
            },
            wsToggle: function (id) {
                try { togglePlugin(id); } catch (e) {}
            },
            wsUninstall: function (id) {
                try { uninstall(id); } catch (e) {}
            },
            wsOpenItemSettings: function (id) {
                try { openPluginPage(id); } catch (e) {}
            },
            wsSafeMode: function (on) {
                try { setSafeMode(!!on); } catch (e) {}
            },
            wsSafeModeOn: function () {
                try { return !!state.safeMode; } catch (e) { return false; }
            },
            wsSync: function () {
                try { refreshCommunity(); } catch (e) {}
            },
            wsCheckUpdate: function () {
                return checkUpdate(true).then(function () {
                    try {
                        return { latest: latestVersion || '', current: localVersion() };
                    } catch (e) {
                        return { latest: '', current: '' };
                    }
                });
            },
            wsResetAll: function (done) {
                try {
                    chrome.storage.local.get(null, function (items) {
                        const keys = Object.keys(items || {}).filter(function (k) { return k.indexOf('pickcat') === 0; });
                        chrome.storage.local.remove(keys, function () {
                            try { loadAllConfigs(); } catch (e) {}
                            if (done) done();
                        });
                    });
                } catch (e) {
                    if (done) done();
                }
            },
            /* ---- 联动：把旧面板的四个动作暴露给新面板 ---- */
            linkAction: function (name) {
                try {
                    if (name === 'post.context') linkApiDoContext();
                    else if (name === 'editor.read') linkApiDoReadEditor();
                    else if (name === 'editor.write') linkApiDoWrite();
                    else if (name === 'post.summarize') linkApiDoSummarize();
                } catch (e) {}
            },
            /* 新版面板右侧胶囊用：切站点明暗（走扩散动画） */
            toggleSiteTheme: function () {
                try { flipSiteTheme(null); } catch (e) {}
            },
            /* PickScribe 开放接口的快照，供新版面板「联动」页展示 */
            linkStatus: function () {
                try {
                    const info = linkApi && linkApi.info;
                    const page = typeof linkApiPageType === 'function' ? linkApiPageType() : 'unknown';
                    return {
                        ready: !!(linkApi && linkApi.ready),
                        version: (info && info.version) || '',
                        page: page,
                        permissions: (info && info.perms) || {},
                        actions: (info && info.actions) || []
                    };
                } catch (e) {
                    return null;
                }
            }
        };
    } catch (e) {}

    /* 新手引导用：把面板关掉（球要重新露出来） */
    try {
        if (window.__pickcatUi) {
            window.__pickcatUi.closePanel = function () {
                try {
                    panel.classList.remove('open');
                    hoverZone.style.display = 'flex';
                } catch (e) {}
            };
        }
    } catch (e) {}

    // 导航用事件委托：插件专属 Tab 是运行时插进来的，不能一次性绑定
    const navBox = shadow.querySelector('.nav-inner') || shadow.querySelector('.nav-sidebar');
    if (navBox) {
        navBox.addEventListener('click', (ev) => {
            const item = ev.target.closest ? ev.target.closest('.nav-item') : null;
            if (!item || !item.dataset.tab) return;
            const pane = shadow.getElementById(item.dataset.tab);
            if (!pane) return;
            shadow.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('active'));
            shadow.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
            item.classList.add('active');
            pane.classList.add('active');
            if (item.dataset.tab === 'tab-workshop') {
                try { Workshop.onTabOpen(); } catch (e) { /* 工坊尚未挂载时忽略 */ }
            } else if (item.dataset.tab.indexOf('tab-plug-') === 0) {
                try { Workshop.onPluginTab(item.dataset.tab.slice('tab-plug-'.length)); } catch (e) { /* ignore */ }
            }
        });
    }

    const bgInput = shadow.getElementById('bgInput');
    const saveBgBtn = shadow.getElementById('saveBgBtn');
    const bgFileUpload = shadow.getElementById('bgFileUpload');
    const uploadBgBtn = shadow.getElementById('uploadBgBtn');
    const clearBgBtn = shadow.getElementById('clearBgBtn');
    const logoInput = shadow.getElementById('logoInput');
    const saveLogoBtn = shadow.getElementById('saveLogoBtn');
    const logoFileUpload = shadow.getElementById('logoFileUpload');
    const uploadLogoBtn = shadow.getElementById('uploadLogoBtn');
    const clearLogoBtn = shadow.getElementById('clearLogoBtn');
    const logoSplitToggle = shadow.getElementById('logoSplitToggle');
    const logoSplitArea = shadow.getElementById('logoSplitArea');
    const logoLightFile = shadow.getElementById('logoLightFile');
    const uploadLogoLightBtn = shadow.getElementById('uploadLogoLightBtn');
    const clearLogoLightBtn = shadow.getElementById('clearLogoLightBtn');
    const logoDarkFile = shadow.getElementById('logoDarkFile');
    const uploadLogoDarkBtn = shadow.getElementById('uploadLogoDarkBtn');
    const clearLogoDarkBtn = shadow.getElementById('clearLogoDarkBtn');
    const logoLightState = shadow.getElementById('logoLightState');
    const logoLightInput = shadow.getElementById('logoLightInput');
    const saveLogoLightBtn = shadow.getElementById('saveLogoLightBtn');
    const logoDarkInput = shadow.getElementById('logoDarkInput');
    const saveLogoDarkBtn = shadow.getElementById('saveLogoDarkBtn');
    const logoDarkState = shadow.getElementById('logoDarkState');
    const siteThemeTab = buildSiteThemeTab(shadow);
    // 整站设置跨标签页同步：别的标签改了，这里跟着改；自己刚写进去的那次跳过，
    // 否则拖动滑块时会被 onChanged 回声把控件回填、手感一顿一顿
    chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'local' || !changes.pickcatSiteTheme) return;
        const next = changes.pickcatSiteTheme.newValue || null;
        if (SITE_THEME_RECENT_WRITES.indexOf(JSON.stringify(next)) >= 0) return;
        config.siteTheme = next;
        if (siteThemeTab && siteThemeTab.fill) siteThemeTab.fill(next);
        applySiteTheme();
    });
    const aiTab = buildAiTab(shadow);
    const maskToggle = shadow.getElementById('maskToggle');
    
    const hideCatToggle = shadow.getElementById('hideCatToggle');
    const kitten4Toggle = shadow.getElementById('kitten4Toggle');
    const categoryListToggle = shadow.getElementById('categoryListToggle');
    const creationGridToggle = shadow.getElementById('creationGridToggle');

    // 创作入口：顺序 / 显示 / 改名改简介（站点自带 + 扩展自带 + 自定义统一一个列表）
    const shortcutSettingsArea = shadow.getElementById('shortcut-settings-area');
    const editorList = shadow.getElementById('editorList');
    const editorHint = shadow.getElementById('editorHint');
    const editorLive = shadow.getElementById('editorLive');
    const newLinkTitle = shadow.getElementById('newLinkTitle');
    const newLinkUrl = shadow.getElementById('newLinkUrl');
    const newLinkDesc = shadow.getElementById('newLinkDesc');
    const addLinkBtn = shadow.getElementById('addLinkBtn');
    const pickLinkIconBtn = shadow.getElementById('pickLinkIconBtn');
    const linkIconFile = shadow.getElementById('linkIconFile');
    const linkIconState = shadow.getElementById('linkIconState');
    const editorIconFile = shadow.getElementById('editorIconFile');
    let pendingLinkIcon = '';
    let pendingEditorIconKey = '';
    let openEditorKey = '';
    let draggingEditorKey = '';

    const cursorItems = shadow.querySelectorAll('.cursor-item');
    const customCursorFile = shadow.getElementById('customCursorFile');

    const suffixEnableToggle = shadow.getElementById('suffixEnableToggle');
    const editorToggle = shadow.getElementById('editorToggle');
    const suffixSettingsArea = shadow.getElementById('suffix-settings-area');
    const suffixListEl = shadow.getElementById('suffixList');
    const newSuffixInput = shadow.getElementById('newSuffixInput');
    const addSuffixBtn = shadow.getElementById('addSuffixBtn');
    const suffixMode = shadow.getElementById('suffixMode');
    const randomToggle = shadow.getElementById('randomToggle');
    const toastToggle = shadow.getElementById('toastToggle');
    const resetAllBtn = shadow.getElementById('resetAllBtn');

    // ★ 插件接管设置：置灰 + 「🔒 由 X 接管」标签，点标签当场释放
    function lockTargets() {
        return [
            { key: 'pickcatBgUrl', els: [bgInput, saveBgBtn, uploadBgBtn] },
            { key: 'pickcatBgBase64', els: [bgInput, saveBgBtn, uploadBgBtn], quiet: true },
            { key: 'pickcatMaskEnabled', els: [maskToggle] },
            { key: 'pickcatHideCat', els: [hideCatToggle] },
            { key: 'pickcatKitten4', els: [kitten4Toggle] },
            { key: 'pickcatCategoryList', els: [categoryListToggle] },
            { key: 'pickcatCreationGrid', els: [creationGridToggle] },
            { key: 'pickcatCursor', els: Array.prototype.slice.call(cursorItems) },
            { key: 'pickcatCustomCursor', els: [customCursorFile], quiet: true }
        ];
    }

    // 只还原「被接管置灰」的控件，别把 refreshPanelUI 自己加上的禁用状态一起放开
    const claimDisabled = new Set();

    function applyClaimLocks(claims) {
        const defs = lockTargets();
        defs.forEach((d) => {
            d.els.forEach((el) => {
                if (el && claimDisabled.has(el)) {
                    el.disabled = false;
                    el.removeAttribute('title');
                    claimDisabled.delete(el);
                }
            });
            const row = d.els[0] && d.els[0].closest ? d.els[0].closest('.row-card') : null;
            if (row) { row.style.opacity = ''; row.classList.remove('locked-row'); }
        });
        shadow.querySelectorAll('.ws-lock-tag').forEach((n) => n.remove());

        Object.keys(claims || {}).forEach((key) => {
            const arr = claims[key];
            if (!Array.isArray(arr) || !arr.length) return;
            const rec = arr[arr.length - 1] || {};
            const who = rec.name || rec.id || '插件';
            defs.filter((d) => d.key === key).forEach((d) => {
                d.els.forEach((el) => {
                    if (!el) return;
                    el.disabled = true;
                    el.title = '该项正被「' + who + '」接管，卸载该插件后自动恢复';
                    claimDisabled.add(el);
                });
                const row = d.els[0] && d.els[0].closest ? d.els[0].closest('.row-card') : null;
                if (row) { row.style.opacity = '0.6'; row.classList.add('locked-row'); }
                if (d.quiet) return;
                const anchor = row || (d.els[0] && d.els[0].parentElement);
                if (!anchor || anchor.querySelector('.ws-lock-tag')) return;
                const tag = document.createElement('span');
                tag.className = 'ws-lock-tag';
                tag.textContent = '🔒 由「' + who + '」接管 · 点此释放';
                tag.title = '点击立即释放该设置；插件可能显示异常，可在创意工坊重新安装';
                tag.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    releaseClaim(key, rec.id);
                });
                anchor.appendChild(tag);
            });
        });
    }

    function refreshPanelUI() {
        chrome.storage.local.get(null, (res) => {
            if (res.pickcatBgBase64) {
                bgInput.value = '已加载本地图片';
                bgInput.disabled = true;
            } else if (res.pickcatBgUrl) {
                bgInput.value = res.pickcatBgUrl;
                bgInput.disabled = false;
            } else {
                bgInput.value = '';
                bgInput.disabled = false;
            }

    if (logoSplitToggle) {
        const on = res.pickcatLogoSplit === true;
        logoSplitToggle.checked = on;
        logoSplitArea.style.display = on ? 'flex' : 'none';
        logoLightInput.value = String(res.pickcatLogoLight || '').startsWith('data:') ? '已加载本地图片' : (res.pickcatLogoLight || '');
        logoDarkInput.value = String(res.pickcatLogoDark || '').startsWith('data:') ? '已加载本地图片' : (res.pickcatLogoDark || '');
        logoLightState.textContent = logoValueText(res.pickcatLogoLight);
        logoDarkState.textContent = logoValueText(res.pickcatLogoDark);
    }

    if (logoInput) {
        const raw = res.pickcatLogo || '';
        if (String(raw).startsWith('data:')) {
            logoInput.value = '已加载本地图片';
            logoInput.disabled = true;
            saveLogoBtn.disabled = true;
        } else {
            logoInput.value = raw;
            logoInput.disabled = false;
            saveLogoBtn.disabled = false;
        }
    }
            maskToggle.checked = res.pickcatMaskEnabled === true;
            hideCatToggle.checked = res.pickcatHideCat === true;
            kitten4Toggle.checked = res.pickcatKitten4 === true;
            categoryListToggle.checked = res.pickcatCategoryList === true;
            creationGridToggle.checked = res.pickcatCreationGrid === true;

            // ---- 创作入口：统一列表（站点自带 + 扩展自带 + 自定义） ----
            config.shortcutOn = (res.pickcatShortcutOn && typeof res.pickcatShortcutOn === 'object') ? res.pickcatShortcutOn : {};
            config.customLinks = Array.isArray(res.pickcatCustomLinks) ? res.pickcatCustomLinks : [];
            config.editors = sanitizeEditors(res.pickcatEditors);
            shortcutSettingsArea.classList.toggle('disabled-area', res.pickcatKitten4 !== true);
            renderEditorList();

            applyClaimLocks(res[CLAIMS_KEY] || {});
            let currentCursor = res.pickcatCursor || 'default';
            cursorItems.forEach(item => {
                if (item.dataset.val === currentCursor) item.classList.add('active');
                else item.classList.remove('active');
            });

            const isSuffixOn = res.pickcat_enabled === true;
            suffixEnableToggle.checked = isSuffixOn;
            // 富文本编辑器默认开（键不存在视为 true）；它自己在 editor.js 里监听 storage 变化
            editorToggle.checked = res.pickcat_editor_enabled !== false;
            if (isSuffixOn) {
                suffixSettingsArea.classList.remove('disabled-area');
            } else {
                suffixSettingsArea.classList.add('disabled-area');
            }

            suffixMode.value = res.pickcat_suffix_mode || 'line';
            randomToggle.checked = res.pickcat_random === true;
            // 操作提示同样默认开（键不存在 = 开），跟加喵配置里那条判断保持一致
            toastToggle.checked = res.pickcat_toast_enabled !== false;
            
            const suffixes = res.pickcat_suffixes_v2 || [{ text: '喵', enabled: true }];
            suffixListEl.innerHTML = '';
            suffixes.forEach((item, index) => {
                const div = document.createElement('div');
                div.className = 'suffix-item';
                
                const label = document.createElement('label');
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = item.enabled;
                cb.addEventListener('change', (e) => {
                    const isRandom = randomToggle.checked;
                    const isChecked = e.target.checked;
                    if (isChecked && !isRandom) suffixes.forEach((s, i) => { if (i !== index) s.enabled = false; });
                    else if (!isChecked) {
                        if (!suffixes.some((s, i) => i !== index && s.enabled)) { e.target.checked = true; return alert('请至少保留一个后缀'); }
                    }
                    suffixes[index].enabled = isChecked;
                    chrome.storage.local.set({ [SUFFIXES_KEY]: suffixes });
                    refreshPanelUI();
                });
                
                const span = document.createElement('span');
                span.textContent = item.text;
                label.appendChild(cb);
                label.appendChild(span);
                
                const delBtn = document.createElement('button');
                delBtn.textContent = '×';
                delBtn.style.cssText = 'background:none; border:none; color:#ef4444; font-size:16px; cursor:pointer;';
                delBtn.onclick = () => {
                    const wasEnabled = suffixes[index].enabled;
                    suffixes.splice(index, 1);
                    if (wasEnabled && suffixes.length > 0 && !suffixes.some(s => s.enabled)) suffixes[0].enabled = true;
                    chrome.storage.local.set({ [SUFFIXES_KEY]: suffixes });
                    refreshPanelUI();
                };
                
                div.appendChild(label);
                div.appendChild(delBtn);
                suffixListEl.appendChild(div);
            });

            applyClaimLocks(res[CLAIMS_KEY] || {});
        if (aiTab && aiTab.fill) { try { aiTab.fill(); } catch (e) {} }
            try { enhanceSelectBoxes(shadow); } catch (e) {}
        });
    }
    try { enhanceSelectBoxes(shadow); } catch (e) {}
    panelRefreshHook = refreshPanelUI;

    function saveState(key, val, needsReload = false) {
        chrome.storage.local.set({ [key]: val }, () => {
            if (needsReload) loadAllConfigs();
        });
    }

    maskToggle.addEventListener('change', (e) => saveState('pickcatMaskEnabled', e.target.checked, true));
    hideCatToggle.addEventListener('change', (e) => saveState('pickcatHideCat', e.target.checked, true));
    kitten4Toggle.addEventListener('change', (e) => saveState('pickcatKitten4', e.target.checked, true));
    categoryListToggle.addEventListener('change', (e) => saveState('pickcatCategoryList', e.target.checked, true));
    creationGridToggle.addEventListener('change', (e) => saveState('pickcatCreationGrid', e.target.checked, true));

    function saveCustomLinks(arr) {
        const list = (Array.isArray(arr) ? arr : []).slice(0, 24);
        config.customLinks = list;
        chrome.storage.local.set({ pickcatCustomLinks: list }, () => loadAllConfigs());
    }

    // ---- 自定义创作入口 ----
    pickLinkIconBtn.addEventListener('click', () => linkIconFile.click());
    linkIconFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        compressImageFile(file, 64, (url) => {
            pendingLinkIcon = url || '';
            linkIconState.textContent = url ? '已选择图标（64×64）' : '图片读取失败，改用默认图标';
        });
        e.target.value = '';
    });
    addLinkBtn.addEventListener('click', () => {
        const title = String(newLinkTitle.value || '').trim().slice(0, 24);
        let url = String(newLinkUrl.value || '').trim();
        if (!title) { newLinkTitle.focus(); Workshop.toast('先给这个入口起个名字喵', 2600, { tone: 'warn' }); return; }
        if (!url) { newLinkUrl.focus(); Workshop.toast('还要填个链接喵', 2600, { tone: 'warn' }); return; }
        if (!/^https?:\/\//i.test(url)) url = 'https://' + url.replace(/^\/+/, '');
        let ok = false;
        try { const u = new URL(url); ok = /^https?:$/.test(u.protocol); } catch (err) { ok = false; }
        if (!ok) { Workshop.toast('链接格式不对，要 http(s) 地址喵', 2800, { tone: 'warn' }); return; }
        const list = (config.customLinks || []).slice();
        if (list.length >= 24) { Workshop.toast('最多只能加 24 个自定义入口', 2600, { tone: 'warn' }); return; }
        list.push({
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
            title: title,
            url: url,
            icon: pendingLinkIcon || '',
            desc: String(newLinkDesc.value || '').replace(/\s+/g, ' ').trim().slice(0, 60)
        });
        pendingLinkIcon = '';
        newLinkTitle.value = '';
        newLinkUrl.value = '';
        newLinkDesc.value = '';
        linkIconState.textContent = '未选择图标，默认用扩展图标';
        saveCustomLinks(list);
    });

    // ---- 编辑器列表：顺序、显示、改名、改简介、换图标 ----
    function editorPanelEntries() {
        const eds = editorPrefs();
        // 先按页面上的真实顺序排：面板与站点必须是同一套顺序，
        // 否则用户看到的列表位置和创作栏对不上。
        const keys = liveEditorKeyOrder();
        Object.keys(eds.meta || {}).forEach(k => keys.push(k));
        // 用户排过序/改过名的站点入口也要留下，哪怕这次没抓到 meta
        (eds.order || []).forEach(k => { if (/^site:/.test(k)) keys.push(k); });
        Object.keys(eds.prefs || {}).forEach(k => { if (/^site:/.test(k)) keys.push(k); });
        CREATION_SHORTCUTS.forEach(sc => keys.push('sc:' + sc.key));
        (config.customLinks || []).forEach(l => { if (l && l.id) keys.push('custom:' + l.id); });
        return orderedEditorKeys(keys).map(k => editorResolve(k)).filter(Boolean);
    }

    function announceEditor(msg) {
        if (!editorLive) return;
        editorLive.textContent = '';
        setTimeout(() => { editorLive.textContent = msg; }, 30);
    }

    function editorIconFor(entry) {
        if (entry.icon) return iconSrc(entry.icon);
        if (entry.kind === 'site') {
            const m = (editorPrefs().meta || {})[entry.key] || {};
            if (m.icon) {
                try { return new URL(m.icon, location.origin).href; } catch (e) { }
            }
        }
        return safeGetURL('icons/icon32.png');
    }

    function editorKindText(entry) {
        if (entry.kind === 'site') return '站点自带';
        if (entry.kind === 'custom') return '自定义';
        return '扩展自带';
    }

    function saveEditorField(key, patch) {
        if (/^custom:/.test(key)) {
            const id = key.slice(7);
            const list = (config.customLinks || []).map(l =>
                String(l.id) === id ? Object.assign({}, l, patch) : l);
            saveCustomLinks(list);
        } else {
            setEditorPatch(key, patch);
        }
    }

    function moveEditor(index, delta) {
        const keys = editorPanelEntries().map(e => e.key);
        const to = index + delta;
        if (to < 0 || to >= keys.length) return;
        const tmp = keys[index];
        keys[index] = keys[to];
        keys[to] = tmp;
        commitEditorOrder(keys);
        announceEditor('已移到第 ' + (to + 1) + ' 位');
    }

    function deleteEditor(key) {
        if (!/^custom:/.test(key)) return;
        const id = key.slice(7);
        saveCustomLinks((config.customLinks || []).filter(l => String(l.id) !== id));
    }

    function buildEditorEdit(entry) {
        const box = document.createElement('div');
        box.className = 'ed-edit';

        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.maxLength = 24;
        nameInput.placeholder = '名称';
        nameInput.value = entry.title || '';
        nameInput.addEventListener('change', () => {
            const v = nameInput.value.replace(/\s+/g, ' ').trim().slice(0, 24);
            if (!v) { nameInput.value = entry.title || ''; return; }
            saveEditorField(entry.key, { title: v });
        });

        const descInput = document.createElement('input');
        descInput.type = 'text';
        descInput.maxLength = 60;
        descInput.placeholder = '简介（留空表示不显示）';
        descInput.value = entry.desc || '';
        descInput.addEventListener('change', () => {
            saveEditorField(entry.key, { desc: descInput.value.replace(/\s+/g, ' ').trim().slice(0, 60) });
        });

        const iconLine = document.createElement('div');
        iconLine.className = 'ed-edit-iconline';
        const preview = document.createElement('img');
        preview.className = 'ed-icon';
        preview.alt = '';
        preview.src = editorIconFor(entry);
        const pickIcon = document.createElement('button');
        pickIcon.type = 'button';
        pickIcon.className = 'btn-secondary';
        pickIcon.textContent = '换图标';
        pickIcon.addEventListener('click', () => {
            pendingEditorIconKey = entry.key;
            editorIconFile.click();
        });
        const clearIcon = document.createElement('button');
        clearIcon.type = 'button';
        clearIcon.className = 'btn-secondary';
        clearIcon.textContent = '清除图标';
        clearIcon.addEventListener('click', () => saveEditorField(entry.key, { icon: '' }));

        const resetBtn = document.createElement('button');
        resetBtn.type = 'button';
        resetBtn.className = 'btn-secondary';
        resetBtn.textContent = '恢复默认';
        resetBtn.addEventListener('click', () => {
            if (/^custom:/.test(entry.key)) {
                saveEditorField(entry.key, { title: entry.title, desc: '', icon: '' });
            } else {
                resetEditor(entry.key);
            }
            announceEditor('已恢复默认');
        });

        if (entry.kind === 'custom') {
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn-danger';
            delBtn.textContent = '删除入口';
            delBtn.addEventListener('click', () => deleteEditor(entry.key));
            iconLine.appendChild(delBtn);
        }

        box.appendChild(nameInput);
        box.appendChild(descInput);
        iconLine.insertBefore(preview, iconLine.firstChild);
        iconLine.appendChild(pickIcon);
        iconLine.appendChild(clearIcon);
        iconLine.appendChild(resetBtn);
        box.appendChild(iconLine);
        return box;
    }

    function bindEditorDrag(row, keys) {
        row.addEventListener('dragstart', (e) => {
            draggingEditorKey = row.getAttribute('data-key');
            row.classList.add('is-dragging');
            try {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', draggingEditorKey);
            } catch (err) { }
        });
        row.addEventListener('dragover', (e) => {
            e.preventDefault();
            const dragging = editorList.querySelector('.ed-row.is-dragging');
            if (!dragging || dragging === row) return;
            const rect = row.getBoundingClientRect();
            const after = (e.clientY - rect.top) > rect.height / 2;
            editorList.insertBefore(dragging, after ? row.nextSibling : row);
        });
        row.addEventListener('drop', (e) => e.preventDefault());
        row.addEventListener('dragend', () => {
            row.classList.remove('is-dragging');
            const next = Array.prototype.slice.call(editorList.querySelectorAll('.ed-row'))
                .map(el => el.getAttribute('data-key')).filter(Boolean);
            draggingEditorKey = '';
            if (next.join('|') === keys.join('|')) return;
            commitEditorOrder(next);
            announceEditor('顺序已保存');
        });
    }

    function renderEditorList() {
        if (!editorList) return;
        editorList.innerHTML = '';
        const entries = editorPanelEntries();
        if (!entries.length) {
            const empty = document.createElement('div');
            empty.className = 'row-desc';
            empty.textContent = '还没有可管理的入口';
            editorList.appendChild(empty);
        }
        const keys = entries.map(e => e.key);
        entries.forEach((entry, index) => {
            const row = document.createElement('div');
            row.className = 'ed-row' + (entry.hidden ? ' is-off' : '') +
                (entry.key === openEditorKey ? ' is-open' : '');
            row.setAttribute('data-key', entry.key);
            row.setAttribute('draggable', 'true');

            const line = document.createElement('div');
            line.className = 'ed-line';

            const handle = document.createElement('span');
            handle.className = 'ed-handle';
            handle.setAttribute('aria-hidden', 'true');
            handle.textContent = '⋮⋮';

            const icon = document.createElement('img');
            icon.className = 'ed-icon';
            icon.alt = '';
            icon.src = editorIconFor(entry);
            icon.addEventListener('error', () => { icon.src = safeGetURL('icons/icon32.png'); }, { once: true });

            const meta = document.createElement('div');
            meta.className = 'ed-meta';
            const name = document.createElement('div');
            name.className = 'ed-name';
            name.textContent = entry.title ||
                (entry.kind === 'site' ? entry.key.slice(5) : entry.key.replace(/^sc:/, ''));
            const sub = document.createElement('div');
            sub.className = 'ed-sub';
            sub.textContent = editorKindText(entry) + ' · ' + (entry.desc || entry.url || '');
            meta.appendChild(name);
            meta.appendChild(sub);

            const actions = document.createElement('div');
            actions.className = 'ed-actions';
            const up = document.createElement('button');
            up.type = 'button';
            up.className = 'ed-mini';
            up.textContent = '↑';
            up.title = '上移';
            up.setAttribute('aria-label', '上移 ' + (entry.title || ''));
            up.disabled = index === 0;
            up.addEventListener('click', () => moveEditor(index, -1));
            const down = document.createElement('button');
            down.type = 'button';
            down.className = 'ed-mini';
            down.textContent = '↓';
            down.title = '下移';
            down.setAttribute('aria-label', '下移 ' + (entry.title || ''));
            down.disabled = index === entries.length - 1;
            down.addEventListener('click', () => moveEditor(index, 1));
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'ed-mini ed-mini-wide';
            edit.textContent = entry.key === openEditorKey ? '收起' : '编辑';
            edit.setAttribute('aria-label', '编辑 ' + (entry.title || '') + ' 的名称和简介');
            edit.addEventListener('click', () => {
                openEditorKey = (entry.key === openEditorKey) ? '' : entry.key;
                renderEditorList();
            });
            actions.appendChild(up);
            actions.appendChild(down);
            actions.appendChild(edit);

            const lock = document.createElement('label');
            lock.className = 'toggle-switch ed-switch';
            const cb = document.createElement('input');
            cb.type = 'checkbox';
            cb.checked = !entry.hidden;
            cb.setAttribute('aria-label', '显示 ' + (entry.title || entry.key));
            cb.addEventListener('change', () => {
                setEditorPatch(entry.key, { hidden: !cb.checked });
                announceEditor((cb.checked ? '已显示 ' : '已隐藏 ') + (entry.title || ''));
            });
            const slider = document.createElement('span');
            slider.className = 'toggle-slider';
            lock.appendChild(cb);
            lock.appendChild(slider);

            line.appendChild(handle);
            line.appendChild(icon);
            line.appendChild(meta);
            line.appendChild(actions);
            line.appendChild(lock);
            row.appendChild(line);
            if (entry.key === openEditorKey) row.appendChild(buildEditorEdit(entry));

            bindEditorDrag(row, keys);
            editorList.appendChild(row);
        });

        if (editorHint) {
            const hasSite = Object.keys(editorPrefs().meta || {}).length > 0;
            editorHint.style.display = hasSite ? 'none' : '';
        }
    }

    editorIconFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        const key = pendingEditorIconKey;
        compressImageFile(file, 64, (url) => {
            if (key && url) saveEditorField(key, { icon: url });
        });
        pendingEditorIconKey = '';
        e.target.value = '';
    });
    // 可视化编辑器：editor.js 自己监听 storage，这里只负责写值
    editorToggle.addEventListener('change', (e) => saveState('pickcat_editor_enabled', e.target.checked));
    
    suffixEnableToggle.addEventListener('change', (e) => {
        const isChecked = e.target.checked;
        if (isChecked) {
            suffixSettingsArea.classList.remove('disabled-area');
        } else {
            suffixSettingsArea.classList.add('disabled-area');
        }
        saveState('pickcat_enabled', isChecked);
    });
    
    randomToggle.addEventListener('change', (e) => saveState('pickcat_random', e.target.checked));
    toastToggle.addEventListener('change', (e) => saveState('pickcat_toast_enabled', e.target.checked));
    suffixMode.addEventListener('change', (e) => saveState('pickcat_suffix_mode', e.target.value));

    saveBgBtn.addEventListener('click', () => {
        if (bgInput.disabled) return alert('当前为本地图片，如需更换请先恢复默认');
        const v = normalizeImgInput(bgInput.value);
        chrome.storage.local.set({ pickcatBgUrl: v, pickcatBgBase64: '' }, () => loadAllConfigs());
    });
    uploadBgBtn.addEventListener('click', () => bgFileUpload.click());
    bgFileUpload.addEventListener('change', (e) => {
        const file = e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 1920;
                let width = img.width, height = img.height;
                if (width > MAX_WIDTH) { height = Math.round((height * MAX_WIDTH) / width); width = MAX_WIDTH; }
                canvas.width = width; canvas.height = height;
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                chrome.storage.local.set({ pickcatBgBase64: canvas.toDataURL('image/jpeg', 0.85), pickcatBgUrl: '' }, () => loadAllConfigs());
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });
    clearBgBtn.addEventListener('click', () => {
        chrome.storage.local.set({ pickcatBgUrl: '', pickcatBgBase64: '' }, () => loadAllConfigs());
    });

    saveLogoBtn.addEventListener('click', () => {
        if (logoInput.disabled) return alert('当前为本地图片，如需更换请先恢复默认');
        const v = normalizeImgInput(logoInput.value);
        if (!v) { Workshop.toast('先贴一个图片链接或 ID 喵', 2600, { tone: 'warn' }); return; }
        chrome.storage.local.set({ pickcatLogo: v }, () => loadAllConfigs());
    });
    uploadLogoBtn.addEventListener('click', () => logoFileUpload.click());
    logoFileUpload.addEventListener('change', (e) => {
        const file = e.target.files[0]; if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 512;
                let width = img.width, height = img.height;
                if (width > MAX_WIDTH) { height = Math.round((height * MAX_WIDTH) / width); width = MAX_WIDTH; }
                canvas.width = width; canvas.height = height;
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                chrome.storage.local.set({ pickcatLogo: canvas.toDataURL('image/png') }, () => loadAllConfigs());
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });
    clearLogoBtn.addEventListener('click', () => {
        chrome.storage.local.set({ pickcatLogo: '' }, () => loadAllConfigs());
    });

    // 把一张本地图压到 512px 宽再存（data URI），避免撑爆 chrome.storage.local
    function pickLogoImage(fileInput, storageKey) {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 512;
                let width = img.width, height = img.height;
                if (width > MAX_WIDTH) { height = Math.round((height * MAX_WIDTH) / width); width = MAX_WIDTH; }
                canvas.width = width; canvas.height = height;
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                const payload = {}; payload[storageKey] = canvas.toDataURL('image/png');
                chrome.storage.local.set(payload, () => loadAllConfigs());
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
        fileInput.value = '';
    }

    logoSplitToggle.addEventListener('change', (e) => {
        const on = e.target.checked === true;
        logoSplitArea.style.display = on ? 'flex' : 'none';
        chrome.storage.local.set({ pickcatLogoSplit: on }, () => loadAllConfigs());
    });
    saveLogoLightBtn.addEventListener('click', () => {
        const v = normalizeImgInput(logoLightInput.value);
        if (!v) { Workshop.toast('先贴一个图片链接或 ID 喵', 2600, { tone: 'warn' }); return; }
        chrome.storage.local.set({ pickcatLogoLight: v }, () => loadAllConfigs());
    });
    saveLogoDarkBtn.addEventListener('click', () => {
        const v = normalizeImgInput(logoDarkInput.value);
        if (!v) { Workshop.toast('先贴一个图片链接或 ID 喵', 2600, { tone: 'warn' }); return; }
        chrome.storage.local.set({ pickcatLogoDark: v }, () => loadAllConfigs());
    });
    uploadLogoLightBtn.addEventListener('click', () => logoLightFile.click());
    logoLightFile.addEventListener('change', () => pickLogoImage(logoLightFile, 'pickcatLogoLight'));
    uploadLogoDarkBtn.addEventListener('click', () => logoDarkFile.click());
    logoDarkFile.addEventListener('change', () => pickLogoImage(logoDarkFile, 'pickcatLogoDark'));
    clearLogoLightBtn.addEventListener('click', () => chrome.storage.local.set({ pickcatLogoLight: '' }, () => loadAllConfigs()));
    clearLogoDarkBtn.addEventListener('click', () => chrome.storage.local.set({ pickcatLogoDark: '' }, () => loadAllConfigs()));



    cursorItems.forEach(item => {
        item.addEventListener('click', () => {
            const val = item.dataset.val;
            if (val === 'custom') {
                customCursorFile.click();
            } else {
                saveState('pickcatCursor', val, true);
                cursorItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
            }
        });
    });
    
    customCursorFile.addEventListener('change', (e) => {
        const file = e.target.files[0]; 
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = 32; canvas.height = 32;
                canvas.getContext('2d').drawImage(img, 0, 0, 32, 32);
                chrome.storage.local.set({ pickcatCustomCursor: canvas.toDataURL('image/png'), pickcatCursor: 'custom' }, () => {
                    loadAllConfigs(); 
                    refreshPanelUI();
                });
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });

    addSuffixBtn.addEventListener('click', () => {
        const text = newSuffixInput.value.trim();
        if (!text) return;
        chrome.storage.local.get([SUFFIXES_KEY, RANDOM_KEY], (res) => {
            let suffixes = res[SUFFIXES_KEY] || [{ text: '喵', enabled: true }];
            if (suffixes.some(s => s.text === text)) return alert('已存在该后缀');
            if (!res[RANDOM_KEY]) suffixes.forEach(s => s.enabled = false);
            suffixes.push({ text, enabled: true });
            chrome.storage.local.set({ [SUFFIXES_KEY]: suffixes }, () => {
                newSuffixInput.value = '';
                refreshPanelUI();
            });
        });
    });

    // 重置：用面板内二次确认代替原生 confirm（原生对话框被浏览器「阻止此页面创建更多对话框」拦掉后就点不动了）
    let resetTimer = 0;
    const resetCancelBtn = shadow.getElementById('resetCancelBtn');
    /* ---------- 检查更新 ----------
       解压加载的扩展没有自动更新通道（Chrome 只管商店版本），所以只能自己查：
       拿远端仓库根目录的 manifest.json 比版本号。零服务器、零新权限。
       失败一律静默 —— 离线不该打扰人。 */
    const UPDATE_CACHE_KEY = 'pickcat_update_check';
    const UPDATE_TTL = 6 * 60 * 60 * 1000;
    const UPDATE_SOURCES = [
        'https://raw.githubusercontent.com/lszh2012/Pickcat-Plus/main/manifest.json',
        'https://cdn.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/manifest.json',
        'https://fastly.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/manifest.json',
        'https://gcore.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/manifest.json'
    ];
    const RELEASE_URL = 'https://github.com/lszh2012/Pickcat-Plus/releases/latest';
    const updateStatus = shadow.getElementById('updateStatus');
    const updateBtn = shadow.getElementById('updateBtn');
    let latestVersion = null;

    function localVersion() {
        try { return chrome.runtime.getManifest().version; } catch (e) { return ''; }
    }

    // 逐段比数字，不能用字符串比 —— 否则 2.10 会被判成比 2.9 小
    function verCmp(a, b) {
        const pa = String(a || '0').split('.');
        const pb = String(b || '0').split('.');
        const len = Math.max(pa.length, pb.length);
        for (let i = 0; i < len; i++) {
            const x = parseInt(pa[i], 10) || 0;
            const y = parseInt(pb[i], 10) || 0;
            if (x !== y) return x > y ? 1 : -1;
        }
        return 0;
    }

    function paintUpdate(state, ver) {
        if (!updateStatus || !updateBtn) return;
        updateStatus.className = 'update-status';
        updateBtn.className = 'update-btn';
        updateBtn.disabled = false;
        if (state === 'checking') {
            updateStatus.textContent = '正在检查…';
            updateBtn.textContent = '检查更新';
            updateBtn.disabled = true;
        } else if (state === 'new') {
            updateStatus.textContent = '🎉 有新版本 v' + ver + ' 可用';
            updateStatus.className += ' new';
            updateBtn.textContent = '去下载';
            updateBtn.className += ' primary';
        } else if (state === 'latest') {
            updateStatus.textContent = '已是最新版本（v' + localVersion() + '）';
            updateBtn.textContent = '再检查一次';
        } else if (state === 'error') {
            updateStatus.textContent = '检查失败，网络不太顺，稍后再试喵';
            updateStatus.className += ' err';
            updateBtn.textContent = '重试';
        }
    }

    async function fetchRemoteVersion() {
        for (let i = 0; i < UPDATE_SOURCES.length; i++) {
            try {
                const ctl = typeof AbortController === 'function' ? new AbortController() : null;
                const timer = ctl ? setTimeout(() => ctl.abort(), 6000) : 0;
                const res = await fetch(UPDATE_SOURCES[i] + (UPDATE_SOURCES[i].indexOf('?') >= 0 ? '&' : '?') + '_pcb=' + Date.now(), {
                    cache: 'no-store',
                    signal: ctl ? ctl.signal : undefined
                });
                if (timer) clearTimeout(timer);
                if (!res || !res.ok) continue;
                const json = await res.json();
                if (json && json.version) return String(json.version);
            } catch (e) { /* 这个源不行，换下一个 */ }
        }
        return null;
    }

    async function checkUpdate(force) {
        const local = localVersion();
        if (!local) return;
        // 6 小时内的结果直接用，避免每次开面板都发一次请求
        if (!force) {
            const cached = await new Promise((done) => {
                try { chrome.storage.local.get([UPDATE_CACHE_KEY], (r) => done((r && r[UPDATE_CACHE_KEY]) || null)); }
                catch (e) { done(null); }
            });
            if (cached && cached.at && Date.now() - cached.at < UPDATE_TTL && cached.version) {
                latestVersion = cached.version;
                paintUpdate(verCmp(cached.version, local) > 0 ? 'new' : 'latest', cached.version);
                return;
            }
        }
        paintUpdate('checking');
        const ver = await fetchRemoteVersion();
        if (!ver) { paintUpdate('error'); return; }
        latestVersion = ver;
        try { chrome.storage.local.set({ [UPDATE_CACHE_KEY]: { version: ver, at: Date.now() } }); } catch (e) { /* ignore */ }
        paintUpdate(verCmp(ver, local) > 0 ? 'new' : 'latest', ver);
    }

    if (updateBtn) {
        updateBtn.addEventListener('click', () => {
            const local = localVersion();
            if (latestVersion && verCmp(latestVersion, local) > 0) {
                window.open(RELEASE_URL, '_blank', 'noopener');
                return;
            }
            checkUpdate(true);
        });
    }

    // 打开面板时先看缓存，没有就查一次（不阻塞面板渲染）
    setTimeout(() => { try { checkUpdate(false); } catch (e) { /* ignore */ } }, 800);


    function disarmReset() {
        clearTimeout(resetTimer);
        resetTimer = 0;
        resetAllBtn.textContent = '🔄 重置所有设置';
        resetAllBtn.style.background = '#ef4444';
        if (resetCancelBtn) resetCancelBtn.style.display = 'none';
    }

    resetAllBtn.addEventListener('click', () => {
        if (!resetTimer) {
            // 第一次点：进入待确认状态，5 秒内没确认就自动撤回
            resetAllBtn.textContent = '⚠️ 再点一次，确认清空所有设置';
            resetAllBtn.style.background = '#b91c1c';
            if (resetCancelBtn) resetCancelBtn.style.display = 'inline-block';
            resetTimer = setTimeout(disarmReset, 5000);
            return;
        }

        disarmReset();
        chrome.storage.local.get(null, (items) => {
            const keysToRemove = Object.keys(items).filter(k => k.startsWith('pickcat'));
            chrome.storage.local.remove(keysToRemove, () => {
                refreshPanelUI();
                loadAllConfigs();
                panel.classList.remove('open');
                setTimeout(() => { hoverZone.style.display = 'flex'; }, 300);
            });
        });
    });

    if (resetCancelBtn) {
        resetCancelBtn.addEventListener('click', disarmReset);
    }

    /* ---------------- 联动（PickScribe） ----------------
     *
     * 两个扩展各自注入 content script，彼此看不到对方。
     * 唯一合法的通道是 window.postMessage —— 不传用户数据，只报「我是谁、什么版本、能干什么」。
     *
     * 协议 v1（双向，谁先来都行）：
     *   喊人：{ source:'pickcat-plus', type:'pickcat:link-ping' }
     *   应答：{ source:'pickscribe',  type:'pickscribe:hello', version:'3.8.1', features:['ai','editor'] }
     *   反向：pickscribe 喊 pickscribe:link-ping，我们回 pickcat:hello
     *   请求：{ source:'pickcat-plus', type:'pickcat:open-ai' } —— 请对方把 AI 面板打开
     */
    const LINK_PEER = 'pickscribe';
    const linkState = { peer: null, at: 0 };
    let linkPaint = null;
    let linkInited = false;

    function linksend(obj) {
        try { window.postMessage(obj, '*'); } catch (e) { }
    }

    function initLinkBridge() {
        if (linkInited) return;
        linkInited = true;

        window.addEventListener('message', (ev) => {
            const d = ev.data;
            if (!d || typeof d !== 'object') return;

            if (d.source === LINK_PEER && d.type === 'pickscribe:hello') {
                linkState.peer = {
                    version: String(d.version || '?').slice(0, 20),
                    features: Array.isArray(d.features) ? d.features.slice(0, 8).map(String) : []
                };
                linkState.at = Date.now();
                if (linkPaint) { try { linkPaint(); } catch (e) { } }
                return;
            }

            if (d.type === 'pickscribe:link-ping') {
                linksend({ source: 'pickcat-plus', type: 'pickcat:hello', version: pickcatVersion(), features: ['editor', 'workshop', 'dom-bridge'] });
            }
        });

        // 对方可能比我们晚加载，多喊几次（一共不到 5 秒，喊不到就算了）
        [0, 700, 1800, 3500, 4800].forEach(function (ms) {
            setTimeout(function () { linksend({ source: 'pickcat-plus', type: 'pickcat:link-ping', version: pickcatVersion() }); }, ms);
        });
    }

    const devModeToggle = shadow.getElementById('devModeToggle');
    const linkStatusEl = shadow.getElementById('linkStatus');
    const linkBtn = shadow.getElementById('linkBtn');
    if (linkBtn) {
        // v0 打招呼只用于「对方是不是装了」的粗判；具体能力走 v1（linkApi）。
        linkPaint = function () {
            if (linkApi.ready) return;          // v1 已连上就以 v1 的渲染为准
            if (!linkStatusEl) return;
            if (linkState.peer) {
                linkStatusEl.textContent = '已连接 PickScribe v' + linkState.peer.version +
                    '（它这个版本还没开放「开发者接入」，只能打招呼）';
                linkStatusEl.classList.add('on');
            }
            linkPaintPeer();
        };
        linkBtn.addEventListener('click', function () {
            window.open('https://github.com/GrantPome/PickScribe', '_blank', 'noopener');
        });
        initLinkBridge();
        linkApiMount(shadow);
    }

    if (devModeToggle) {
        chrome.storage.local.get(['pickcat_dev_mode'], (res) => {
            devModeToggle.checked = res.pickcat_dev_mode === true;
        });
        devModeToggle.addEventListener('change', (e) => {
            chrome.storage.local.set({ pickcat_dev_mode: e.target.checked === true });
        });
        const onboardReplay = shadow.getElementById('onboardReplay');
        if (onboardReplay) {
            onboardReplay.addEventListener('click', () => {
                // onboarding.js 监听这个键：done:false 时从第一步重播
                chrome.storage.local.set({ pickcat_onboard_v1: { step: 0, done: false, at: Date.now() } });
            });
        }
        // 新版设置面板（ui/panel.js）：先作为独立入口共存，旧面板不动
        const openUi2 = shadow.getElementById('openUi2');
        if (openUi2) {
            openUi2.addEventListener('click', () => {
                try {
                    if (window.PC && typeof window.PC.openPanel === 'function') {
                        window.PC.openPanel();
                    } else {
                        console.warn('[pickcat-ui2] ui/panel.js 没加载，检查 manifest 里那条 content script');
                    }
                } catch (e) {
                    console.warn('[pickcat-ui2] 打开失败：', e);
                }
            });
        }
        chrome.storage.onChanged.addListener((ch, area) => {
            if (area === 'local' && ch.pickcat_dev_mode) devModeToggle.checked = ch.pickcat_dev_mode.newValue === true;
        });

        // 顺序/显示/简介改动后，列表要立刻跟着重排（refreshPanelUI 自己会重读 storage）
        chrome.storage.onChanged.addListener((ch, area) => {
            if (area !== 'local') return;
            if (!ch.pickcatEditors && !ch.pickcatShortcutOn && !ch.pickcatCustomLinks && !ch.pickcatKitten4) return;
            if (!panel || !panel.classList.contains('open')) return;
            refreshPanelUI();
        });
    }

    refreshPanelUI();

    // 创意工坊：挂到侧栏第 4 个标签（延后一帧，等模块常量初始化完）
    setTimeout(() => {
        try {
            Workshop.mount(shadow);
        } catch (e) {
            console.warn('[pickcat] 工坊初始化失败：', e);
        }
    }, 0);
}

// ==========================================
// 模块 3.5：PickScribe 开放接口 v1（开发者接入）
//   协议来源：PickScribe docs/INTEGRATION.md（v1.0，L1 信任模型）
//   信封：{ source:'pickcat-client', v:1, id, action, payload, ts, client }
//   应答：{ source:'pickscribe', v:1, action:'ack', payload:{ replyTo, ok, code, data, duplicate } }
//   事件：{ action:'hello', payload: 能力清单 }
//   我们只做客户端：不伪造身份、不缓存对方正文、不碰对方存储。
// ==========================================
const LINK_API_SOURCE = 'pickcat-client';
const LINK_API_VERSION = 1;
const LINK_API_ERRORS = {
    BAD_REQUEST: '请求格式不对',
    UNSUPPORTED: '这个版本不支持该动作',
    UNAUTHORIZED: '对方不认这个请求来源',
    UNSUPPORTED_CONTEXT: '当前页面不支持这个动作（没打开帖子或不在编辑页）',
    NOT_READY: 'PickScribe 还没挂载好，等它加载完再试',
    TIMEOUT: '等 PickScribe 回话超时',
    EDITOR_READONLY: '编辑器当前只读，写不进去',
    AI_TIMEOUT: '对方的模型 90 秒没返回，别急着重复点',
    AI_EMPTY: '对方模型返回了空内容',
    AI_NOT_CONFIGURED: 'PickScribe 那边还没填模型或 API Key',
    EMPTY_POST: '这个帖子没有正文',
    FETCH_FAILED: '对方读帖子失败',
    RATE_LIMITED: '太频繁了，等一下再试',
    OVERLAY_DISABLED: '对方关掉了浮层模式',
    PERMISSION_DISABLED: 'PickScribe 设置里关掉了对应能力，去它那边打开后重试',
    AI_DISABLED: 'PickScribe 的 AI 总开关没开',
    AI_DISABLED_FEATURE: 'PickScribe 的对应 AI 分项没开',
    DENIED: '你拒绝过这项权限，去 PickScribe 设置的「已授权扩展」里撤销拒绝记录',
    CONSENT_TIMEOUT: '确认窗被关掉或超时了，再点一次会重新询问',
    NOT_FOUND: '找不到这个帖子',
    INTERNAL: '对方内部出错了',
    CANCELLED: '面板关了，请求已取消'
};

const linkApi = {
    ready: false,
    info: null,
    at: 0,
    lastAt: 0,
    inflight: new Map(),
    coolUntil: 0,
    inited: false,
    lastPost: null,
    lastResult: '',
    confirmWrite: false
};
let linkApiShadow = null;

function linkApiId(prefix) {
    return String(prefix || 'pc') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function linkApiClient() {
    let id = '';
    let ver = '0';
    try { id = chrome.runtime.id || ''; } catch (e) { }
    try { ver = chrome.runtime.getManifest().version || '0'; } catch (e) { }
    return { id: id, name: 'PICKCAT Plus', version: ver };
}

function linkApiHas(action) {
    return !!(linkApi.info && Array.isArray(linkApi.info.actions) && linkApi.info.actions.indexOf(action) >= 0);
}

function linkApiPermOk(key) {
    if (!linkApi.info || !linkApi.info.perms) return true;
    return linkApi.info.perms[key] !== false;
}

function linkApiPageType() {
    return linkApi.info && linkApi.info.page && linkApi.info.page.type ? String(linkApi.info.page.type) : '';
}

function linkApiErrText(err) {
    if (!err) return '出错了';
    const code = String(err.code || '');
    const base = LINK_API_ERRORS[code] || (err.message || code || '出错了');
    if (code === 'RATE_LIMITED' && err.raw && err.raw.retryAfter) {
        return base + '（建议等 ' + Number(err.raw.retryAfter) + ' 秒）';
    }
    return base;
}

/* 底层发送：只发、不检查 ready（ping 自己要用） */
function linkApiPost(action, payload, timeoutMs) {
    return new Promise(function (resolve, reject) {
        const id = linkApiId(action.replace(/[^a-z]/gi, '').slice(0, 6));
        const timer = setTimeout(function () {
            linkApi.inflight.delete(id);
            reject({ code: 'TIMEOUT', message: '等 PickScribe 回话超时' });
        }, Math.max(800, Number(timeoutMs) || 8000));
        linkApi.inflight.set(id, { resolve: resolve, reject: reject, timer: timer, action: action });
        linkApi.lastAt = Date.now();
        try {
            window.postMessage({
                source: LINK_API_SOURCE,
                v: LINK_API_VERSION,
                id: id,
                action: action,
                payload: payload || {},
                ts: Date.now(),
                client: linkApiClient()
            }, location.origin);
        } catch (e) {
            clearTimeout(timer);
            linkApi.inflight.delete(id);
            reject({ code: 'BAD_REQUEST', message: '消息发不出去' });
        }
    });
}

/* 对外发送：限流 + ready 检查 */
function linkApiSend(action, payload, timeoutMs) {
    return new Promise(function (resolve, reject) {
        if (!linkApi.ready) {
            reject({ code: 'NOT_READY', message: '还没连上 PickScribe' });
            return;
        }
        const gap = 1200 - (Date.now() - linkApi.lastAt);
        setTimeout(function () {
            linkApiPost(action, payload, timeoutMs).then(resolve, reject);
        }, gap > 0 ? gap : 0);
    });
}

function linkApiPing() {
    return new Promise(function (resolve) {
        const delays = [0, 500, 1500, 4000, 8000];
        let i = 0;
        (function next() {
            if (i >= delays.length) { linkApi.ready = false; resolve(false); return; }
            linkApiPost('ping', {}, 300).then(function (data) {
                linkApi.ready = true;
                linkApi.info = data || {};
                linkApi.at = Date.now();
                resolve(true);
            }).catch(function () {
                i += 1;
                if (i >= delays.length) { linkApi.ready = false; resolve(false); return; }
                setTimeout(next, delays[i]);
            });
        })();
    });
}

function linkApiHandleAck(d) {
    const p = d.payload || {};
    const rid = String(p.replyTo || '');
    const pending = linkApi.inflight.get(rid);
    if (!pending) return;              // 不是我们在等的回包，丢掉（防页面脚本伪造）
    linkApi.inflight.delete(rid);
    clearTimeout(pending.timer);
    if (p.ok) {
        pending.resolve(p.data || {});
        return;
    }
    pending.reject({
        code: String(p.code || 'INTERNAL'),
        message: String(p.message || ''),
        once: p.once === true,
        duplicate: p.duplicate === true,
        raw: p
    });
}

function linkApiStart() {
    if (linkApi.inited) return;
    linkApi.inited = true;

    window.addEventListener('message', function (ev) {
        // 只认同页消息：浏览器里 ev.source 是本 window；少数环境（jsdom / 某些 iframe 代理）给 null，
        // 放行 null 但拒绝「来自别的 iframe」的 source。伪造者最多让状态显示错，拿不到任何数据。
        if (ev.source && ev.source !== window) return;
        const d = ev.data;
        if (!d || typeof d !== 'object') return;
        if (d.source !== 'pickscribe' || d.v !== LINK_API_VERSION) return;
        if (d.action === 'hello') {
            linkApi.info = d.payload || {};
            linkApi.ready = true;
            linkApi.at = Date.now();
            linkApiPaint();
            return;
        }
        if (d.action !== 'ack') return;
        linkApiHandleAck(d);
    });

    setTimeout(function () {
        linkApiPing().then(function () { linkApiPaint(); });
    }, 600);
}

function linkApiCancelAll() {
    linkApi.inflight.forEach(function (item) {
        clearTimeout(item.timer);
        try { item.reject({ code: 'CANCELLED', message: '面板关闭' }); } catch (e) { }
    });
    linkApi.inflight.clear();
}

/* ---------------- 联动页渲染 ---------------- */

const LINK_ACTION_LABELS = {
    'post.context': '读取当前帖子',
    'editor.read': '读取编辑器',
    'editor.write': '把 AI 结果写进编辑器',
    'post.summarize': 'AI 总结本帖',
    'ai.open': '唤起 PickScribe 助手',
    'post.open': '在浮层里打开帖子'
};

function linkApiPageLabel() {
    const t = linkApiPageType();
    const map = { editor: '编辑页', post: '帖子详情', feed: '信息流', search: '搜索页', profile: '个人主页', other: '其他页面' };
    return map[t] || (t ? t : '未知页面');
}

function linkApiActionsHtml() {
    if (!linkApi.info) return '';
    const list = ['post.context', 'editor.read', 'editor.write', 'post.summarize'];
    const rows = [];
    list.forEach(function (action) {
        const has = linkApiHas(action);
        let disabled = !has;
        let hint = '';
        if (has && action === 'post.context' && !linkApiPermOk('readPost')) { disabled = true; hint = '对方关了「允许第三方读取正文」'; }
        if (has && action === 'editor.read' && !linkApiPermOk('readEditor')) { disabled = true; hint = '对方关了「允许第三方读取编辑器」'; }
        if (has && action === 'editor.write' && !linkApiPermOk('writeEditor')) { disabled = true; hint = '对方关了「允许第三方写入编辑器」'; }
        if (has && action === 'post.summarize' && !linkApiPermOk('aiQuota')) { disabled = true; hint = '对方关了「允许消耗 AI 额度」'; }
        if (has && action === 'editor.write') {
            if (!linkApi.lastResult) { disabled = true; hint = '先让 AI 出一段结果（总结或润色）'; }
            else if (linkApi.confirmWrite) { hint = '再点一次确认插入 ' + linkApi.lastResult.length + ' 字'; }
        }
        rows.push(
            '<button class="link-btn" type="button" data-act="' + action + '"' +
            (disabled ? ' disabled' : '') +
            (hint ? ' title="' + escapeHtmlText(hint) + '"' : '') + '>' +
            escapeHtmlText((linkApi.confirmWrite && action === 'editor.write' ? '确认插入 ' + linkApi.lastResult.length + ' 字' : LINK_ACTION_LABELS[action])) +
            '</button>'
        );
    });
    return rows.join('');
}

function linkApiPaint() {
    const host = linkApiShadow;
    if (!host) return;
    const status = host.getElementById('linkStatus');
    const chips = host.getElementById('linkChips');
    const card = host.getElementById('linkApiCard');
    const pageEl = host.getElementById('linkApiPage');
    const acts = host.getElementById('linkActions');
    const srcCard = host.getElementById('linkSrcCard');
    const srcNow = host.getElementById('linkSrcNow');
    const btn = host.getElementById('linkBtn');
    if (!status) return;

    const info = linkApi.info;
    if (!info) {
        status.textContent = '还没检测到 PickScribe。它的可视化编辑器和 AI 助手和本扩展互补，装上就会自动发现，不需要配置。';
        status.classList.remove('on');
        if (chips) chips.innerHTML = '';
        if (card) card.hidden = true;
        if (srcCard) srcCard.hidden = true;
        if (btn) {
            btn.hidden = false;
            btn.textContent = '了解 PickScribe';
            btn.dataset.mode = 'repo';
        }
        linkPaintPeer();
        return;
    }

    status.textContent = '已连接 PickScribe v' + escapeHtmlText(String(info.version || '?')) +
        ' · 协议 v' + String((info.protocol && info.protocol.v) || 1) +
        ' · 当前在' + linkApiPageLabel();
    status.classList.add('on');
    if (btn) btn.hidden = true;
    if (chips) {
        const acts2 = Array.isArray(info.actions) ? info.actions.slice(0, 8) : [];
        chips.innerHTML = acts2.map(function (a) {
            return '<span class="link-chip">' + escapeHtmlText(a) + '</span>';
        }).join('');
    }
    if (card) card.hidden = false;
    if (pageEl) {
        pageEl.textContent = (info.editor && info.editor.available)
            ? '它的编辑器已就绪（' + String(info.editor.mode || 'rich') + '），读写都在编辑页生效。'
            : '能力按当前页面变化：帖子页能读正文，编辑页能读写编辑器。';
    }
    if (acts) acts.innerHTML = linkApiActionsHtml();
    if (srcCard) srcCard.hidden = false;
    if (srcNow) {
        if (!linkApiHas('post.context')) srcNow.textContent = '当前：对方不支持读正文，用本扩展直接读页面';
        else if (aiCfg.preferPeer === false) srcNow.textContent = '当前：本扩展直接读页面（你可以随时改回优先 PickScribe）';
        else srcNow.textContent = '当前：优先用 PickScribe 读正文，读不到再回落';
    }
    linkPaintPeer();
}

function linkApiShowMsg(text, ok) {
    const host = linkApiShadow;
    const el = host && host.getElementById('linkApiMsg');
    if (el) {
        el.textContent = text;
        el.classList.remove('link-ok', 'link-err');
        el.classList.add(ok ? 'link-ok' : 'link-err');
        return;
    }
    // 联动页不再放动作卡：结果直接说到角色面板的对话里
    try {
        if (aiPetRoot) {
            if (ok) aiPetBubble('ai', text);
            else aiPetBubble('err', text);
        }
    } catch (e) { }
}

function linkApiShowRaw(data) {
    const host = linkApiShadow;
    if (!host) return;
    const wrap = host.getElementById('linkRaw');
    const pre = host.getElementById('linkRawPre');
    if (!wrap || !pre) return;
    let text = '';
    try { text = JSON.stringify(data, null, 2).slice(0, 4000); } catch (e) { text = String(data); }
    pre.textContent = text;
    wrap.hidden = false;
}

/* ---------------- 动作 ---------------- */

async function linkApiDoContext() {
    try {
        const data = await linkApiSend('post.context', {}, 70000);
        linkApi.lastPost = data || null;
        linkApi.lastResult = String((data && data.body) || '');
        const title = String((data && data.title) || '(无标题)');
        const author = data && data.author ? String(data.author.username || data.author.id || '') : '';
        const len = Number((data && data.bodyLength) || linkApi.lastResult.length || 0);
        linkApiShowMsg('已读到《' + title.slice(0, 40) + '》' + (author ? ' · ' + author : '') + ' · ' + len + ' 字' +
            (data && data.bodyTruncated ? '（太长，对方只给了开头）' : ''), true);
        linkApiShowRaw(data);
        linkApiPaint();
    } catch (e) {
        linkApiShowMsg(linkApiErrText(e), false);
    }
}

async function linkApiDoReadEditor() {
    try {
        const data = await linkApiSend('editor.read', { format: 'markdown' }, 70000);
        linkApi.lastResult = String((data && data.content) || '');
        linkApiShowMsg('编辑器：' + Number(data.length || 0) + ' 字 · revision ' +
            String(data.revision || '').slice(0, 8) +
            (data.isEmpty ? ' · 空的' : '') + (data.dirty ? ' · 有未保存改动' : ''), true);
        linkApiShowRaw(data);
        linkApiPaint();
    } catch (e) {
        linkApiShowMsg(linkApiErrText(e), false);
    }
}

async function linkApiDoWrite() {
    const text = String(linkApi.lastResult || '');
    if (!text) { linkApiShowMsg('先让 AI 出一段结果，再写进去', false); return; }
    if (!linkApi.confirmWrite) {
        linkApi.confirmWrite = true;
        linkApiShowMsg('要往 PickScribe 的编辑器里插入 ' + text.length + ' 个字符（只插入，不会清空原文），再点一次确认', true);
        linkApiPaint();
        return;
    }
    linkApi.confirmWrite = false;
    try {
        const data = await linkApiSend('editor.write', { text: text, mode: 'insert' }, 70000);
        linkApiShowMsg('已插入 ' + Number(data.insertedLength || text.length) + ' 字，编辑器现在 ' + Number(data.length || 0) + ' 字', true);
        linkApiShowRaw(data);
    } catch (e) {
        linkApiShowMsg(linkApiErrText(e), false);
    }
    linkApiPaint();
}

async function linkApiDoSummarize() {
    linkApiShowMsg('正在让 PickScribe 总结，可能要等一会儿…', true);
    try {
        const data = await linkApiSend('post.summarize', {}, 165000);
        const text = String((data && data.summary) || '');
        linkApi.lastResult = text;
        linkApiShowMsg((data && data.cached ? '命中缓存：' : '总结完成：') + text.slice(0, 300) + (text.length > 300 ? '…' : ''), true);
        linkApiShowRaw(data);
        linkApiPaint();
    } catch (e) {
        linkApiShowMsg(linkApiErrText(e), false);
    }
}

function linkApiAction(action) {
    if (action === 'post.context') { linkApiDoContext(); return; }
    if (action === 'editor.read') { linkApiDoReadEditor(); return; }
    if (action === 'editor.write') { linkApiDoWrite(); return; }
    if (action === 'post.summarize') { linkApiDoSummarize(); return; }
}

function linkApiBindUi() {
    const host = linkApiShadow;
    if (!host) return;
    const acts = host.getElementById('linkActions');
    if (acts && !acts.dataset.bound) {
        acts.dataset.bound = '1';
        acts.addEventListener('click', function (ev) {
            const b = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
            if (!b || b.disabled) return;
            linkApiAction(b.getAttribute('data-act'));
        });
    }
    const seg = host.getElementById('aiSrcSeg');
    if (seg && !seg.dataset.bound) {
        seg.dataset.bound = '1';
        const paintSeg = function () {
            const prefer = aiCfg.preferPeer !== false;
            Array.prototype.forEach.call(seg.querySelectorAll('[data-src]'), function (b) {
                const on = (b.getAttribute('data-src') === 'peer') === prefer;
                b.classList.toggle('on', on);
                b.setAttribute('aria-pressed', on ? 'true' : 'false');
            });
            const now = host.getElementById('aiSrcNow');
            if (now) {
                if (!linkApiHas('post.context')) now.textContent = '当前没连上 PickScribe 的读正文能力，只能用本扩展读页面';
                else now.textContent = prefer ? '当前：优先用 PickScribe 的正文，读不到再回落' : '当前：只用本扩展读页面';
            }
        };
        seg.addEventListener('click', function (ev) {
            const b = ev.target && ev.target.closest ? ev.target.closest('[data-src]') : null;
            if (!b) return;
            const on = b.getAttribute('data-src') === 'peer';
            aiCfg.preferPeer = on;
            try {
                chrome.storage.local.get([AI_CFG_KEY], function (res) {
                    const cfg = Object.assign({}, AI_DEFAULT, (res && res[AI_CFG_KEY]) || {});
                    cfg.preferPeer = on;
                    chrome.storage.local.set({ pickcat_ai_cfg: cfg });
                });
            } catch (e) { }
            paintSeg();
            linkApiPaint();
        });
        paintSeg();
    }
}

/* AI 面板里的「唤起 PickScribe」按钮显隐（由 linkApiPaint / aiQuick 调用） */
function linkPaintPeer() {
    if (!aiPetRoot) return;
    const chip = aiPetRoot.getElementById('petPeer');
    if (chip) {
        const has = linkApiHas('ai.open');
        chip.hidden = !has;
        const t = linkApiPageType();
        const onlyEditor = t && t !== 'editor';
        chip.disabled = !!onlyEditor;
        chip.title = onlyEditor ? 'PickScribe 的写作助手只在编辑页能开' : '让 PickScribe 打开它的写作助手';
    }
    linkPaintPeerActs();
}

/* AI 面板里的「对方能力」按钮：读正文 / 读编辑器 / 写编辑器 / 请求对方总结 */
function linkPaintPeerActs() {
    if (!aiPetRoot) return;
    const box = aiPetRoot.getElementById('petPeerActs');
    if (!box) return;
    const info = linkApi.info;
    if (!linkApi.ready || !info) { box.hidden = true; box.innerHTML = ''; return; }

    const t = linkApiPageType();
    const defs = [
        { act: 'post.context', label: '读当前帖子', need: 'readPost', on: t === 'post' || t === 'feed' },
        { act: 'editor.read', label: '读编辑器', need: 'readEditor', on: t === 'editor' },
        { act: 'editor.write', label: '写进编辑器', need: 'writeEditor', on: t === 'editor' },
        { act: 'post.summarize', label: '让它总结', need: 'aiQuota', on: true }
    ];
    const rows = [];
    defs.forEach(function (d) {
        if (!d.on || !linkApiHas(d.act)) return;
        let disabled = false;
        let hint = '';
        if (!linkApiPermOk(d.need)) { disabled = true; hint = '对方关了这项权限'; }
        if (d.act === 'editor.write' && !linkApi.lastResult) { disabled = true; hint = '先让我出一段结果（总结或润色）'; }
        if (d.act === 'editor.write' && linkApi.confirmWrite) hint = '再点一次确认插入 ' + linkApi.lastResult.length + ' 字';
        rows.push('<button class="pp-chip" data-pact="' + d.act + '"' +
            (disabled ? ' disabled' : '') +
            (hint ? ' title="' + escapeHtmlText(hint) + '"' : '') + '>' +
            escapeHtmlText(d.act === 'editor.write' && linkApi.confirmWrite ? '确认写入' : d.label) + '</button>');
    });
    if (!rows.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = rows.join('');
    if (!box.dataset.bound) {
        box.dataset.bound = '1';
        box.addEventListener('click', function (ev) {
            const b = ev.target && ev.target.closest ? ev.target.closest('[data-pact]') : null;
            if (!b || b.disabled) return;
            linkApiAction(b.getAttribute('data-pact'));
        });
    }
}

function linkApiMount(host) {
    linkApiShadow = host;
    linkApiBindUi();
    linkApiStart();
    linkApiPaint();
}

// ==========================================
// 主程序：启动与初始化
// ==========================================
function loadAllConfigs(callback) {
    chrome.storage.local.get([
        'pickcatBgUrl', 'pickcatBgBase64', 'pickcatMaskEnabled', 'pickcatCursor', 'pickcatCustomCursor', 'pickcatLogo',
        'pickcatLogoLight', 'pickcatLogoDark', 'pickcatLogoSplit', 'pickcatSiteTheme',
        'pickcatHideCat', 'pickcatKitten4', 'pickcatCategoryList', 'pickcatCreationGrid', CLAIMS_KEY,
        'pickcatShortcutOn', 'pickcatCustomLinks', 'pickcatEditors',
        'pickcat_dev_mode'
    ], (res) => {
        const devNow = res.pickcat_dev_mode === true;
        const devChanged = devNow !== PICKCAT_DEV;
        PICKCAT_DEV = devNow;
        if (devChanged && devPushHook) {
            try { devPushHook(); } catch (e) { }
        }
        if (devChanged) {
            console.info('[PICKCAT Plus] v' + pickcatVersion() + (PICKCAT_DEV ? ' · 开发者模式已开启，详细信息会打印在这里' : ' · 开发者模式已关闭'));
        }
        pickcatBanner();
        // 插件租约覆盖：只在内存里生效，不碰用户存的原始值
        const claims = (res[CLAIMS_KEY] && typeof res[CLAIMS_KEY] === 'object') ? res[CLAIMS_KEY] : {};
        const pick = (key, fallback) => claimedValue(claims, key, fallback);

        config.hideCat = pick('pickcatHideCat', res.pickcatHideCat === true) === true;
        config.kitten4 = pick('pickcatKitten4', res.pickcatKitten4 === true) === true;
        config.categoryList = pick('pickcatCategoryList', res.pickcatCategoryList === true) === true;
        config.creationGrid = pick('pickcatCreationGrid', res.pickcatCreationGrid === true) === true;

        // 创作入口的细项：不参与主题接管，直接读
        config.shortcutOn = (res.pickcatShortcutOn && typeof res.pickcatShortcutOn === 'object') ? res.pickcatShortcutOn : {};
        config.customLinks = Array.isArray(res.pickcatCustomLinks) ? res.pickcatCustomLinks : [];
        config.editors = sanitizeEditors(res.pickcatEditors);

        config.bgUrl = pick('pickcatBgUrl', res.pickcatBgUrl || '');
        config.bgBase64 = pick('pickcatBgBase64', res.pickcatBgBase64 || '');
        config.maskEnabled = pick('pickcatMaskEnabled', res.pickcatMaskEnabled === true) === true;

        applyBackground(config.bgUrl, config.bgBase64, config.maskEnabled);
        
        let cursorStyle = pick('pickcatCursor', res.pickcatCursor || 'default'); 
        if (['style4', 'style5'].includes(cursorStyle)) cursorStyle = 'default';
        injectCursorStyle(cursorStyle, pick('pickcatCustomCursor', res.pickcatCustomCursor || '')); 

        applyHideCat(config.hideCat);
    config.logo = res.pickcatLogo || '';
    config.logoLight = res.pickcatLogoLight || '';
    config.logoDark = res.pickcatLogoDark || '';
    config.logoSplit = res.pickcatLogoSplit === true;
    config.siteTheme = res.pickcatSiteTheme || null;
    applyLogo();
    applySiteTheme();
        if (!config.kitten4) { removeKitten4(); removeKitten3(); }
        injectKitten4();
        injectKitten3();
        // 创作入口：显示 / 排序 / 改名 / 改简介 / 换图标，站点自带与扩展自带一起落地
        applyEditorEntries();
        transformCreationCards();
        transformCategoriesToList();
        
        syncShadowTheme();
        
        if (callback) callback();
    });
}

let lastSiteTheme = null;   // 记录上一次同步给工坊页的明暗，避免来回写 storage
function syncShadowTheme() {
    const host = document.getElementById('pickcat-settings-host');
    if (!host) return;
    if (isDarkMode()) {
        host.classList.add('pickcat-dark');
    } else {
        host.classList.remove('pickcat-dark');
    }
    // 工坊整页是独立的扩展页，拿不到站点 DOM，只能靠这个键知道现在该亮还是该暗
    const nowTheme = isDarkMode() ? 'dark' : 'light';
    if (nowTheme !== lastSiteTheme) {
        lastSiteTheme = nowTheme;
        try { chrome.storage.local.set({ pickcat_site_theme: nowTheme }); } catch (e) {}
    }
    checkThemeModeHint();
}

// ★ 核心修复：判空保护，确保 body 存在才监听
const themeObserver = new MutationObserver(() => {
    syncShadowTheme();
    loadAllConfigs();
});
if (document.documentElement) {
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
}
if (document.body) {
    themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });
}

function startApp() {
    if (!document.body) { setTimeout(startApp, 50); return; }
    
    // 如果之前没监听到 body，这里补上
    if (document.body && !themeObserver._bodyObserved) {
        themeObserver.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });
        themeObserver._bodyObserved = true;
    }

    initSuffixModule(); 
    processLinks();
    loadAllConfigs();
    try { aiEditBind(); } catch (e) {}
    aiLoadConfig(function () { try { aiPetMount(); aiRouteWatchStart(); } catch (e) {} });
    createSettingsPanel(); 

    const observer = new MutationObserver(() => { 
        processLinks();
        setTimeout(() => {
            injectKitten4();
            injectKitten3();
            applyEditorEntries();
            applyLogo();
            transformCreationCards(); 
            transformCategoriesToList();
        }, 100); 
    });
    observer.observe(document.body, { childList: true, subtree: true });
}

startApp();

// 系统亮/暗切换时，实时同步遮罩与设置面板配色（网站未显式声明主题时才生效）
try {
    const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemThemeChange = () => {
        syncShadowTheme();
        applyBackground(config.bgUrl, config.bgBase64, config.maskEnabled);
    };
    if (systemThemeQuery.addEventListener) {
        systemThemeQuery.addEventListener('change', onSystemThemeChange);
    } else if (systemThemeQuery.addListener) {
        systemThemeQuery.addListener(onSystemThemeChange);
    }
} catch (e) { /* 环境不支持 matchMedia 时忽略 */ }

chrome.storage.onChanged.addListener((changes) => {
    if (
        changes.pickcatBgUrl || changes.pickcatBgBase64 || changes.pickcatMaskEnabled || 
        changes.pickcatCursor || changes.pickcatCustomCursor ||
        changes.pickcatHideCat || changes.pickcatKitten4 || 
        changes.pickcatCategoryList || changes.pickcatCreationGrid ||
        changes.pickcatShortcutOn || changes.pickcatCustomLinks || changes.pickcatEditors
    ) { 
        loadAllConfigs(); 
    }
});

// ==========================================
// 模块 6：创意工坊（主题 = 纯数据，插件 = 沙盒 code）
// ==========================================
const WS_STATE_KEY = 'pickcat_ws_state';
const WS_DATA_PREFIX = 'pickcat_ws_data_';
// 免责协议的版本号：内容有实质变化时 +1，所有用户会重新签一次
const CONSENT_KEY = 'pickcat_ws_consent';
const CONSENT_VERSION = 1;

const WS_PERM_DEFS = {
    'dom-read': { level: 'low', icon: '👀', label: '读取页面文字', desc: '只读当前页面的可见文字（用来取帖子正文）' },
    'ui-interaction': { level: 'low', icon: '🧩', label: '添加界面元素', desc: '在你页面上加按钮和结果卡片，不会改动站点原有元素' },
    'notify': { level: 'low', icon: '🔔', label: '弹出提示', desc: '右下角小提示，点一下就没' },
    'clipboard-write': { level: 'mid', icon: '📋', label: '写入剪贴板', desc: '只能写，不能读你剪贴板里的其他内容' },
    'storage': { level: 'mid', icon: '💾', label: '保存自己的配置', desc: '只写在插件自己的命名空间，读不到 PICKCAT 的其他设置' },
    'network': { level: 'high', icon: '🌐', label: '联网', desc: '仅限清单里声明的域名，白名单之外的请求会被硬拦' },
    // DOM 桥（锚点 + 子树代理）已经实装：声明 dom-write 必须给 anchor，
    // 申请 dom-global 才能动锚点之外的整页结构。
    'dom-write': { level: 'high', icon: '✏️', label: '改动页面（锚点内）', desc: '只能改它自己声明的那个区域，比如发帖编辑区' },
    'dom-global': { level: 'high', icon: '💥', label: '改动整个页面', desc: '不限于锚点，可以重写整页结构，风险最高' }
};

const Workshop = (function () {
    let shadow = null;
    let els = {};
    let catalog = [];
    let state = { installed: {}, safeMode: false, pausedSkin: null };
    let pluginData = {};
    let filterCat = 'all';
    let keyword = '';
    let pendingConfirm = null;

    let frame = null;
    let frameReady = false;
    let readyResolvers = [];
    let cardSeq = 0;
    let pageStyleInjected = false;

    /* ---------------- 小工具 ---------------- */

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function get(keys) {
        return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
    }

    function set(obj) {
        return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
    }

    function remove(keys) {
        return new Promise((resolve) => chrome.storage.local.remove(keys, resolve));
    }

    function saveState() {
        return set({ [WS_STATE_KEY]: state });
    }

    function savePluginData(id) {
        return set({ [WS_DATA_PREFIX + id]: pluginData[id] || {} });
    }

    // 统一走页面级提示框（站点同款：右下角升起、卡片式）
    function toast(text, ms, opts) {
        const raw = String(text == null ? '' : text);
        // 行首的 emoji 交给图标去表达，正文里删掉，免得「图标 + emoji」重复
        const clean = raw.replace(/^(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{1F1E6}-\u{1F1FF}\uFE0F])+\s*/u, '');
        const tone = (opts && opts.tone) || (/失败|错误|不能|不可|无响应|被拦截|已停用|应急逃生|下架|未就绪/.test(clean) ? 'warn' :
            (/成功|已保存|已安装|已添加|已复制|已更新|已启用|已卸载/.test(clean) ? 'ok' : 'info'));
        pageToast(clean || raw, Object.assign({}, opts, { ms: ms || 3200, tone: tone }));
    }
    /* ---------------- 清单（内置 + 社区远程，零服务器：GitHub raw + jsDelivr 兜底） ---------------- */

    // 源顺序很重要：raw.githubusercontent 的缓存只有 5 分钟，推完等一会儿就能拿到新的；
    // jsDelivr 边缘缓存 12 小时（s-maxage=43200）且换 query 串也不刷新，只能靠 purge 工具，
    // 所以它退到最后当兜底 —— raw 被墙的用户照样能用。
    const CDN_BASES = [
        'https://raw.githubusercontent.com/lszh2012/Pickcat-Plus/main/',
        'https://raw.githubusercontent.com/lszh2012/Pickcat-Plus/master/',
        'https://cdn.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/',
        'https://fastly.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/',
        'https://gcore.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/',
        'https://testingcf.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/'
    ];
    // 手动「同步」时再加两个冷门镜像，尽量把最新内容捞回来
    function cdnBases() {
        return CDN_BASES.slice();
    }
    const CATALOG_CACHE_KEY = 'pickcat_ws_catalog_cache';
    const REVOKED_CACHE_KEY = 'pickcat_ws_revoked';
    const CATALOG_TTL = 24 * 60 * 60 * 1000;
    const CATALOG_SOFT_TTL = 10 * 60 * 1000;
    const CATALOG_LOCAL_TTL = 30 * 60 * 1000;
    const REPO_URL = 'https://github.com/lszh2012/Pickcat-Plus';
    const APPLY_KEYS = ['pickcatBgUrl', 'pickcatBgBase64', 'pickcatMaskEnabled', 'pickcatCursor', 'pickcatCustomCursor'];
    const ID_RE = /^[a-z0-9][a-z0-9._-]{1,48}$/;
    const PATH_RE = /^[A-Za-z0-9._\/-]+$/;
    const HOST_RE = /^(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;
    let remoteMerged = 0;
    let remoteSyncedAt = 0;
    let remoteUpdated = '';
    // 撤回表：id -> { reason, at }。命中即「不再运行 / 不再允许安装」。
    // 这是「维护者只有周末能上电脑」这个约束下唯一的保险：撤一条只要改一行 JSON。
    let revoked = {};
    let revokedAt = 0;

    function str(v, max) {
        return String(v == null ? '' : v).slice(0, max);
    }

    // 解析插件要「接管」的设置项（claims）
    function parseClaims(list) {
        if (!Array.isArray(list)) return undefined;
        const out = [];
        const seen = {};
        for (let i = 0; i < list.length && out.length < CLAIM_MAX; i++) {
            const c = list[i];
            if (!c || typeof c !== 'object') continue;
            const key = str(c.key, 40);
            if (!CLAIM_KEY_TYPES[key] || seen[key]) continue;
            const v = claimValueOk(key, c.value);
            if (v === undefined) continue;
            seen[key] = 1;
            out.push({ key: key, value: v, label: str(c.label, 60) || key, reason: str(c.reason, 80) });
        }
        return out.length ? out : undefined;
    }

    // 装饰件：只能从能力目录里挑零件、只能调有限的几个参数。
    // 清单里写一个不存在的类型，直接丢掉（不报错，免得整份主题装不上）。
    const DECOR_TYPES = ['corner-web'];

    function parseDecor(list) {
        if (!Array.isArray(list)) return undefined;
        const out = [];
        const seen = {};
        for (let i = 0; i < list.length && out.length < 4; i++) {
            const raw = list[i];
            const opt = (typeof raw === 'string') ? { type: raw } : (raw && typeof raw === 'object' ? raw : null);
            if (!opt) continue;
            const type = str(opt.type, 30);
            if (DECOR_TYPES.indexOf(type) === -1 || seen[type]) continue;
            seen[type] = 1;
            const item = { type: type };
            if (typeof opt.opacity === 'number' && isFinite(opt.opacity)) {
                item.opacity = Math.max(0, Math.min(1, opt.opacity));
            }
            if (typeof opt.color === 'string' && opt.color.length <= 40 &&
                /^[#a-zA-Z0-9(),.%\s]{3,40}$/.test(opt.color)) {
                item.color = opt.color;
            }
            if (opt.emoji === false) item.emoji = false;
            out.push(item);
        }
        return out.length ? out : undefined;
    }

    // 远程来的东西一律当不可信输入：字段白名单 + 长度上限 + 路径校验
    function sanitizeItem(raw, base) {
        if (!raw || typeof raw !== 'object') return null;
        const id = str(raw.id, 50);
        if (!ID_RE.test(id)) return null;
        const type = raw.type === 'theme' ? 'theme' : (raw.type === 'plugin' ? 'plugin' : '');
        if (!type) return null;

        const trusted = TRUSTED_COMMUNITY_IDS.indexOf(id) >= 0;
        const anchors = Array.isArray(raw.anchor)
            ? raw.anchor.filter((a, i, arr) => DOM_ANCHOR_KINDS.indexOf(a) >= 0 && arr.indexOf(a) === i).slice(0, 4)
            : [];
        const item = {
            id: id,
            type: type,
            name: str(raw.name, 40) || id,
            emoji: str(raw.emoji, 8) || '📦',
            category: str(raw.category, 20) || 'other',
            author: str(raw.author, 40) || '匿名',
            version: str(raw.version, 20) || '1.0.0',
            desc: str(raw.desc, 240),
            // hidden：不在工坊列表里展示，只留给开发自测（已装的仍然会跑，
            // 卸载后不会再出现在「已下架」区，因为它本来就没上架）
            hidden: raw.hidden === true,
            mode: (raw.mode === 'dark' || raw.mode === 'light') ? raw.mode : 'any',
            // 社区条目永远不能自称「官方 / 已审核」；白名单里的官方示例除外
            verified: trusted ? 'official' : 'unverified',
            source: 'community',
            trusted: trusted,
            __base: base
        };
        // 图标：emoji / 官方图床直链 / 小 data URI，其余丢弃
        const rawIcon = typeof raw.icon === 'string' ? raw.icon.trim() : '';
        if (rawIcon && rawIcon.length <= 26000 && (rawIcon.length <= 4 || DATA_IMG_RE.test(rawIcon) || imgUrlOk(rawIcon))) {
            item.icon = rawIcon;
        }
        if (raw.preview && typeof raw.preview === 'object' && imgUrlOk(raw.preview.image)) {
            item.preview = Object.assign({}, item.preview, { image: String(raw.preview.image).trim() });
        }
        const claims = parseClaims(raw.claims);
        if (claims) item.claims = claims;

        if (type === 'theme') {
            const src = (raw.apply && typeof raw.apply === 'object') ? raw.apply : {};
            const apply = {};
            APPLY_KEYS.forEach((k) => {
                if (src[k] === undefined || src[k] === null) return;
                if (k === 'pickcatMaskEnabled') { apply[k] = src[k] === true; return; }
                const v = str(src[k], k === 'pickcatBgBase64' ? 200000 : 20000);
                if (v) apply[k] = v;
            });
            item.apply = apply;
            if (typeof raw.cssFile === 'string' && raw.cssFile.length <= 200 &&
                PATH_RE.test(raw.cssFile) && /\.css$/i.test(raw.cssFile) && raw.cssFile.indexOf('..') === -1) {
                item.cssFile = raw.cssFile;
            }
            if (typeof raw.css === 'string' && raw.css.length <= 65536) item.css = raw.css;
            // 主题至少要有一样「能看出效果」的东西：样式表、装饰件，或 apply 里的设置项
            // （官方示例 theme-neon 就是只有 apply、没有 CSS 的最简形态）
            const decor = parseDecor(raw.decor);
            if (decor) item.decor = decor;
            // 主题自己用 CSS 画整页背景时声明它，扩展会把站点那层不透明外壳让开
            if (raw.pageBackground === true) item.pageBackground = true;
            if (!item.cssFile && !item.css && !decor && !Object.keys(item.apply).length) return null;
            item.htmlClass = (typeof raw.htmlClass === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(raw.htmlClass))
                ? raw.htmlClass : ('pickcat-theme-' + String(id).replace(/^theme[-_]/i, ''));
            return item;
        }

        // 插件
        const perms = Array.isArray(raw.permissions) ? raw.permissions.filter((p) => WS_PERM_DEFS[p]) : [];
        const hosts = Array.isArray(raw.hosts)
            ? raw.hosts.filter((h) => typeof h === 'string' && HOST_RE.test(h)).slice(0, 12) : [];
        if (perms.indexOf('network') !== -1 && !hosts.length) return null;   // 要联网必须给白名单
        // 想改页面，就得说清楚改哪儿：要么给锚点，要么申请 dom-global（整页）
        const wantsWrite = perms.indexOf('dom-write') !== -1 || perms.indexOf('dom-global') !== -1;
        if (wantsWrite && !anchors.length && perms.indexOf('dom-global') === -1) return null;
        item.permissions = perms;
        item.hosts = hosts;
        item.anchor = anchors;

        const codePath = (typeof raw.entry === 'string' && PATH_RE.test(raw.entry) && /\.js$/i.test(raw.entry)) ? raw.entry
            : (typeof raw.url === 'string' && PATH_RE.test(raw.url) && /\.js$/i.test(raw.url) ? raw.url : '');
        if (!codePath || codePath.indexOf('..') !== -1) return null;
        item.entry = codePath;
        if (typeof raw.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(raw.sha256)) item.sha256 = raw.sha256.toLowerCase();

        if (Array.isArray(raw.settings)) {
            const TYPES = ['text', 'password', 'select', 'number', 'switch'];
            const fields = raw.settings.filter((f) => f && ID_RE.test(str(f.key, 50))).slice(0, 12).map((f) => {
                const type = TYPES.indexOf(f.type) >= 0 ? f.type : 'text';
                const out = {
                    key: str(f.key, 50),
                    label: str(f.label, 40) || str(f.key, 50),
                    type: type,
                    placeholder: str(f.placeholder, 60),
                    hint: str(f.hint, 80)
                };
                if (type === 'switch') {
                    out.default = !!f.default;
                } else if (type === 'number') {
                    out.default = typeof f.default === 'number' ? f.default : 0;
                    if (typeof f.min === 'number') out.min = f.min;
                    if (typeof f.max === 'number') out.max = f.max;
                } else if (type === 'select') {
                    const opts = (Array.isArray(f.options) ? f.options : []).slice(0, 20).map((o) => {
                        if (o && typeof o === 'object') {
                            const value = str(o.value, 60);
                            if (!value) return null;
                            return { value: value, label: str(o.label, 40) || value };
                        }
                        const v = str(o, 60);
                        return v ? v : null;
                    }).filter(Boolean);
                    if (!opts.length) return null;          // 没有可选项的 select 直接丢掉
                    out.options = opts;
                    out.default = str(f.default, 60) || (typeof opts[0] === 'object' ? opts[0].value : opts[0]);
                } else {
                    out.default = str(f.default, 300);
                }
                return out;
            }).filter(Boolean);
            if (fields.length) item.settings = fields;
        }
        return item;
    }

    // 绝对路径拼到条目自己的源上（内置用 chrome-extension://，社区用 jsDelivr）
    function assetUrl(item, rel) {
        if (!rel) return '';
        if (item.__base) return item.__base + String(rel).replace(/^\.?\//, '');
        return chrome.runtime.getURL(rel);
    }

    // 样式表的红线检查：CSS 也能干坏事（外链追踪、老 IE 的 expression 之类）
    function cssProblem(css) {
        if (!css) return '样式为空';
        if (css.length > 65536) return '样式超过 64KB';
        // 先去注释再查，否则注释里提一句 @import 就被误杀了
        const body = css.replace(/\/\*[\s\S]*?\*\//g, '');
        const banned = [/@import/i, /behavior\s*:/i, /expression\s*\(/i, /-moz-binding/i, /javascript\s*:/i, /<\/?script/i];
        for (let i = 0; i < banned.length; i++) {
            if (banned[i].test(body)) return '样式里含有被禁止的写法';
        }
        const urls = body.match(/url\(\s*['"]?[^)'"]*/gi) || [];
        for (let i = 0; i < urls.length; i++) {
            const v = urls[i].replace(/url\(\s*['"]?/i, '').trim();
            if (!/^data:/i.test(v)) return '样式引用了外部资源';
        }
        return '';
    }

    async function fetchJson(url, ms) {
        const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        const timer = setTimeout(() => { if (ctrl) { try { ctrl.abort(); } catch (e) { /* ignore */ } } }, ms || 5000);
        // raw.githubusercontent.com 的 max-age 是 300 秒，而且 GB 级代理/运营商可能缓存更久。
        // 光靠 cache:'no-store' 不能 100% 保证拿到新内容，所以再拼一个时间戳把 URL 本身变掉。
        const bust = /^https?:/i.test(url) ? (url + (url.indexOf('?') >= 0 ? '&' : '?') + '_pcb=' + Date.now()) : url;
        try {
            const res = await fetch(bust, ctrl ? { signal: ctrl.signal, cache: 'no-store' } : { cache: 'no-store' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return await res.json();
        } finally {
            clearTimeout(timer);
        }
    }

    async function fetchCommunity() {
        let lastErr = null;
        const bases = cdnBases();
        for (let i = 0; i < bases.length; i++) {
            const base = bases[i];
            try {
                const json = await fetchJson(base + 'workshop/community.json', 8000);
                const raw = Array.isArray(json && json.items) ? json.items : [];
                return { items: raw.slice(0, 200), base: base, updated: str(json && json.updated, 40), local: 0 };
            } catch (e) {
                lastErr = e;
                // 用 console.info 而不是 warn：源站偶尔抽风/超时属于正常降级，
                // 用 warn 会被 Chrome 记进 chrome://extensions 的「错误」页，吓到用户。
                const why = (e && e.name === 'AbortError') ? '请求超时' : ((e && e.message) || String(e));
                dbg('[pickcat-workshop] 该源暂不可用，换下一个：' + base + '（' + why + '）');
            }
        }
        // 六个源都挂了（或者仓库还没推上去）：退回扩展自带的 community.json，
        // 这样刚装上的用户也能立刻看到社区主题，等 CDN 通了再自动换成最新的
        try {
            const res = await fetch(chrome.runtime.getURL('workshop/community.json'));
            const json = await res.json();
            const raw = Array.isArray(json && json.items) ? json.items : [];
            dbg('[pickcat-workshop] 已回退到本地 community.json（' + raw.length + ' 条）');
            return { items: raw.slice(0, 200), base: '', updated: str(json && json.updated, 40), local: 1 };
        } catch (e) {
            throw lastErr || e;
        }
    }

    /* ---------------- 撤回表（revoked） ---------------- */

    // 维护者把条目 id 写进 workshop/revoked.json，客户端最多 10 分钟就能停用它。
    // 这是「事前审核」的替代品：宁可事后秒撤，也不让作者等一个周末。
    function sanitizeRevoked(json) {
        const out = {};
        const src = (json && json.items && typeof json.items === 'object') ? json.items : {};
        Object.keys(src).slice(0, 500).forEach((id) => {
            if (!ID_RE.test(id)) return;
            const v = src[id] || {};
            out[id] = { reason: str(v.reason, 120) || '维护者已下架该条目', at: str(v.at, 40) };
        });
        return out;
    }

    async function fetchRevoked() {
        const bases = cdnBases();
        for (let i = 0; i < bases.length; i++) {
            try {
                const json = await fetchJson(bases[i] + 'workshop/revoked.json', 6000);
                return { items: sanitizeRevoked(json), base: bases[i] };
            } catch (e) { /* 没这个文件、或者这个源挂了，试下一个 */ }
        }
        try {
            const res = await fetch(chrome.runtime.getURL('workshop/revoked.json'), { cache: 'no-store' });
            if (!res.ok) return null;
            return { items: sanitizeRevoked(await res.json()), base: 'local' };
        } catch (e) {
            return null;
        }
    }

    async function loadRevoked(force) {
        if (!force) {
            try {
                const cached = (await get([REVOKED_CACHE_KEY]))[REVOKED_CACHE_KEY];
                if (cached && cached.items) {
                    revoked = cached.items;
                    revokedAt = cached.at || 0;
                }
                if (cached && Date.now() - (cached.at || 0) < CATALOG_SOFT_TTL) return;
            } catch (e) { /* 缓存坏了就当没有 */ }
        }
        const got = await fetchRevoked();
        if (!got) return;   // 拉不到就沿用已有的，绝不因为网络问题把「下架」当成「恢复」
        revoked = got.items;
        revokedAt = Date.now();
        try {
            await set({ [REVOKED_CACHE_KEY]: { items: revoked, at: revokedAt } });
        } catch (e) { /* ignore */ }
        await enforceRevoked();
    }

    function isRevoked(id) {
        return !!(revoked && revoked[id]);
    }

    // 已装的东西被撤回了：插件停用 + 清 UI，主题还原
    async function enforceRevoked() {
        if (!state.installed) return;
        const hits = Object.keys(revoked || {}).filter((id) => state.installed[id]);
        if (!hits.length) return;
        let changed = false;
        for (let i = 0; i < hits.length; i++) {
            const id = hits[i];
            const rec = state.installed[id] || {};
            const info = revoked[id] || {};
            if (rec.revoked) continue;
            rec.revoked = true;
            rec.revokeReason = info.reason || '维护者已下架该条目';
            delete rec.enabled;
            changed = true;
            if (rec.type === 'plugin') {
                removePluginUi(id);
            }
            toast('⛔「' + (rec.name || id) + '」已被下架：' + rec.revokeReason, 9000);
        }
        if (changed) {
            await saveState();
            render();
        }
    }

    function applyCommunity(payload, builtinIds) {
        const kept = catalog.filter((i) => i.source !== 'community');
        const items = (payload.items || []).filter((i) => i && i.id && !builtinIds[i.id]);
        catalog = kept.concat(items);
        remoteMerged = items.length;
        remoteSyncedAt = payload.at || 0;
        remoteUpdated = payload.updated || '';
    }

    async function refreshCommunity(builtinIds) {
        try {
            const got = await fetchCommunity();
            const builtin = builtinIds || {};
            if (!builtinIds) {
                catalog.forEach((i) => { if (i.source !== 'community') builtin[i.id] = 1; });
            }
            const items = [];
            const seen = {};
            got.items.forEach((raw) => {
                const it = sanitizeItem(raw, got.base);
                if (!it) {
                    // 方便投稿者自查：坏条目会被静默丢掉，但控制台留个线索（info 不进错误页）
                    dbg('[pickcat-workshop] 丢弃不合格的社区条目：', raw && raw.id, raw && (raw.cssFile || raw.entry));
                    return;
                }
                if (seen[it.id] || builtin[it.id]) return;
                seen[it.id] = 1;
                items.push(it);
            });
            const payload = { at: Date.now(), base: got.base, updated: got.updated, local: got.local ? 1 : 0, items: items };
            applyCommunity(payload, builtin);
            await set({ [CATALOG_CACHE_KEY]: payload });
            await loadRevoked(true);
            render();
            dbg('[pickcat-workshop] 社区清单：源=' + got.base + ' updated=' + (got.updated || '-') + ' 条目=' + items.length +
                ' 已下架=' + Object.keys(revoked).length);
            return 'ok';
        } catch (e) {
            dbg('[pickcat-workshop] 社区清单拉取失败：', e && e.message || e);
            return 'fail';
        }
    }

    async function loadCatalog() {
        // 1) 内置清单：永远可用，社区挂了也不影响
        try {
            const res = await fetch(chrome.runtime.getURL('workshop/builtin.json'));
            const json = await res.json();
            catalog = (Array.isArray(json.items) ? json.items : []).map((i) => Object.assign({ source: 'builtin', __base: '' }, i));
        } catch (e) {
            catalog = [];
            toast('工坊清单加载失败：' + (e && e.message || e));
        }
        const builtinIds = {};
        catalog.forEach((i) => { builtinIds[i.id] = 1; });

        // 2) 社区清单：先用缓存，过期再拉（拉失败就静默只有内置）
        try {
            const cached = (await get([CATALOG_CACHE_KEY]))[CATALOG_CACHE_KEY];
            // 本地回退的缓存只信 30 分钟，之后就重试 CDN（万一只是网络抖动）
            const ttl = cached && cached.local ? CATALOG_LOCAL_TTL : CATALOG_TTL;
            if (cached && Array.isArray(cached.items) && Date.now() - (cached.at || 0) < ttl) {
                const stamped = cached.items.map((i) => Object.assign({ at: cached.at }, i));
                applyCommunity({ items: stamped, at: cached.at }, builtinIds);
                loadRevoked(false);   // 撤回表先读缓存，过期了它自己会去拉
                if (Date.now() - (cached.at || 0) > CATALOG_SOFT_TTL) refreshCommunity(builtinIds);
                return;
            }
        } catch (e) { /* 缓存坏了就当没有 */ }

        await refreshCommunity(builtinIds);
    }

    function itemById(id) {
        return catalog.find((i) => i.id === id) || null;
    }

    function isInstalled(id) {
        return !!(state.installed && state.installed[id]);
    }

    function runningCount() {
        if (state.safeMode) return 0;
        return Object.keys(state.installed).filter((id) => {
            const rec = state.installed[id];
            return rec.type === 'plugin' && rec.enabled !== false;
        }).length;
    }

    /* ---------------- 渲染 ---------------- */

    function matchFilter(item) {
        if (filterCat === 'all') return true;
        if (filterCat === 'theme') return item.type === 'theme';
        if (filterCat === 'plugin') return item.type === 'plugin' && item.category !== 'ai';
        if (filterCat === 'ai') return item.category === 'ai';
        return true;
    }

    function matchKeyword(item) {
        if (!keyword) return true;
        const hay = [item.name, item.desc, item.author, item.category, (item.permissions || []).join(' ')].join(' ').toLowerCase();
        return hay.indexOf(keyword.toLowerCase()) !== -1;
    }

    // 逐段比版本号：1.2.10 > 1.2.9（字符串比会错）
    function cmpVersion(a, b) {
        const pa = String(a || '0').split('.');
        const pb = String(b || '0').split('.');
        for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
            const na = parseInt(pa[i], 10) || 0;
            const nb = parseInt(pb[i], 10) || 0;
            if (na !== nb) return na > nb ? 1 : -1;
        }
        return 0;
    }

    // 装着的版本 < 清单里的版本 → 返回 { from, to }，否则 null
    function updateOf(item) {
        const rec = item && state.installed[item.id];
        if (!rec || !item.version || !rec.version) return null;
        if (cmpVersion(rec.version, item.version) >= 0) return null;
        return { from: rec.version, to: item.version };
    }

    function updateCount() {
        return catalog.filter((i) => !i.hidden && updateOf(i)).length;
    }

    /* ---------------- 条目图标 ----------------
     *
     * 图标三种写法：
     *   1. emoji（"🎃"）—— 零成本，兼容一切
     *   2. 官方图床直链 https://pickcat.dao3.fun/api/v1/files/<id>
     *      （只存引用不存图：仓库里不会有图片文件，也就不必为人家的图负责）
     *   3. data:image/...;base64 —— 小图内联，上限 26KB
     * 其它一律丢弃，回落到 emoji 或 📦。
     */
    const IMG_HOST_RE = /^https:\/\/pickcat\.dao3\.fun\/api\/v1\/files\/[A-Za-z0-9_-]{8,64}$/;
    const DATA_IMG_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

    function imgUrlOk(u) {
        return typeof u === 'string' && u.length <= 320 && IMG_HOST_RE.test(String(u).trim());
    }

    function iconSrcOf(item) {
        const ic = item && item.icon;
        if (typeof ic !== 'string' || !ic) return '';
        if (DATA_IMG_RE.test(ic) && ic.length <= 26000) return ic;
        if (imgUrlOk(ic)) return String(ic).trim();
        return '';
    }

    function iconHtml(item) {
        const src = iconSrcOf(item);
        if (src) {
            return '<span class="ws-emoji ws-ico"><img src="' + esc(src) +
                '" alt="" loading="lazy" referrerpolicy="no-referrer"></span>';
        }
        const ic = item && item.icon;
        const emo = (typeof ic === 'string' && ic && ic.length <= 4) ? ic : '';
        return '<span class="ws-emoji">' + esc(emo || (item && item.emoji) || '📦') + '</span>';
    }

    function badgeOf(item) {
        // 注意：这里刻意不出现「官方」二字。PICKCAT Plus 是第三方扩展，
        // 在 PICKCAT 站内把「官方」等同于点猫官方，容易被读成冒充。
        if (item.dev) return '<span class="ws-badge dev">本机</span>';
        if (item.verified === 'official') return '<span class="ws-badge">✅ 内置</span>';
        if (item.verified === 'reviewed') return '<span class="ws-badge">✅ 已审核</span>';
        if (item.source === 'community') return '<span class="ws-badge warn">🌐 社区 · 未经审核</span>';
        return '<span class="ws-badge warn">⚠️ 未审核</span>';
    }

    /* ---------------- 能力标签 ---------------- */
    function permsTags(item) {
        if (!item.permissions || !item.permissions.length) {
            return item.dev ? '<span class="ws-tag">未声明任何能力</span>' : '';
        }
        return item.permissions.map((p) => {
            const d = WS_PERM_DEFS[p];
            const high = d && d.level === 'high' ? ' danger' : '';
            return `<span class="ws-tag${high}">${esc((d && d.icon) || '·')} ${esc(p)}</span>`;
        }).join('');
    }

    function modeTag(item) {
        const m = item.mode || 'any';
        if (m === 'any') return '';
        const cur = isDarkMode() ? 'dark' : 'light';
        const mismatch = cur !== m;
        const label = m === 'dark' ? '🌙 深色专用' : '☀️ 浅色专用';
        const tip = mismatch ? '当前页面是' + (cur === 'dark' ? '深色' : '浅色') + '模式，与该条目推荐的模式不一致'
            : '与当前页面配色匹配';
        return `<span class="ws-tag${mismatch ? ' warn' : ''}" title="${esc(tip)}">${label}${mismatch ? ' · 不匹配' : ''}</span>`;
    }

    function claimTags(item) {
        const n = (item.claims || []).length;
        if (!n) return '';
        return `<span class="ws-tag claim" title="安装后会接管你的 ${n} 项设置；卸载或点面板里的「释放」即恢复原值">🔒 接管 ${n} 项设置</span>`;
    }

    function cardHtml(item) {
        const inst = isInstalled(item.id);
        const rec = state.installed[item.id] || {};
        const rv = revoked[item.id] || null;
        const up = updateOf(item);
        // 没有 preview.bg 时，用主题自带的渐变直接画缩略图（零额外请求）
        const gradBg = /gradient\(/i.test(String((item.apply || {}).pickcatBgUrl || '')) ? item.apply.pickcatBgUrl : '';
        const previewBg = (item.preview && item.preview.bg) || gradBg;
        const preview = previewBg ? `<div class="ws-preview" style="background:${esc(previewBg)}"></div>` : '';
        const reportBtn = (item.source === 'community' && !rv)
            ? `<button class="ws-btn" data-act="report" data-id="${esc(item.id)}" title="内容有问题？先看原帖评论区（作者回得更快），再点这里去仓库举报">⚑</button>`
            : '';

        const upBtn = up
            ? `<button class="ws-btn primary" data-act="update" data-id="${esc(item.id)}" title="作者发布了 v${esc(up.to)}（你装的是 v${esc(up.from)}）。更新会保留你的设置，权限若有变化会让你再确认一次。">更新到 v${esc(up.to)}</button>`
            : '';
        let actions = '';
        if (rv) {
            actions = `<button class="ws-btn" disabled title="维护者已下架该条目：${esc(rv.reason)}">⛔ 已下架</button>` +
                (inst ? `<button class="ws-btn danger" data-act="uninstall" data-id="${esc(item.id)}">卸载</button>` : '');
        } else if (item.__broken) {
            actions = `<button class="ws-btn" disabled title="这个条目的文件已经被作者删除或改名，装不了；可以等作者修复或让作者重新投稿">⚠️ 资源缺失</button>`;
        } else if (!inst) {
            actions = `<button class="ws-btn primary" data-act="install" data-id="${esc(item.id)}">安装</button>` + reportBtn;
        } else if (item.type === 'theme') {
            actions = upBtn + `<button class="ws-btn danger" data-act="uninstall" data-id="${esc(item.id)}">卸载</button>`;
        } else {
            const on = rec.enabled !== false;
            if (rec.crashed) {
                actions = upBtn + `<button class="ws-btn primary" data-act="revive" data-id="${esc(item.id)}" title="它上次因为死循环或无响应被强制停用了；确认没问题的话点这里重启">⚡ 已停用 · 重试</button>` +
                    `<button class="ws-btn danger" data-act="uninstall" data-id="${esc(item.id)}">卸载</button>`;
            } else if (rec.needsConfirm) {
                actions = upBtn + `<button class="ws-btn primary" data-act="reconfirm" data-id="${esc(item.id)}" title="作者更新了代码，需要你重新确认它申请的权限">🔐 代码已更新 · 重新确认</button>` +
                    `<button class="ws-btn danger" data-act="uninstall" data-id="${esc(item.id)}">卸载</button>`;
            } else {
                actions = upBtn +
                    `<button class="ws-btn" data-act="toggle" data-id="${esc(item.id)}">${on ? '停用' : '启用'}</button>` +
                    (item.settings ? `<button class="ws-btn" data-act="openPlugPage" data-id="${esc(item.id)}">设置</button>` : '') +
                    reportBtn +
                    `<button class="ws-btn danger" data-act="uninstall" data-id="${esc(item.id)}">卸载</button>`;
            }
        }

        const settings = ''; // 设置都在插件专属页里，卡片只留管理动作
        return `<div class="ws-card${rv ? ' ws-card-revoked' : ''}" data-card="${esc(item.id)}">
            <div class="ws-card-head">
                ${iconHtml(item)}
                <span class="ws-name">${esc(item.name)}</span>
                ${rv ? '<span class="ws-badge warn">⛔ 已下架</span>' : badgeOf(item)}
                ${up ? `<span class="ws-badge warn">可更新 ${esc(up.to)}</span>` : ''}
            </div>
            <div class="ws-author">by ${esc(item.author || '匿名')}</div>
            ${preview}
            <div class="ws-desc">${esc(item.desc || '')}${rv ? '<br><strong>下架原因：' + esc(rv.reason) + '</strong>' : ''}</div>
            <div class="ws-tags">${permsTags(item)}${modeTag(item)}${claimTags(item)}</div>
            <div class="ws-actions">${actions}</div>
            ${settings}
        </div>`;
    }

    /* ---------------- 插件专属设置页 ----------------
     * 装了带 settings 的插件，左侧导航会多一个属于它自己的 Tab。
     * 工坊 Tab 只留管理（启用/停用/卸载），细节都挪到插件自己的页面里。
     */

    function settingsFieldsHtml(item) {
        const saved = ((pluginData[item.id] || {}).settings) || {};
        return item.settings.map((f) => {
            const raw = saved[f.key];
            const v = raw !== undefined ? raw : (f.default !== undefined ? f.default : '');
            const label = '<label>' + esc(f.label || f.key) + '</label>';
            const hint = f.hint ? '<div class="plug-hint">' + esc(f.hint) + '</div>' : '';
            if (f.type === 'switch') {
                return '<label class="plug-switch"><input type="checkbox" data-field="' + esc(f.key) +
                    '" data-kind="bool" ' + (v ? 'checked' : '') + '><span>' + esc(f.label || f.key) + '</span></label>' + hint;
            }
            if (f.type === 'select') {
                const opts = (f.options || []).map((o) => {
                    const ov = typeof o === 'object' ? o.value : o;
                    const ol = typeof o === 'object' ? (o.label || o.value) : o;
                    return '<option value="' + esc(ov) + '" ' + (String(v) === String(ov) ? 'selected' : '') + '>' + esc(ol) + '</option>';
                }).join('');
                return label + '<select data-field="' + esc(f.key) + '">' + opts + '</select>' + hint;
            }
            if (f.type === 'number') {
                return label + '<input type="number" data-field="' + esc(f.key) + '" value="' + esc(v) + '" ' +
                    'min="' + (f.min !== undefined ? esc(f.min) : '') + '" max="' + (f.max !== undefined ? esc(f.max) : '') + '" ' +
                    'placeholder="' + esc(f.placeholder || '') + '">' + hint;
            }
            return label + '<input type="' + (f.type === 'password' ? 'password' : 'text') + '" data-field="' + esc(f.key) + '" ' +
                'value="' + esc(v) + '" placeholder="' + esc(f.placeholder || '') + '">' + hint;
        }).join('');
    }

    // 哪些插件该有专属页：已安装 + 是插件 + 清单里声明了 settings
    function pluginPageItems() {
        return Object.keys(state.installed).map(itemById).filter((it) => {
            return it && it.type === 'plugin' && it.settings && it.settings.length;
        });
    }

    function pluginPageHtml(item) {
        const rec = state.installed[item.id] || {};
        const on = rec.enabled !== false;
        const stateText = rec.crashed ? '已因无响应停用' : (on ? '运行中' : '已停用');
        return '<div class="row-card" data-card="' + esc(item.id) + '" style="flex-direction: column; align-items: stretch;">' +
            '<div class="plug-head">' + iconHtml(item) +
            '<div><div class="plug-name">' + esc(item.name) + '</div>' +
            '<div class="plug-meta">v' + esc(item.version || '?') + ' · ' + esc(item.author || '匿名') + ' · ' + esc(stateText) + '</div></div></div>' +
            '<p class="plug-note" style="margin-top:10px;">' + esc(item.desc || '') + '</p>' +
            '<div class="plug-form" style="margin-top:12px;">' + settingsFieldsHtml(item) +
            '<div class="plug-hint">改完自动保存，插件会立刻收到新值。Key 之类的东西只存在本机 chrome.storage。</div></div>' +
            '<div class="plug-actions">' +
            '<button class="ws-btn" data-act="toggle" data-id="' + esc(item.id) + '">' + (on ? '停用' : '启用') + '</button>' +
            '<button class="ws-btn danger" data-act="uninstall" data-id="' + esc(item.id) + '">卸载</button>' +
            '</div></div>';
    }

    // 把「已装插件」和左侧导航 / Tab 面对齐：多的删掉，少的补上
    function syncPluginTabs() {
        if (!wsRoot) return;
        const navBox = wsRoot.querySelector('.nav-inner') || wsRoot.querySelector('.nav-sidebar');
        const navAbout = navBox ? navBox.querySelector('.nav-item[data-tab="tab-about"]') : null;
        const area = wsRoot.querySelector('.content-area');
        if (!navBox || !area) return;

        const want = {};
        pluginPageItems().forEach((it) => { want[it.id] = it; });

        // 删掉不该存在的
        navBox.querySelectorAll('.nav-item[data-tab^="tab-plug-"]').forEach((n) => {
            const id = n.dataset.tab.slice('tab-plug-'.length);
            if (want[id]) return;
            n.remove();
        });
        area.querySelectorAll('.tab-content[id^="tab-plug-"]').forEach((p) => {
            const id = p.id.slice('tab-plug-'.length);
            if (want[id]) return;
            const wasActive = p.classList.contains('active');
            p.remove();
            if (wasActive) {
                const wk = wsRoot.querySelector('.nav-item[data-tab="tab-workshop"]');
                if (wk) {
                    wsRoot.querySelectorAll('.nav-item').forEach((i) => i.classList.remove('active'));
                    wsRoot.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
                    wk.classList.add('active');
                    const pane = wsRoot.getElementById('tab-workshop');
                    if (pane) pane.classList.add('active');
                }
            }
        });

        // 补上该有的（插在「关于」之前）
        Object.keys(want).forEach((id) => {
            const item = want[id];
            if (!navBox.querySelector('.nav-item[data-tab="tab-plug-' + id + '"]')) {
                const nav = document.createElement('div');
                nav.className = 'nav-item';
                nav.dataset.tab = 'tab-plug-' + id;
                const src = iconSrcOf(item);
                nav.innerHTML = src
                    ? '<span class="nav-fig"><img src="' + esc(src) + '" referrerpolicy="no-referrer" alt=""></span>'
                    : '<span class="nav-fig">' + esc(item.emoji || '🧩') + '</span>';
                const txt = document.createElement('span');
                txt.className = 'nav-text';
                txt.textContent = item.name;
                nav.appendChild(txt);
                if (navAbout) navBox.insertBefore(nav, navAbout);
                else navBox.appendChild(nav);
            }
            if (!area.querySelector('.tab-content[id="tab-plug-' + id + '"]')) {
                const pane = document.createElement('div');
                pane.className = 'tab-content';
                pane.id = 'tab-plug-' + id;
                pane.innerHTML = pluginPageHtml(item);
                area.appendChild(pane);
            } else {
                // 值可能在别处改过（工坊卡片里也能改），进页面时刷一次
                const pane = area.querySelector('.tab-content[id="tab-plug-' + id + '"]');
                pane.innerHTML = pluginPageHtml(item);
            }
        });
    }

    // 从工坊卡片点「设置」→ 直接切到该插件的专属页
    function openPluginPage(id) {
        try { syncPluginTabs(); } catch (e) { /* ignore */ }
        if (!wsRoot) return;
        const nav = wsRoot.querySelector('.nav-item[data-tab="tab-plug-' + id + '"]');
        if (!nav) { toast('这个插件的设置页还没准备好，重新打开面板试试喵', 4000); return; }
        nav.click();
    }

    function onPluginTab(id) {
        syncPluginTabs();
        const item = itemById(id);
        if (!item) return;
        const pane = wsRoot && wsRoot.querySelector('.tab-content[id="tab-plug-' + id + '"]');
        if (pane) { pane.innerHTML = pluginPageHtml(item); try { enhanceSelectBoxes(pane); } catch (e) {} }
    }

    // 已安装但清单里已经没有的条目（作者下架 / 目录被删），留一张卡片让它能被卸载    // 已安装但清单里已经没有的条目（作者下架 / 目录被删），留一张卡片让它能被卸载
    function ghostHtml(id) {
        const rec = state.installed[id] || {};
        const kind = rec.type === 'plugin' ? '插件' : '主题';
        return `<div class="ws-card" data-card="${esc(id)}">
            <div class="ws-card-head">
                <span class="ws-emoji">🗂</span>
                <span class="ws-name">${esc(rec.name || id)}</span>
                <span class="ws-badge warn">已下架</span>
            </div>
            <div class="ws-author">${esc(id)}</div>
            <div class="ws-desc">这个${kind}已经不在清单里了，但本机还留着它写过的设置。卸载会把它们还原。</div>
            <div class="ws-actions"><button class="ws-btn danger" data-act="uninstall" data-id="${esc(id)}">卸载</button></div>
        </div>`;
    }

    function render() {
        if (!els.grid) return;
        syncDevItems();
        const kw = keyword;
        // hidden 的条目不在列表里露出（留作开发自测；已装的照常运行，卸载后也不会变成「已下架」）
        // 这个 tab 现在是「已安装」管理页：只列装过的东西，逛新东西去 workshop.html
        const list = catalog.filter((i) => !i.hidden && isInstalled(i.id) && matchFilter(i) && matchKeyword(i));
        const ghosts = [];
        if (!kw) {
            const known = {};
            catalog.forEach((i) => { known[i.id] = true; });
            Object.keys(state.installed).forEach((id) => { if (!known[id]) ghosts.push(id); });
        }
        els.grid.innerHTML = (list.length || ghosts.length)
            ? list.map(cardHtml).join('') + ghosts.map(ghostHtml).join('')
            : '<div class="ws-empty">还没有装任何东西喵<br>点上面的「打开创意工坊」去逛逛</div>';
        // 侧栏「插件专属页」跟着安装状态走
        try { syncPluginTabs(); } catch (e) { /* ignore */ }

        const upsAll = updateCount();
        if (els.updateAll) {
            els.updateAll.style.display = upsAll ? 'block' : 'none';
            els.updateAll.textContent = `更新全部（${upsAll} 个）`;
        }

        const total = Object.keys(state.installed).length;
        let line = `已安装 ${total} 个 · 运行中 ${runningCount()} 个`;
        if (remoteMerged) {
            const mins = remoteSyncedAt ? Math.max(0, Math.round((Date.now() - remoteSyncedAt) / 60000)) : -1;
            line += ` · 🌐 社区 ${remoteMerged} 个` + (mins >= 0 ? `（${mins} 分钟前同步）` : '');
            if (remoteUpdated) line += ` · 清单 ${String(remoteUpdated).slice(0, 16).replace('T', ' ')}`;
        }
        const ups = upsAll;
        if (ups) line += ` · 可更新 ${ups} 个`;
        els.status.textContent = line;
        if (els.safeMode) {
            els.safeMode.classList.toggle('on', !!state.safeMode);
            els.safeMode.textContent = state.safeMode ? '逃生中 · 点此恢复' : '应急逃生';
        }
        if (els.devMode) {
            els.devMode.classList.toggle('active', !!devMode);
            els.devMode.textContent = devMode ? '开发者模式 · 开' : '开发者模式';
        }
        if (els.devBar) els.devBar.classList.toggle('show', !!devMode);
        const claimIds = catalog.filter((i) => i.claims && i.claims.length).map((i) => i.id).join(',') || '(无)';
        dbg('[pickcat-workshop] 渲染：条目 ' + catalog.length + ' 个 · 带接管声明 ' + claimIds);

        Array.prototype.forEach.call(els.chips.children, (c) => {
            c.classList.toggle('active', c.dataset.filter === filterCat);
        });
    }

    /* ---------------- 权限确认 ---------------- */

    /* ---------- 免责协议（首次进工坊 / 首次装插件必须签） ---------- */
    let consentPromise = null;
    let consentModal = null;
    let hintShown = false;

    function readConsent() {
        return new Promise((resolve) => {
            try {
                chrome.storage.local.get([CONSENT_KEY], (res) => {
                    if (chrome.runtime.lastError) return resolve(false);
                    const c = (res && res[CONSENT_KEY]) || null;
                    resolve(!!(c && c.v >= CONSENT_VERSION));
                });
            } catch (e) { resolve(false); }
        });
    }

    function ensureConsent() {
        // 同一次会话里多次调用只问一次
        if (consentPromise) return consentPromise;
        consentPromise = readConsent().then((ok) => {
            if (ok) return true;
            return new Promise((resolve) => showConsent(resolve));
        }).then((ok) => {
            consentPromise = null;
            return ok;
        });
        return consentPromise;
    }

    function showConsent(done) {
        if (consentModal) {
            consentModal.__done = done;
            consentModal.classList.add('open');
            return;
        }
        const wrap = document.createElement('div');
        wrap.className = 'ws-modal ws-consent';
        wrap.innerHTML = `<div class="ws-modal-card" style="max-width:520px">
            <h3 class="ws-modal-title">⚠️ 这个插件会跑代码</h3>
            <p class="ws-modal-sub">只有插件需要这一步 —— <b>主题是纯数据，装主题不会弹这个</b>。签一次就够，以后不再问你。</p>
            <div class="ws-perm-list">
                <div class="ws-perm"><span>📜</span><span class="ws-perm-txt"><b>它跑在隔离的沙盒里</b><br>看不到你的账号、Cookie、输入框，也读不到网页内容。</span></div>
                <div class="ws-perm"><span>🛡</span><span class="ws-perm-txt"><b>几个硬底线</b><br>沙盒物理断网（联网只能走我们代发 + 必须申报域名）；死循环 12 秒掐掉；代码一改就重新确认；随时能卸载或一键全停。</span></div>
                <div class="ws-perm high"><span>⚠️</span><span class="ws-perm-txt"><b>挡不住的</b><br>我们没法逐行人工审核。插件可以在<b>它申报的域名</b>范围内把内容发出去（比如你填的 API Key）。所以：只装你愿意相信的作者，别填输不起的东西。</span></div>
            </div>
            <label class="ws-consent-check">
                <input type="checkbox" id="wsConsentBox">
                <span>我已阅读并理解以上内容，自愿承担使用第三方插件的风险。</span>
            </label>
            <div class="ws-modal-foot">
                <button class="ws-btn" data-consent="no">先不用了</button>
                <button class="ws-btn primary" data-consent="yes" id="wsConsentOk" disabled>同意并继续</button>
            </div>
        </div>`;
        shadow.appendChild(wrap);
        const box = wrap.querySelector('#wsConsentBox');
        const okBtn = wrap.querySelector('#wsConsentOk');
        box.addEventListener('change', () => { okBtn.disabled = !box.checked; });
        wrap.addEventListener('click', (ev) => {
            const act = ev.target && ev.target.dataset && ev.target.dataset.consent;
            if (act !== 'yes' && act !== 'no') return;
            if (act === 'yes' && !box.checked) return;
            wrap.classList.remove('open');
            box.checked = false;
            okBtn.disabled = true;
            if (act === 'yes') {
                try {
                    chrome.storage.local.set({ [CONSENT_KEY]: { v: CONSENT_VERSION, at: Date.now() } });
                } catch (e) { /* 记不住就下次再问，不阻断使用 */ }
            }
            const fn = wrap.__done;
            wrap.__done = null;
            if (fn) fn(act === 'yes');
        });
        wrap.__done = done;
        consentModal = wrap;
        wrap.classList.add('open');
    }

    function ensureModal() {
        if (els.modal) return els.modal;
        const wrap = document.createElement('div');
        wrap.className = 'ws-modal';
        wrap.innerHTML = `<div class="ws-modal-card">
            <h3 class="ws-modal-title"></h3>
            <p class="ws-modal-sub"></p>
            <div class="ws-perm-list"></div>
            <div class="ws-modal-foot">
                <button class="ws-btn" data-modal="cancel">取消</button>
                <button class="ws-btn primary" data-modal="ok">信任并安装</button>
            </div>
        </div>`;
        shadow.appendChild(wrap);
        wrap.addEventListener('click', (ev) => {
            const act = ev.target && ev.target.dataset && ev.target.dataset.modal;
            if (!act) return;
            wrap.classList.remove('open');
            if (pendingConfirm) {
                const fn = pendingConfirm;
                pendingConfirm = null;
                fn(act === 'ok');
            }
        });
        els.modal = wrap;
        els.modalTitle = wrap.querySelector('.ws-modal-title');
        els.modalSub = wrap.querySelector('.ws-modal-sub');
        els.modalList = wrap.querySelector('.ws-perm-list');
        els.modalOk = wrap.querySelector('[data-modal="ok"]');
        return wrap;
    }

    function confirmInstall(item, opts) {
        const upd = (opts && opts.isUpdate) ? opts : null;
        // 主题是纯数据（CSS + 几条设置），不跑代码，就不该让用户签一份「代码风险」协议。
        // 只有真正会执行 JS 的插件才需要那一次确认，而且签一次就够了。
        if (item.type === 'theme') return Promise.resolve(true);
        // 本机插件（开发者模式）不签那份「别人写的代码」协议 —— 它本来就是你自己写的，
        // 只存在本机。但能力清单照样摊开，点过才启动。
        const dev = !!(opts && opts.dev) || !!item.dev;
        return (dev ? Promise.resolve(true) : ensureConsent()).then((agree) => {
            if (!agree) return false;
            return new Promise((resolve) => {
            const modal = ensureModal();
            els.modalTitle.textContent = upd
                ? `更新「${item.name}」到 v${item.version}`
                : (dev ? `载入本机插件「${item.name}」` : `安装「${item.name}」`);
            if (els.modalOk) els.modalOk.textContent = dev ? '载入并运行' : (upd ? '确认更新' : '信任并安装');
            els.modalSub.textContent = upd
                ? (upd.permsChanged
                    ? '新版本申请的权限和之前不一样了，请先看清楚再更新。你的设置会保留，不会从零开始。'
                    : '代码换新了，权限没有变化。你的设置会保留；更新后会重新加载插件。')
                : (dev
                    ? '这是你自己上传的插件文件，只在这台机器上运行。它声明了以下能力，确认后立刻在沙盒里启动；停用或卸载它就停。'
                    : (item.type === 'theme'
                    ? '这是一个主题包，纯数据、不含代码，会覆盖你当前的背景/指针设置（卸载时会还原）。'
                    : '这是一个功能插件，代码将运行在受限沙盒里。它申请了以下能力：'));

            // 更新时权限变多了，单独顶一条红块（比藏在列表里显眼）
            const permBump = (upd && upd.permsChanged)
                ? `<div class="ws-perm high"><span>⚠️</span><span class="ws-perm-txt"><b>权限有变化</b><br>` +
                  `这个版本的权限声明与你装的那一版不同，请对照下面的清单再决定。</span></div>`
                : '';

            const communityWarn = (item.source === 'community' && !item.trusted)
                ? `<div class="ws-perm high"><span>🌐</span><span class="ws-perm-txt"><b>社区内容，非官方</b><br>来自社区作者「${esc(item.author)}」，我们只做了自动检查，没有人工逐行审核。出问题请在工坊里卸载。</span></div>`
                : '';

            // 非社区条目也把作者写出来（社区块里已经带了作者，不重复）
            const authorBlock = ((item.source !== 'community' || item.trusted) && item.author)
                ? `<div class="ws-perm"><span>✍️</span><span class="ws-perm-txt">作者：${esc(item.author)}</span></div>`
                : '';

            // 明暗模式不匹配提醒
            let modeWarn = '';
            if (item.mode === 'dark' || item.mode === 'light') {
                const cur = isDarkMode() ? 'dark' : 'light';
                if (cur !== item.mode) {
                    modeWarn = `<div class="ws-perm high"><span>${item.mode === 'dark' ? '🌙' : '☀️'}</span>` +
                        `<span class="ws-perm-txt"><b>配色可能不搭</b><br>你当前是${cur === 'dark' ? '深色' : '浅色'}模式，` +
                        `这个条目是给${item.mode === 'dark' ? '深色' : '浅色'}模式做的。装上去可能看不清文字，照样能装。</span></div>`;
                }
            }

            // 安装后会接管的设置项
            const claimBlock = (item.claims || []).length
                ? `<div class="ws-perm claim"><span>🔒</span><span class="ws-perm-txt"><b>安装后会被接管的设置（${item.claims.length} 项）</b><br>` +
                  item.claims.map((c) => '· ' + esc(c.label) + (c.reason ? '（' + esc(c.reason) + '）' : '')).join('<br>') +
                  '<br>原值不会被覆盖，卸载后自动恢复。</span></div>'
                : '';

            if (item.type === 'theme') {
                els.modalList.innerHTML = permBump + authorBlock + communityWarn + modeWarn + claimBlock + '<div class="ws-perm"><span class="ws-perm-txt">🎨 修改背景图 / 遮罩 / 鼠标指针</span></div>';
            } else {
                const perms = (item.permissions || []).map((p) => {
                    const d = WS_PERM_DEFS[p] || { level: 'low', icon: '·', label: p, desc: '' };
                    const cls = d.level === 'high' ? ' high' : '';
                    return `<div class="ws-perm${cls}"><span>${esc(d.icon)}</span>` +
                        `<span class="ws-perm-txt"><b>${esc(d.label)}</b><br>${esc(d.desc)}</span></div>`;
                }).join('');
                const hosts = (item.hosts || []).length
                    ? `<div class="ws-perm high"><span>🌐</span><span class="ws-perm-txt"><b>可访问的域名</b><br>${esc(item.hosts.join('、'))}</span></div>`
                    : '';
                els.modalList.innerHTML = permBump + authorBlock + communityWarn + modeWarn + claimBlock + perms + hosts;
            }

                    pendingConfirm = resolve;
                    modal.classList.add('open');
                });
        });
    }

    /* ---------------- 主题装饰件（decor：声明式，不开放 DOM） ----------------
     * 主题是纯数据，不能往页面里塞节点 —— 但「四角蛛网」「点赞飞散粒子」这类
     * 装饰又确实需要节点。折中办法：节点由扩展自己造，主题只能从能力目录里
     * 挑零件 + 调参数（颜色 / 透明度 / 有没有表情）。这样既拿回了观感，
     * 又不会让一份 CSS 包获得往页面注入任意 HTML 的能力。
     */

    const DECOR_LAYER_ID = 'pickcat-decor';
    const DECOR_STYLE_ID = 'pickcat-decor-style';

    // 左下角蛛网 + 蜘蛛的原始画法，取自 Helen.S 的万圣节主题（n 边形蛛网 + 垂吊蜘蛛）
    const DECOR_WEB_SVG = `
        <g stroke="__COLOR__" stroke-width="1.5" fill="none" stroke-linecap="round">
            <line x1="0" y1="250" x2="250" y2="250"/>
            <line x1="0" y1="250" x2="190" y2="64"/>
            <line x1="0" y1="250" x2="106" y2="22"/>
            <line x1="0" y1="250" x2="42" y2="150"/>
            <line x1="0" y1="250" x2="150" y2="205"/>
            <line x1="0" y1="250" x2="92" y2="118"/>
            <line x1="0" y1="250" x2="30" y2="60"/>
            <circle cx="0" cy="250" r="52"/>
            <circle cx="0" cy="250" r="104"/>
            <circle cx="0" cy="250" r="156"/>
            <circle cx="0" cy="250" r="208"/>
            <circle cx="0" cy="250" r="250"/>
        </g>`;

    const DECOR_WEB_EMOJI = `
        <g text-anchor="middle" dominant-baseline="central">
            <line x1="138" y1="150" x2="138" y2="158" stroke="__COLOR__" stroke-width="1" opacity=".85"/>
            <text x="138" y="163" font-size="16">🎃</text>
            <line x1="80" y1="100" x2="80" y2="108" stroke="__COLOR__" stroke-width="1" opacity=".85"/>
            <text x="80" y="113" font-size="14">👻</text>
            <line x1="178" y1="196" x2="178" y2="204" stroke="__COLOR__" stroke-width="1" opacity=".85"/>
            <text x="178" y="209" font-size="13">🍬</text>
        </g>`;

    const DECOR_SPIDER = `
        <g class="pc-spider">
            <line x1="0" y1="0" x2="0" y2="14" stroke="__COLOR__" stroke-width="1" opacity=".8"/>
            <g transform="translate(0 14)">
                <circle r="3.2" fill="#1c0d30" stroke="#4a2a73" stroke-width="0.8"/>
                <circle cy="3.4" r="4.6" fill="#241038" stroke="#4a2a73" stroke-width="0.8"/>
                <g stroke="#241038" stroke-width="1.1" stroke-linecap="round">
                    <line x1="-2.5" y1="1.5" x2="-7" y2="-2"/>
                    <line x1="-3.5" y1="2.5" x2="-8.5" y2="1"/>
                    <line x1="-3.5" y1="4" x2="-8.5" y2="5"/>
                    <line x1="-2.5" y1="5.5" x2="-6.5" y2="8.5"/>
                    <line x1="2.5" y1="1.5" x2="7" y2="-2"/>
                    <line x1="3.5" y1="2.5" x2="8.5" y2="1"/>
                    <line x1="3.5" y1="4" x2="8.5" y2="5"/>
                    <line x1="2.5" y1="5.5" x2="6.5" y2="8.5"/>
                </g>
            </g>
        </g>`;

    // 能力目录：键名就是清单里可以写的东西，别的一律拒绝
    const DECOR_PARTS = {
        'corner-web': {
            label: '四角蛛网 + 垂吊蜘蛛',
            need: [],
            build: function (opt) {
                const color = typeof opt.color === 'string' && /^[#a-zA-Z0-9(),.%\s]{3,40}$/.test(opt.color)
                    ? opt.color : 'rgba(210, 182, 250, 0.72)';
                const emoji = opt.emoji !== false;
                const outer = document.createElement('div');
                outer.className = 'pc-decor-layer';
                outer.setAttribute('aria-hidden', 'true');
                ['l', 'r'].forEach((side) => {
                    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                    svg.setAttribute('viewBox', '0 0 250 250');
                    svg.setAttribute('width', '150');
                    svg.setAttribute('height', '150');
                    svg.setAttribute('class', 'pc-decor-web ' + side);
                    const body = DECOR_WEB_SVG.replace(/__COLOR__/g, color)
                        + (emoji ? DECOR_WEB_EMOJI.replace(/__COLOR__/g, color) : '')
                        + (side === 'l'
                            ? '<g transform="translate(88 52) scale(0.9)">' + DECOR_SPIDER.replace(/__COLOR__/g, color) + '</g>'
                            : '<g transform="translate(162 52) scale(-0.9 0.9)">' + DECOR_SPIDER.replace(/__COLOR__/g, color) + '</g>');
                    svg.innerHTML = body;
                    outer.appendChild(svg);
                });
                if (typeof opt.opacity === 'number') {
                    outer.style.opacity = String(Math.max(0, Math.min(1, opt.opacity)));
                }
                return outer;
            }
        }
    };

    function ensureDecorStyle() {
        if (document.getElementById(DECOR_STYLE_ID)) return;
        const st = document.createElement('style');
        st.id = DECOR_STYLE_ID;
        st.textContent = [
            '#' + DECOR_LAYER_ID + '{position:fixed;inset:0;pointer-events:none;z-index:2147482000;overflow:hidden}',
            '#' + DECOR_LAYER_ID + ' .pc-decor-layer{position:absolute;inset:0}',
            '#' + DECOR_LAYER_ID + ' .pc-decor-web{position:absolute;bottom:-6px;width:150px;height:150px}',
            '#' + DECOR_LAYER_ID + ' .pc-decor-web.l{left:-6px;transform-origin:0% 100%}',
            '#' + DECOR_LAYER_ID + ' .pc-decor-web.r{right:-6px;transform:scaleX(-1);transform-origin:100% 100%}',
            '#' + DECOR_LAYER_ID + ' .pc-spider{transform-origin:0 0;animation:pickcatSpiderSwing 7s ease-in-out infinite}',
            '@keyframes pickcatSpiderSwing{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}',
            '@media (max-width:640px){#' + DECOR_LAYER_ID + ' .pc-decor-web{width:104px;height:104px}}'
        ].join('\n');
        (document.head || document.documentElement).appendChild(st);
    }

    // 把条目里的 decor 声明变成节点；不合法的一律忽略，绝不因此装不上主题
    function applyDecor(item) {
        removeDecor();
        if (!item || !item.decor || !item.decor.length) return;
        ensureDecorStyle();
        const layer = document.createElement('div');
        layer.id = DECOR_LAYER_ID;
        layer.setAttribute('aria-hidden', 'true');
        item.decor.forEach((raw) => {
            const opt = (typeof raw === 'string') ? { type: raw } : (raw || {});
            const part = DECOR_PARTS[opt.type];
            if (!part) return;
            try {
                layer.appendChild(part.build(opt));
            } catch (e) {
                dbg('[pickcat] 装饰件 ' + opt.type + ' 渲染失败：', e && e.message);
            }
        });
        if (!layer.childNodes.length) return;
        (document.body || document.documentElement).appendChild(layer);
    }

    function removeDecor() {
        const layer = document.getElementById(DECOR_LAYER_ID);
        if (layer) layer.remove();
        const st = document.getElementById(DECOR_STYLE_ID);
        if (st) st.remove();
    }

    /* ---------------- 主题皮肤（纯 CSS 皮肤包） ---------------- */

    const SKIN_STYLE_ID = 'pickcat-ws-theme-style';
    let skinCssCache = null;

    function skinClassOf(item) {
        return item && item.htmlClass ? item.htmlClass : 'pickcat-theme-' + String(item ? item.id : '').replace(/^theme[-_]/i, '');
    }

    function removeSkin() {
        const styleTag = document.getElementById(SKIN_STYLE_ID);
        if (styleTag) styleTag.remove();
        const active = state.skin;
        if (active && active.cls) document.documentElement.classList.remove(active.cls);
        removeDecor();
        bgThemeStrip = false;
        syncBgStrip();
        state.skin = null;
        activeThemeMode = 'any';
        activeThemeName = '';
    }

    async function fetchSkinCss(item) {
        if (item.css) return String(item.css);
        if (!item.cssFile) return '';
        if (skinCssCache && skinCssCache.id === item.id) return skinCssCache.css;
        const url = assetUrl(item, item.cssFile);
        const res = await fetch(url, { cache: 'no-cache' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const raw = await res.text();
        const bad = cssProblem(raw);
        if (bad) throw new Error(bad);
        // 防止样式表里塞 </style> 提前闭合标签
        skinCssCache = { id: item.id, css: raw.replace(/<\/style/gi, '<\\/style') };
        return skinCssCache.css;
    }

    async function applySkin(item) {
        if (!item) return true;
        let css = '';
        if (item.css || item.cssFile) {
            try {
                css = await fetchSkinCss(item);
            } catch (e) {
                console.warn('[pickcat] 主题样式加载失败：', e);
                toast('「' + item.name + '」的样式表加载失败');
                return false;
            }
        }
        // 换主题前先把上一套（样式表 / 类名 / 装饰件）全摘掉，
        // 否则从「带 CSS 的主题」切到「只有配色或装饰的主题」会留一堆残影
        removeSkin();
        if (css) {
            const styleTag = document.createElement('style');
            styleTag.id = SKIN_STYLE_ID;
            styleTag.textContent = css;
            (document.head || document.documentElement).appendChild(styleTag);
        }
        const cls = skinClassOf(item);
        document.documentElement.classList.add(cls);
        applyDecor(item);
        // 主题自带整页背景时，帮它把站点那层不透明外壳扒掉（否则背景被盖住）
        bgThemeStrip = !!item.pageBackground;
        syncBgStrip();
        // 主题样式表刚插到 head 末尾；用户自己的整站自定义要压过它，重新挂到最后
        try { applySiteTheme(); } catch (e) { /* ignore */ }
        state.skin = { id: item.id, cls: cls };
        // 记住这套皮肤的配色倾向，供 syncShadowTheme 做「模式不搭」提醒
        activeThemeMode = item.mode || 'any';
        activeThemeName = item.name || '';
        themeModeWarned = false;
        return true;
    }

    /* ---------------- 安装 / 卸载 ---------------- */

    // 把插件的 claims 登记进租约栈（后装的优先），不覆盖用户原值
    async function pushClaims(item) {
        if (!item.claims || !item.claims.length) return;
        const res = await get([CLAIMS_KEY]);
        const claims = (res[CLAIMS_KEY] && typeof res[CLAIMS_KEY] === 'object') ? res[CLAIMS_KEY] : {};
        item.claims.forEach((c) => {
            const arr = Array.isArray(claims[c.key]) ? claims[c.key].filter((x) => x && x.id !== item.id) : [];
            if (arr.length >= CLAIM_MAX_PER_KEY) return;   // 抢的插件太多，这一项就不接了
            arr.push({ id: item.id, name: item.name, value: c.value, label: c.label, at: Date.now() });
            claims[c.key] = arr;
        });
        await set({ [CLAIMS_KEY]: claims });
    }

    // 撕掉某个插件的全部租约
    async function dropClaims(id) {
        const res = await get([CLAIMS_KEY]);
        const claims = (res[CLAIMS_KEY] && typeof res[CLAIMS_KEY] === 'object') ? res[CLAIMS_KEY] : {};
        let changed = false;
        Object.keys(claims).forEach((k) => {
            const arr = Array.isArray(claims[k]) ? claims[k] : [];
            const next = arr.filter((x) => !(x && x.id === id));
            if (next.length !== arr.length) {
                changed = true;
                if (next.length) claims[k] = next; else delete claims[k];
            }
        });
        if (changed) await set({ [CLAIMS_KEY]: claims });
    }

    async function install(item, opts) {
        // 从整页工坊调过来时，确认弹窗已经在那一边弹过了（这边弹用户看不见）
        if (!opts || !opts.skipConfirm) {
            const ok = await confirmInstall(item);
            if (!ok) return;
        }

        if (item.type === 'theme') {
            const keys = Object.keys(item.apply || {});
            // 更新时沿用上一次记录的「原生值」，否则会把主题自己的值当成原值存下来
            let prev = (opts && opts.keepPrev) || null;
            if (!prev) {
                const prevRes = await get(keys);
                prev = {};
                keys.forEach((k) => { prev[k] = prevRes[k]; });
            }
            await set(item.apply || {});
            const skinOk = await applySkin(item);
            if (!skinOk) {
                // 样式表 404 / 被删：标成「资源缺失」，卡片上直接提示，别让人反复点
                item.__broken = true;
                render();
                // 样式表没加载 / 没过审：别把设置改到半截状态
                const back = {};
                Object.keys(prev).forEach((k) => { back[k] = prev[k] === undefined ? '' : prev[k]; });
                if (Object.keys(back).length) await set(back);
                loadAllConfigs();
                return;
            }
            state.installed[item.id] = { type: 'theme', version: item.version, name: item.name, prev: prev, claimVer: item.version, at: Date.now() };
        } else {
            state.installed[item.id] = {
                type: 'plugin',
                version: item.version,
                name: item.name,
                enabled: true,
                permissions: item.permissions || [],
                hosts: item.hosts || [],
                claimVer: item.version,
                at: Date.now()
            };
            if (!pluginData[item.id]) {
                const defaults = {};
                (item.settings || []).forEach((f) => { if (f.default !== undefined) defaults[f.key] = f.default; });
                pluginData[item.id] = { settings: defaults };
                await savePluginData(item.id);
            }
        }

        await pushClaims(item);
        await saveState();
        render();
        loadAllConfigs();
        if (panelRefreshHook) { try { panelRefreshHook(); } catch (e) { /* ignore */ } }
        if (item.type === 'theme') {
            toast(`已应用主题「${item.name}」`);
        } else {
            toast(`已安装「${item.name}」`);
            await runPlugins();
        }
    }

    // 作者更新了代码：重新走一遍「权限确认」，确认后放行新指纹
    // 更新 = 用新条目再装一遍，但保留「原来的设置」与主题的原生值快照。
    // 插件如果改了权限 / hosts，会在这里重新走一次确认 —— 不能悄悄扩权。
    async function updateItem(item) {
        const rec = state.installed[item.id];
        if (!rec) { toast('它还没装呢喵'); return; }
        if (item.type === 'plugin') {
            const permsChanged = JSON.stringify(rec.permissions || []) !== JSON.stringify(item.permissions || [])
                || JSON.stringify(rec.hosts || []) !== JSON.stringify(item.hosts || []);
            const ok = await confirmInstall(item, { isUpdate: true, permsChanged: permsChanged });
            if (!ok) return;
            sendToSandbox({ type: 'stop', payload: { id: item.id } });
            removePluginUi(item.id);
            delete rec.crashed;
            delete rec.crashReason;
            delete rec.needsConfirm;
            delete rec.newHash;
            delete rec.codeHash;
            rec.enabled = true;
        }
        await install(item, { skipConfirm: true, keepPrev: rec.prev });
        if (item.type === 'plugin') {
            await saveState();
            runPlugins();
        }
        toast(`「${item.name}」已更新到 v${item.version}`);
    }

    // 一次把能更的都更掉（权限有变化的会依次弹确认，取消就跳过它）
    async function updateAll() {
        const list = catalog.filter((i) => !i.hidden && updateOf(i));
        if (!list.length) { toast('都是最新的喵'); return; }
        let ok = 0;
        for (const it of list) {
            const before = state.installed[it.id] && state.installed[it.id].version;
            await updateItem(it);
            if (state.installed[it.id] && state.installed[it.id].version !== before) ok++;
        }
        if (ok) toast(`已更新 ${ok} 个条目`);
    }

    async function reconfirm(item) {
        const ok = await confirmInstall(item);
        if (!ok) return;
        const rec = state.installed[item.id];
        if (!rec) return;
        rec.needsConfirm = false;
        if (rec.newHash) { rec.codeHash = rec.newHash; delete rec.newHash; }
        await saveState();
        render();
        toast('已确认「' + item.name + '」的新版本，插件马上就绪');
        runPlugins();
    }

    async function uninstall(id) {
        const item = itemById(id);
        const rec = state.installed[id];

        // 先无条件通知沙盒停机 —— 哪怕本地记录已经没了。
        // 状态有可能被重置/串档过（比如手工清过 storage），那记录不在、
        // 但沙盒里那份代码还在跑；这时候如果提前 return，就永远停不掉它。
        sendToSandbox({ type: 'stop', payload: { id: id } });

        if (!rec) {
            // 记录不在也要把残留的界面与数据清干净
            domUnobserveAll(id);
            removePluginUi(id);
            delete state.installed[id];
            await saveState();
            render();
            dbg('[pickcat-workshop] 卸载了一个没有记录的条目（已强制停机）：' + id);
            toast('已卸载「' + (item ? item.name : id) + '」（并强制停掉了残留进程）' + reportHint(item));
            return;
        }

        if (rec.type === 'theme') {
            const prev = rec.prev || {};
            const patch = {};
            Object.keys(prev).forEach((k) => { patch[k] = prev[k] === undefined ? '' : prev[k]; });
            if (Object.keys(patch).length) await set(patch);
            if (state.skin && state.skin.id === id) removeSkin();
            loadAllConfigs();
        } else {
            // stop 已经在函数开头发过了，这里只清界面与数据
            domUnobserveAll(id);
            removePluginUi(id);
            await remove([WS_DATA_PREFIX + id]);
            delete pluginData[id];
            // 本机插件（开发者模式）的源码也存在 local 里，卸载时一并清掉
            if (rec.dev) await remove([DEV_CODE_PREFIX + id]);
        }

        await dropClaims(id);
        // 逃生模式里卸载主题时，皮肤已经被摘掉、只留在 pausedSkin 里。
        // 不清掉这个标记，关掉逃生开关就会把「已经卸载的主题」重新贴回去 —— 看起来就是复活。
        if (state.pausedSkin === id) state.pausedSkin = null;
        delete state.installed[id];
        await saveState();
        render();
        loadAllConfigs();
        if (panelRefreshHook) { try { panelRefreshHook(); } catch (e) { /* ignore */ } }
        // 逃生模式里卸载的，大概率是「感觉不对劲」才卸的 —— 顺手把举报入口说一声。
        toast(`已卸载「${item ? item.name : id}」` + reportHint(item), 6000);
    }

    async function togglePlugin(id) {
        const rec = state.installed[id];
        if (!rec) return;
        rec.enabled = rec.enabled === false;
        await saveState();
        render();
        if (rec.enabled === false) {
            sendToSandbox({ type: 'stop', payload: { id: id } });
            removePluginUi(id);
            toast('已停用，刷新页面后彻底消失');
        } else {
            await runPlugins();
            toast('已启用');
        }
    }

    async function setSafeMode(on) {
        const next = !!on;
        const was = !!state.safeMode;
        state.safeMode = next;
        await saveState();
        if (next && !was) {
            // 「应急逃生」= 一键回到原生页面：插件全停 + 主题皮肤摘掉（CSS/类名/装饰件）
            // 先记下当前主题，松手时好原样贴回去；安装状态一律不动，不是卸载。
            if (state.skin && state.skin.id) state.pausedSkin = state.skin.id;
            Object.keys(state.installed).forEach((id) => {
                if (state.installed[id].type === 'plugin') {
                    sendToSandbox({ type: 'stop', payload: { id: id } });
                    removePluginUi(id);
                }
            });
            if (state.skin) removeSkin();
            // 关键一步：直接把整个 Worker 换成新的。
            // 只发 stop 是不够的 —— 插件里可能还有没跑完的 async 回调，会在开关关掉后
            // 把界面又建回来（看起来就是「卸载了又复活」）。terminate 是唯一能杀干净的。
            sendToSandbox({ type: 'reset' });
            dbg('[pickcat-workshop] 🛑 应急逃生已启动：已发 reset（换新 Worker），插件=' +
                (Object.keys(state.installed).filter((i) => state.installed[i].type === 'plugin').join(',') || '(无)'));
            toast('🛑 应急逃生已启动：所有插件已停、主题已摘，页面回到原生样子。再点一次就恢复。', 9000);
            // 顺手把所有权还给你：撕掉全部设置租约
            await set({ [CLAIMS_KEY]: {} });
            loadAllConfigs();
            if (panelRefreshHook) { try { panelRefreshHook(); } catch (e) { /* ignore */ } }
        } else if (!next) {
            // 关掉逃生开关：把刚才摘下的主题贴回去，再重启插件
            if (state.pausedSkin) {
                const back = catalog.filter((i) => i && i.id === state.pausedSkin)[0];
                const backId = state.pausedSkin;
                state.pausedSkin = null;
                if (back) {
                    try { await applySkin(back); } catch (e) { /* ignore */ }
                } else {
                    dbg('[pickcat-workshop] 逃生开关关闭：找不到主题 ' + backId + '，跳过恢复');
                }
            }
            toast('应急逃生已关闭，插件按原样重启');
            await runPlugins();
        }
        render();
    }

    /* ---------------- 开发者模式（本机插件） ---------------- */

    const DEV_MODE_KEY = 'pickcat_ws_devmode';
    const DEV_CODE_PREFIX = 'pickcat_ws_devcode_';
    let devMode = false;

    function toggleDevMode() {
        devMode = !devMode;
        set({ [DEV_MODE_KEY]: devMode });
        render();
        toast(devMode
            ? '开发者模式已开：可以选一个自己写的 .js 插件在本机测试'
            : '开发者模式已关：已装的本地插件继续跑，但不能再看新文件');
    }

    // 从代码开头的注释里读能力声明。两种写法都认：
    //   /* @pickcat name: 我的插件 permissions: dom-read, ui-interaction hosts: api.example.com *\/
    //   // @pickcat name: 我的插件
    function devHeaderText(code) {
        const head = String(code || '').slice(0, 4000);
        const block = head.match(/\/\*[\s\S]*?\*\//);
        if (block && block[0].indexOf('@pickcat') >= 0) {
            return block[0].replace(/^\/\*/, '').replace(/\*\/$/, '')
                .split('\n').map((l) => l.replace(/^\s*\*\s?/, '')).join('\n');
        }
        const lines = [];
        const rows = head.split('\n');
        for (let i = 0; i < rows.length; i++) {
            const t = rows[i].trim();
            if (t.indexOf('//') === 0) lines.push(t.replace(/^\/\/\s?/, ''));
            else if (t) break;
        }
        const text = lines.join('\n');
        return text.indexOf('@pickcat') >= 0 ? text : '';
    }

    function parseDevMeta(code, filename) {
        const meta = { name: '', version: '', author: '', permissions: [], hosts: [] };
        const text = devHeaderText(code).replace(/@pickcat/g, ' ');
        // 一份声明里可能挤在同一行（name: a permissions: b hosts: c），所以按「下一个已知键」切片，
        // 不按行切。
        const KEYS = 'name|version|author|permissions|perms|hosts';
        const re = new RegExp('(?:^|\\s)(' + KEYS + ')\\s*[:=]\\s*([\\s\\S]*?)(?=(?:\\s+(?:' + KEYS + ')\\s*[:=])|$)', 'gi');
        const pairs = {};
        let m;
        while ((m = re.exec(text))) {
            const key = m[1].toLowerCase();
            let val = m[2].trim().replace(/[,;]+$/, '').trim();
            if (!val) continue;
            pairs[key === 'perms' ? 'permissions' : key] = val;
        }
        const splitList = (v) => String(v || '').split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);

        meta.name = (pairs.name || '').replace(/^["'「]|["'」]$/g, '') || String(filename || '').replace(/\.(m?js)$/i, '') || '本机插件';
        meta.name = meta.name.slice(0, 40);
        meta.version = (pairs.version || '').slice(0, 20) || '0.0.1-dev';
        meta.author = (pairs.author || '').slice(0, 40) || '本机';
        meta.permissions = splitList(pairs.permissions).filter((p) => p in WS_PERM_DEFS);
        meta.permissions = meta.permissions.filter((p, i) => meta.permissions.indexOf(p) === i);
        meta.hosts = splitList(pairs.hosts).filter((h) => HOST_RE.test(h)).slice(0, 12);
        return meta;
    }

    function devIdFor(name) {
        let base = String(name || '').toLowerCase().replace(/[^a-z0-9._-]+/g, '-')
            .replace(/^[-.]+|[-.]+$/g, '').slice(0, 40);
        if (!base) base = 'plugin';
        if (!/^[a-z0-9]/.test(base)) base = 'p' + base;
        return 'dev-' + base;
    }

    // 本机插件不进清单文件，每次渲染时把已装的合成进 catalog —— 这样卡片、详情、
    // 卸载按钮全都走同一套 UI，不用为它们另写一份。
    function syncDevItems() {
        catalog = catalog.filter((i) => !i.dev);
        const ids = Object.keys(state.installed || {});
        for (let i = 0; i < ids.length; i++) {
            const rec = state.installed[ids[i]];
            if (!rec || !rec.dev) continue;
            catalog.push({
                id: ids[i],
                type: 'plugin',
                name: rec.name || ids[i],
                version: rec.version || '',
                author: rec.author || '本机',
                desc: '本机上传的插件，只在这台机器上运行。',
                permissions: rec.permissions || [],
                hosts: rec.hosts || [],
                dev: true,
                source: 'local'
            });
        }
    }

    async function installDevPlugin(file) {
        const fname = file && file.name ? file.name : '';
        if (!/\.(m?js)$/i.test(fname)) throw new Error('只支持 .js / .mjs 文件');
        if (file.size > 200 * 1024) throw new Error('文件超过 200KB');
        const code = await file.text();
        if (!String(code).trim()) throw new Error('文件是空的');
        const meta = parseDevMeta(code, fname);
        const id = devIdFor(meta.name);
        const item = {
            id: id,
            type: 'plugin',
            name: meta.name,
            version: meta.version,
            author: meta.author,
            desc: '本机上传的插件，只在这台机器上运行。',
            permissions: meta.permissions,
            hosts: meta.hosts,
            dev: true,
            source: 'local'
        };
        const agree = await confirmInstall(item, { dev: true });
        if (!agree) return;
        const old = state.installed[id];
        if (old) {
            // 同名重传 = 覆盖同一条记录。先停旧的再写新代码，免得旧实例的回调
            // 在换代码之后还往界面上画东西。
            sendToSandbox({ type: 'stop', payload: { id: id } });
            removePluginUi(id);
            delete old.crashed; delete old.needsConfirm; delete old.newHash; delete old.codeHash;
            old.name = item.name;
            old.version = item.version;
            old.author = item.author;
            old.permissions = item.permissions;
            old.hosts = item.hosts;
            old.enabled = true;
            old.dev = true;
        } else {
            state.installed[id] = {
                type: 'plugin',
                name: item.name,
                version: item.version,
                author: item.author,
                enabled: true,
                permissions: item.permissions,
                hosts: item.hosts,
                dev: true,
                at: Date.now()
            };
        }
        await set({ [DEV_CODE_PREFIX + id]: code });
        if (!pluginData[id]) { pluginData[id] = { settings: {} }; await savePluginData(id); }
        await saveState();
        render();
        await runPlugins();
        toast(old ? '已重新载入「' + item.name + '」' : '已载入本机插件「' + item.name + '」');
    }

    async function onDevFilePicked() {
        const file = els.devFile && els.devFile.files && els.devFile.files[0];
        // 选完立刻清空 input：同一个文件改完再选一次，change 才会再次触发
        if (els.devFile) els.devFile.value = '';
        if (!file) return;
        try {
            await installDevPlugin(file);
        } catch (e) {
            toast('载入失败：' + ((e && e.message) || e), 6000);
        }
    }

    /* ---------------- 沙盒通信 ---------------- */

    function ensureSandbox() {
        // iframe 有可能被页面的重渲染「顺手」弄掉（body 被换掉、或别的扩展清掉节点），
        // 这时候它虽然还在变量里，但已经不在文档里、也永远不会再发 ready。
        if (frame && (!frame.isConnected || !frame.contentWindow)) {
            try { frame.remove(); } catch (e) { /* ignore */ }
            frame = null;
            frameReady = false;
        }
        if (frame && frameReady) return Promise.resolve();
        if (!frame) {
            frame = document.createElement('iframe');
            frame.id = 'pickcat-sandbox-frame';
            frame.src = chrome.runtime.getURL('sandbox.html');
            frame.setAttribute('aria-hidden', 'true');
            frame.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;border:0;opacity:0;pointer-events:none;';
            (document.body || document.documentElement).appendChild(frame);
        }
        return new Promise((resolve) => {
            readyResolvers.push(resolve);
            setTimeout(() => {
                if (!frameReady) {
                    const i = readyResolvers.indexOf(resolve);
                    if (i !== -1) readyResolvers.splice(i, 1);
                    // 超时 = 这一只 iframe 没起来（有的页面加载慢、或者被别的扩展拦了）。
                    // 拆掉它，让下一次重试重新建一个 —— 留着反而是死马。
                    try {
                        if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
                    } catch (e) { /* ignore */ }
                    frame = null;
                    frameReady = false;
                    resolve();
                }
            }, 6000);
        });
    }

    devPushHook = function () {
        try { sendToSandbox({ type: 'dev', payload: { on: PICKCAT_DEV } }); } catch (e) { }
    };

function sendToSandbox(msg) {
        if (!frame || !frame.contentWindow) return;
        try {
            frame.contentWindow.postMessage(Object.assign({ __pickcat: 1 }, msg), '*');
        } catch (e) { /* 忽略 */ }
    }

    function replyCall(id, ok, data) {
        sendToSandbox({ type: 'call-reply', id: id, ok: ok, data: data });
    }

    window.addEventListener('message', (ev) => {
        const d = ev.data;
        if (!d || d.__pickcat !== 1) return;
        // 只接受我们自己那个 iframe 发来的消息，防止页面脚本伪造信封调用宿主能力
        if (!frame || !frame.contentWindow || ev.source !== frame.contentWindow) return;

        if (d.type === 'ready') {
            const self = d.self || {};
            dbg('[pickcat] 沙盒就绪：origin=' + self.origin + ' canEval=' + self.canEval + ' 已拦截网络 API=' + JSON.stringify(self.stubbedNet || []));
            if (self.netLeaked && self.netLeaked.length) {
                console.warn('[pickcat] 以下网络 API 的隔离桩未生效：' + self.netLeaked.join(', '));
            }
            frameReady = true;
        try { sendToSandbox({ type: 'dev', payload: { on: PICKCAT_DEV } }); } catch (e) { }
            readyResolvers.splice(0).forEach((fn) => fn());
            try { onSandboxReady(); } catch (e) { /* ignore */ }
            return;
        }
        if (d.type === 'call') {
            try {
                const result = handleCall(d.method, d.args || {}, d.pluginId);
                if (result && typeof result.then === 'function') {
                    result.then((r) => replyCall(d.id, true, r)).catch((e) => replyCall(d.id, false, { error: String(e && e.message || e) }));
                } else {
                    replyCall(d.id, true, result);
                }
            } catch (e) {
                replyCall(d.id, false, { error: String(e && e.message || e) });
            }
            return;
        }
        if (d.type === 'log') {
            const p = d.payload || {};
            if (p.level === 'error') console.error('[pickcat-plugin:' + p.pluginId + ']', p.text);
            else dbg('[pickcat-plugin:' + p.pluginId + ']', p.text);
            return;
        }
        if (d.type === 'plugin-unloaded') {
            removePluginUi((d.payload || {}).id);
            return;
        }

        if (d.type === 'crashed') {
            const p = d.payload || {};
            const ids = (p.ids && p.ids.length) ? p.ids : (p.id ? [p.id] : []);
            let touched = false;
            ids.forEach(function (id) {
                const rec = state.installed[id];
                if (!rec) return;
                rec.crashed = true;
                rec.crashReason = p.reason || '无响应';
                delete rec.enabled;
                touched = true;
                const item = itemById(id);
                toast('⚡「' + (item ? item.name : id) + '」无响应，已强制停用：' + (rec.crashReason || '') +
                    '。页面没事，可以在这儿点「重试」。', 9000);
                removePluginUi(id);
            });
            if (!touched) return;
            saveState();
            render();
            return;
        }

        if (d.type === 'worker-failed') {
            console.warn('[pickcat-workshop] 插件运行时启动失败：' + ((d.payload || {}).error || ''));
            return;
        }
    });

    // 用户点「重试」：清掉卡死标记，重建 Worker，重新跑一遍
    async function revivePlugin(id) {
        const rec = state.installed[id];
        if (!rec) return;
        delete rec.crashed;
        delete rec.crashReason;
        await saveState();
        sendToSandbox({ type: 'revive', payload: { id: id } });
        render();
        toast('正在重启「' + (itemById(id) ? itemById(id).name : id) + '」…');
        setTimeout(function () { runPlugins(); }, 300);
    }

    // 卸载之后的一句提醒。
    // 内置条目是我们自己写的，举报它没有意义，所以只对社区条目露这一句。
    function reportHint(item) {
        if (!item || item.source !== 'community') return '';
        return '　如果它做过奇怪的事，可以在这张卡上点 ⚑ 举报。';
    }

    // 举报：不搞自己的服务器，直接开一个预填好的 GitHub Issue。
    // 好处是「举报」这件事本身也是公开、可追溯的，谁都能看见。
    //
    // 但点举报的人里，十个有九个其实想要的不是「举报」，
    // 而是「让作者知道 / 让东西别再坏」—— 那件事在评论区解决得快得多。
    // 所以先弹一段说明，把「先去评论区」摆在前
    // 面，再问要不要继续。
    function reportItem(item) {
        showReportNotice(item);
    }

    function showReportNotice(item) {
        const name = item.name || item.id;
        const wrap = document.createElement('div');
        wrap.className = 'ws-modal ws-consent open';
        wrap.innerHTML = `<div class="ws-modal-card" style="max-width:430px">
            <h3 class="ws-modal-title">⚑ 举报之前，先说三句</h3>
            <p class="ws-modal-sub">${esc(name)} · ${item.type === 'theme' ? '主题' : '插件'} · by ${esc(item.author || '匿名')}</p>
            <div class="ws-note">
                <p><b>1. 先去原帖的评论区看一眼。</b>作者一般都在，回得最快；我也会在站内发消息把情况说清楚。</p>
                <p><b>2. 举报是开一个公开的 GitHub Issue。</b>我一个人维护，周中在学校拿不到手机 —— <b>举报统一在周末 / 节假日处理</b>，不是十分钟。</p>
                <p><b>3. 如果它在骗你输密码或 API Key：</b>先打开右上角的「🛑 应急逃生」把它全停掉，再来举报。</p>
            </div>
            <div class="ws-modal-foot">
                <button class="ws-btn" data-r="back">知道了，先去评论区</button>
                <button class="ws-btn primary" data-r="go">继续去 GitHub 举报</button>
            </div>
        </div>`;
        const finish = (go) => {
            wrap.remove();
            if (go) openReportIssue(item);
            else toast('看完评论区要是还觉得不对劲，回来点 ⚑ 就行', 5000);
        };
        wrap.querySelector('[data-r="back"]').addEventListener('click', () => finish(false));
        wrap.querySelector('[data-r="go"]').addEventListener('click', () => finish(true));
        shadow.appendChild(wrap);
    }

    function openReportIssue(item) {
        const title = '[举报] ' + item.id;
        const body = [
            '### 举报的条目',
            '',
            '`' + item.id + '`　（' + (item.name || '') + ' · ' + (item.type === 'theme' ? '主题' : '插件') + ' · by ' + (item.author || '匿名') + '）',
            '',
            '### 问题类型',
            '',
            '- [ ] 看起来在骗人（诱导输入密码 / Key 等）',
            '- [ ] 页面显示异常 / 挡不住内容',
            '- [ ] 内容不适合出现在这里',
            '- [ ] 其他',
            '',
            '### 具体描述',
            '',
            '（在这里写清楚你看到了什么；有截图的话可以直接把图拖进来）',
            '',
            '### 处理时效',
            '',
            '维护者是学生，周中拿不到手机，**举报统一在周末 / 节假日处理**。',
            '如果情况紧急，麻烦在原始帖子评论区也留一句，作者通常回得更快。',
            '',
            '### 你的浏览器',
            '',
            navigator.userAgent
        ].join('\n');
        const url = REPO_URL + '/issues/new?labels=report&title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
        try {
            window.open(url, '_blank', 'noopener');
        } catch (e) {
            copyText(url);
            toast('已复制举报链接，粘贴到浏览器打开就行');
        }
    }

    /* ---------------- DOM 桥 ----------------
     *
     * 插件在沙盒里没有 document，所以「改页面」这件事只能由宿主代做。
     * 两档：
     *   锚点档：清单里声明 "anchor": ["editor"]，只能操作锚点根之内的节点
     *   整页档：申请 dom-global，可以动整页，但仍禁止：删节点、写 innerHTML、
     *           碰扩展自己的节点、改 href/src、插入脚本类标签
     *
     * 插件侧拿到的是**句柄**（字符串），不是 DOM 对象 —— postMessage 传不过去，
     * 也没法让插件留着引用去搞事。句柄只在本次页面生命周期内有效。
     */

    const DOM_ANCHOR_KINDS = ['editor', 'composer', 'post', 'header'];

    const DOM_ANCHORS = {
        editor: ['textarea#post-content', 'textarea[name="content"]', '.ProseMirror', '[contenteditable="true"]', 'form textarea'],
        composer: ['main form', 'form'],
        post: ['article', '[class*="prose"]', 'main'],
        header: ['header', 'nav', '[role="banner"]']
    };

    function domAnchorRoot(kind) {
        const list = DOM_ANCHORS[kind];
        if (!list) return null;
        for (const sel of list) {
            const el = document.querySelector(sel);
            if (el) return el;
        }
        return null;
    }

    const domHandles = new Map();   // handle -> { el, pluginId }
    let domSeq = 0;

    function domHandleOf(el, pluginId) {
        if (!el) return null;
        let found = null;
        domHandles.forEach((v, k) => { if (!found && v.el === el && v.pluginId === pluginId) found = k; });
        if (found) return found;
        const h = 'n' + (++domSeq);
        domHandles.set(h, { el: el, pluginId: pluginId });
        return h;
    }

    function domElOf(handle, pluginId) {
        const rec = domHandles.get(String(handle));
        if (!rec || rec.pluginId !== pluginId) throw new Error('无效的节点句柄（跨插件或已失效）');
        if (!rec.el || !rec.el.isConnected) throw new Error('这个节点已经不在页面上了');
        return rec.el;
    }

    const PICKCAT_OWN = '#pickcat-settings-host, #pickcat-decor, #pickcat-plugin-bar, .pickcat-ws-card, #pickcat-ws-toast, #pickcat-cursor-style, #pickcat-custom-theme-style, #pickcat-sandbox-frame';

    // 这个插件能不能碰这个节点
    function domAllowed(rec, el) {
        if (!el || el.nodeType !== 1) return false;
        if (el === document.documentElement) return false;
        if (el.closest(PICKCAT_OWN)) return false;

        if ((rec.permissions || []).indexOf('dom-global') >= 0) return true;

        const anchors = Array.isArray(rec.anchor) ? rec.anchor : [];
        if (!anchors.length) return false;
        return anchors.some((k) => {
            const root = domAnchorRoot(k);
            return root && (root === el || root.contains(el));
        });
    }

    function domNeed(rec, el) {
        if (!domAllowed(rec, el)) {
            const anchors = Array.isArray(rec.anchor) ? rec.anchor.join(' / ') : '（未声明）';
            throw new Error('这个节点不在插件被允许的范围内（锚点：' + anchors + '）');
        }
    }

    const DOM_ATTR_ALLOW = ['class', 'title', 'placeholder', 'role', 'tabindex', 'disabled', 'hidden', 'aria-label', 'aria-hidden', 'aria-expanded', 'aria-selected'];
    function domAttrOk(name) {
        if (DOM_ATTR_ALLOW.indexOf(name) >= 0) return true;
        return /^data-[a-z0-9-]+$/.test(name) || /^aria-[a-z]+$/.test(name);
    }

    // 样式白名单（和主题审计器同一套思路：只允许「画」，不允许「藏」和「连网」）
    const DOM_STYLE_ALLOW = /^(color|background(-[a-z]+)?|border(-[a-z]+)?|box-shadow|outline(-[a-z]+)?|font(-[a-z]+)?|line-height|letter-spacing|text-(align|decoration|transform|shadow|overflow|wrap)|opacity|fill|stroke|padding(-[a-z]+)?|margin(-[a-z]+)?|gap|row-gap|column-gap|display|align-[a-z]+|justify-[a-z]+|flex(-[a-z]+)?|grid(-[a-z]+)?|width|height|min-[a-z]+|max-[a-z]+|top|left|right|bottom|position|overflow(-[a-z]+)?|border-radius|box-sizing|cursor|z-index|transform|transition(-[a-z]+)?|animation(-[a-z]+)?|backdrop-filter|object-fit|list-style(-[a-z]+)?|visibility|white-space|word-break|order|aspect-ratio)$/;
    const DOM_STYLE_DENY_VAL = /url\s*\(|expression\s*\(|javascript:|@import|<script/i;

    function domStyleOk(prop, value) {
        if (!DOM_STYLE_ALLOW.test(prop)) throw new Error('样式属性「' + prop + '」不在白名单里');
        const v = String(value);
        if (v.length > 200) throw new Error('样式值太长');
        if (DOM_STYLE_DENY_VAL.test(v)) throw new Error('样式值里有被禁止的写法');
        if (prop === 'position' && /fixed|sticky/.test(v)) throw new Error('插件不能用 position:' + v);
        if (prop === 'z-index' && Math.abs(parseInt(v, 10) || 0) > 1200) throw new Error('z-index 超出范围（±1200）');
        return v;
    }

    // 极简 HTML 消毒：只留结构性标签，属性同样走白名单
    const DOM_TAGS_ALLOW = ['div', 'span', 'p', 'b', 'i', 'em', 'strong', 'small', 'br', 'hr', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'button', 'section', 'header', 'footer', 'label'];
    function domSanitize(html) {
        const doc = new DOMParser().parseFromString('<div id="r">' + String(html).slice(0, 20000) + '</div>', 'text/html');
        const root = doc.getElementById('r');
        const walk = (node) => {
            Array.from(node.children).forEach((el) => {
                const tag = el.tagName.toLowerCase();
                if (DOM_TAGS_ALLOW.indexOf(tag) < 0) {
                    el.remove();
                    return;
                }
                Array.from(el.attributes).forEach((a) => {
                    const name = a.name.toLowerCase();
                    if (name === 'style') {
                        let safe = '';
                        el.style.cssText.split(';').forEach((pair) => {
                            const idx = pair.indexOf(':');
                            if (idx < 0) return;
                            const p = pair.slice(0, idx).trim().toLowerCase();
                            const v = pair.slice(idx + 1).trim();
                            try { if (domStyleOk(p, v)) safe += p + ':' + v + ';'; } catch (e) { }
                        });
                        el.setAttribute('style', safe);
                        return;
                    }
                    if (!domAttrOk(name)) el.removeAttribute(a.name);
                });
                if (el.hasAttribute('class')) {
                    const cls = el.getAttribute('class').split(/\s+/).filter((c) => /^[a-zA-Z][\w-]{0,40}$/.test(c));
                    el.setAttribute('class', cls.join(' '));
                }
                walk(el);
            });
        };
        walk(root);
        return root.innerHTML;
    }

    const domObservers = new Map();   // pluginId -> [MutationObserver]
    function domObserve(rec, args, pluginId) {
        const list = domObservers.get(pluginId) || [];
        if (list.length >= 3) throw new Error('最多同时监听 3 个区域');
        const target = args && args.anchor
            ? domAnchorRoot(args.anchor)
            : (rec.permissions || []).indexOf('dom-global') >= 0 ? document.body : null;
        if (!target) throw new Error('找不到要监听的区域');
        let timer = 0;
        const mo = new MutationObserver(() => {
            if (timer) return;
            timer = setTimeout(() => {
                timer = 0;
                try {
                    sendToSandbox({ type: 'event', payload: { name: 'dom-change', anchor: args && args.anchor || 'global' } });
                } catch (e) { }
            }, 150);
        });
        mo.observe(target, { childList: true, subtree: true, characterData: true });
        list.push(mo);
        domObservers.set(pluginId, list);
        return { ok: true, watching: list.length };
    }
    function domUnobserveAll(pluginId) {
        (domObservers.get(pluginId) || []).forEach((mo) => { try { mo.disconnect(); } catch (e) { } });
        domObservers.delete(pluginId);
        Array.from(domHandles.entries()).forEach(([h, v]) => { if (v.pluginId === pluginId) domHandles.delete(h); });
    }

    function domCall(method, args, pluginId) {
        const rec = state.installed[pluginId];
        if (!rec) throw new Error('插件未安装或已卸载：' + pluginId);
        const a = args || {};

        if (method === 'dom.query') {
            const sel = String(a.selector || '').slice(0, 200);
            if (!sel) throw new Error('缺少 selector');
            const root = a.anchor ? domAnchorRoot(a.anchor) : ((rec.permissions || []).indexOf('dom-global') >= 0 ? document.body : null);
            if (!root) throw new Error('找不到锚点区域：' + (a.anchor || '(未声明)'));
            const limit = Math.min(Number(a.limit) || 50, 200);
            const els = Array.from(root.querySelectorAll(sel)).slice(0, limit).filter((el) => domAllowed(rec, el));
            return {
                count: els.length,
                handles: els.map((el) => domHandleOf(el, pluginId)),
                tags: els.map((el) => el.tagName.toLowerCase())
            };
        }

        if (method === 'dom.observe') return domObserve(rec, a, pluginId);

        const el = domElOf(a.handle, pluginId);
        domNeed(rec, el);

        if (method === 'dom.text') return String(el.innerText || el.textContent || '').slice(0, 20000);
        if (method === 'dom.attr') return el.getAttribute(String(a.name || ''));

        if (method === 'dom.setAttr') {
            const name = String(a.name || '').toLowerCase();
            if (!domAttrOk(name)) throw new Error('属性「' + name + '」不在白名单里');
            if (a.value === null || a.value === undefined) { el.removeAttribute(name); return true; }
            el.setAttribute(name, String(a.value).slice(0, 2000));
            return true;
        }

        if (method === 'dom.addClass' || method === 'dom.removeClass') {
            const cls = String(a.class || '').split(/\s+/).filter((c) => /^[a-zA-Z][\w-]{0,40}$/.test(c));
            if (!cls.length) throw new Error('类名不合法');
            cls.forEach((c) => { method === 'dom.addClass' ? el.classList.add(c) : el.classList.remove(c); });
            return true;
        }

        if (method === 'dom.style') {
            const prop = String(a.prop || '').toLowerCase();
            const value = domStyleOk(prop, a.value);
            el.style.setProperty(prop, value);
            return true;
        }

        if (method === 'dom.setText') {
            el.textContent = String(a.text === undefined ? '' : a.text).slice(0, 2000);
            return true;
        }

        if (method === 'dom.insert') {
            const html = domSanitize(a.html);
            const pos = a.position === 'before' ? 'beforebegin' : a.position === 'after' ? 'afterend' : a.position === 'prepend' ? 'afterbegin' : 'beforeend';
            el.insertAdjacentHTML(pos, html);
            return { ok: true };
        }

        throw new Error('未知的 DOM 操作：' + method);
    }

    const NEED_PERM = {
        getPostContent: 'dom-read',
        addInteractionButton: 'ui-interaction',
        showCard: 'ui-interaction',
        updateCard: 'ui-interaction',
        closeCard: 'ui-interaction',
        showToast: 'notify',
        copy: 'clipboard-write',
        'storage.set': 'storage',
        fetch: 'network',
        'dom.query': 'dom-read',
        'dom.text': 'dom-read',
        'dom.attr': 'dom-read',
        'dom.observe': 'dom-read',
        'dom.setAttr': 'dom-write',
        'dom.addClass': 'dom-write',
        'dom.removeClass': 'dom-write',
        'dom.style': 'dom-write',
        'dom.setText': 'dom-write',
        'dom.insert': 'dom-write'
    };

    // 插件消息配额：单插件每秒最多 60 条，防止恶意插件刷爆宿主
    const MSG_QUOTA = 60;
    const msgBuckets = new Map();   // pluginId -> { t, n }
    function checkQuota(pluginId) {
        const now = Date.now();
        let b = msgBuckets.get(pluginId);
        if (!b || now - b.t > 1000) { b = { t: now, n: 0 }; msgBuckets.set(pluginId, b); }
        b.n++;
        if (b.n > MSG_QUOTA) {
            throw new Error('调用太频繁（超过 ' + MSG_QUOTA + ' 次/秒），已限流');
        }
    }

    // 宿主侧再判一遍 hosts 白名单：沙盒里的判断不能当安全依据
    function hostAllowed(hosts, url) {
        let u;
        try { u = new URL(String(url)); } catch (e) { return false; }
        if (u.protocol !== 'https:') return false;
        const host = u.hostname.toLowerCase();
        return (hosts || []).some((h) => {
            h = String(h).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^\*\./, '');
            return host === h || host.slice(-(h.length + 1)) === '.' + h;
        });
    }

    // 唯一的网络出口：交给 background service worker
    function proxyFetch(pluginId, args) {
        const rec = state.installed[pluginId];
        if (!hostAllowed(rec.hosts, args && args.url)) {
            return Promise.reject(new Error('域名不在该插件的 hosts 白名单内，请求已被拦截'));
        }
        return new Promise((resolve, reject) => {
            let done = false;
            const timer = setTimeout(() => {
                if (done) return;
                done = true;
                reject(new Error('网络请求超时'));
            }, 32000);
            try {
                chrome.runtime.sendMessage({
                    type: 'pickcat-net',
                    payload: {
                        url: args.url,
                        method: args.method || 'GET',
                        headers: args.headers || {},
                        body: args.body
                    }
                }, (res) => {
                    if (done) return;
                    done = true;
                    clearTimeout(timer);
                    const err = chrome.runtime.lastError;
                    if (err) { reject(new Error('网络通道不可用：' + err.message)); return; }
                    resolve(res || { ok: false, error: '没有拿到响应' });
                });
            } catch (e) {
                if (done) return;
                done = true;
                clearTimeout(timer);
                reject(new Error('网络通道不可用：' + ((e && e.message) || e)));
            }
        });
    }

    function handleCall(method, args, pluginId) {
        const rec = state.installed[pluginId];
        if (!rec || rec.type !== 'plugin') throw new Error('插件 ' + pluginId + ' 未安装或已停用');
        checkQuota(pluginId);
        const need = NEED_PERM[method];
        if (need && (rec.permissions || []).indexOf(need) === -1) {
            throw new Error('插件没有申请「' + need + '」权限，调用被拒绝');
        }

        switch (method) {
            case 'fetch': return proxyFetch(pluginId, args || {});
            case 'getPostContent': return getPostContent();
            case 'addInteractionButton': return addButton(pluginId, args);
            case 'removeInteractionButton': removeButton(args.buttonId); return true;
            case 'showCard': return showCard(args, pluginId);
            case 'updateCard': updateCard(args.cardId, args.text); return true;
            case 'closeCard': closeCard(args.cardId); return true;
            case 'showToast': toast(args.text); return true;
            case 'copy': return copyText(args.text);
            case 'storage.set': return saveStorage(pluginId, args.key, args.value);
            case 'dom.query':
            case 'dom.text':
            case 'dom.attr':
            case 'dom.observe':
            case 'dom.setAttr':
            case 'dom.addClass':
            case 'dom.removeClass':
            case 'dom.style':
            case 'dom.setText':
            case 'dom.insert': return domCall(method, args, pluginId);
            default: throw new Error('未知的调用：' + method);
        }
    }

    /* ---------------- 插件能用到的能力实现 ---------------- */

    function getPostContent() {
        const pick = (sels) => {
            for (const s of sels) {
                const el = document.querySelector(s);
                if (el && el.innerText && el.innerText.trim().length > 60) return el;
            }
            return null;
        };
        const h1 = document.querySelector('h1');
        let title = (h1 && h1.innerText ? h1.innerText : '').trim();
        if (!title) title = (document.title || '').replace(/\s*[-|｜—].*$/, '').trim();

        const box = pick(['article', 'main', '[class*="prose"]', '[class*="markdown"]', '[class*="post-content"]', '[class*="postContent"]', '[class*="detail"]']);
        const raw = box ? box.innerText : (document.body ? document.body.innerText : '');
        const text = String(raw || '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
        return { title: title, text: text.slice(0, 12000), url: location.href };
    }

    function ensurePageStyle() {
        if (pageStyleInjected) return;
        pageStyleInjected = true;
        const st = document.createElement('style');
        st.id = 'pickcat-ws-style';
        st.textContent = `
            #pickcat-plugin-bar { position: fixed; left: 18px; bottom: 96px; z-index: 999990; display: flex; flex-direction: column; gap: 8px; }
            #pickcat-plugin-bar .ws-pbtn { display: flex; align-items: center; gap: 6px; padding: 9px 14px; border-radius: 999px;
                border: 1px solid rgba(255,255,255,.18); background: rgba(28,28,38,.86); color: #fff; font: 600 13px/1 system-ui, sans-serif;
                cursor: pointer; box-shadow: 0 8px 22px rgba(0,0,0,.28); backdrop-filter: blur(10px); transition: transform .18s ease, background .18s ease; }
            #pickcat-plugin-bar .ws-pbtn:hover { transform: translateY(-2px); background: rgba(79,70,229,.9); }
            .pickcat-ws-card { position: fixed; right: 22px; bottom: 90px; z-index: 999991; width: 340px; max-height: 68vh;
                display: flex; flex-direction: column; background: rgba(24,24,32,.94); color: #e8e8ef; border: 1px solid rgba(255,255,255,.14);
                border-radius: 14px; box-shadow: 0 18px 50px rgba(0,0,0,.42); backdrop-filter: blur(12px);
                font: 13px/1.6 system-ui, sans-serif; overflow: hidden; }
            .pickcat-ws-card .ws-ch { display: flex; align-items: center; gap: 8px; padding: 11px 12px; border-bottom: 1px solid rgba(255,255,255,.1); }
            .pickcat-ws-card .ws-ct { flex: 1; font-weight: 700; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            .pickcat-ws-card .ws-cx { border: 0; background: transparent; color: #9aa0b4; font-size: 18px; line-height: 1; cursor: pointer; padding: 0 4px; }
            .pickcat-ws-card .ws-cb { padding: 12px; overflow: auto; white-space: pre-wrap; word-break: break-word; font-size: 13px; }
            .pickcat-ws-card .ws-cb::-webkit-scrollbar { width: 10px; }
            .pickcat-ws-card .ws-cb::-webkit-scrollbar-track { background: transparent; }
            .pickcat-ws-card .ws-cb::-webkit-scrollbar-thumb { background-color: rgba(255,255,255,.18);
                border-radius: 999px; border: 3px solid transparent; background-clip: content-box; }
            .pickcat-ws-card .ws-cb:hover::-webkit-scrollbar-thumb { background-color: rgba(255,255,255,.34); background-clip: content-box; }
            .pickcat-ws-card .ws-cf { display: flex; gap: 8px; padding: 8px 12px 12px; }
            .pickcat-ws-card .ws-cf button { flex: 1; padding: 7px; border-radius: 8px; border: 1px solid rgba(255,255,255,.16);
                background: transparent; color: #d7d9e3; font: 600 12px system-ui, sans-serif; cursor: pointer; }
            .pickcat-ws-card .ws-cf button:hover { border-color: #7c7cf0; color: #b9b9ff; }
            .pickcat-ws-card.loading .ws-cb::after { content: ''; display: inline-block; width: 9px; height: 9px; margin-left: 6px;
                border-radius: 50%; border: 2px solid rgba(255,255,255,.35); border-top-color: #fff; animation: pickcat-spin .8s linear infinite; }
            @keyframes pickcat-spin { to { transform: rotate(360deg); } }
        `;
        (document.head || document.documentElement).appendChild(st);
    }

    function ensureBar() {
        let bar = document.getElementById('pickcat-plugin-bar');
        if (!bar) {
            ensurePageStyle();
            bar = document.createElement('div');
            bar.id = 'pickcat-plugin-bar';
            (document.body || document.documentElement).appendChild(bar);
        }
        return bar;
    }

    function addButton(pluginId, args) {
        const bar = ensureBar();
        if (bar.querySelector(`[data-btn="${CSS.escape(args.buttonId)}"]`)) return true;
        const b = document.createElement('button');
        b.className = 'ws-pbtn';
        b.dataset.btn = args.buttonId;
        b.dataset.plugin = pluginId;
        const icon = document.createElement('span');
        icon.textContent = args.icon || '✨';
        const label = document.createElement('span');
        label.textContent = args.label || '插件';
        b.appendChild(icon);
        b.appendChild(label);
        b.addEventListener('click', () => {
            sendToSandbox({ type: 'event', payload: { name: 'button-click', buttonId: args.buttonId } });
        });
        bar.appendChild(b);
        return true;
    }

    function removeButton(buttonId) {
        const el = document.querySelector(`#pickcat-plugin-bar [data-btn="${CSS.escape(buttonId)}"]`);
        if (el) el.remove();
        const bar = document.getElementById('pickcat-plugin-bar');
        if (bar && !bar.children.length) bar.remove();
    }

    function removePluginUi(pluginId) {
        const bar = document.getElementById('pickcat-plugin-bar');
        if (bar) {
            Array.prototype.slice.call(bar.querySelectorAll('[data-plugin]')).forEach((b) => {
                if (b.dataset.plugin === pluginId) b.remove();
            });
            if (!bar.children.length) bar.remove();
        }
        Array.prototype.slice.call(document.querySelectorAll('.pickcat-ws-card[data-plugin="' + CSS.escape(pluginId) + '"]')).forEach((c) => c.remove());
    }

    function showCard(args, pluginId) {
        ensurePageStyle();
        const id = 'pickcat-ws-card-' + (++cardSeq);
        const el = document.createElement('div');
        el.className = 'pickcat-ws-card' + (args.loading ? ' loading' : '');
        el.id = id;
        if (pluginId) el.dataset.plugin = pluginId;
        el.innerHTML = '<div class="ws-ch"><span class="ws-ct"></span><button class="ws-cx" title="关闭">×</button></div>' +
            '<div class="ws-cb"></div><div class="ws-cf"><button class="ws-copy">复制</button></div>';
        el.querySelector('.ws-ct').textContent = args.title || '插件输出';
        el.querySelector('.ws-cb').textContent = args.text || '';
        el.querySelector('.ws-cx').addEventListener('click', () => el.remove());
        el.querySelector('.ws-copy').addEventListener('click', () => {
            copyText(el.querySelector('.ws-cb').textContent || '').then(() => toast('已复制'));
        });
        (document.body || document.documentElement).appendChild(el);
        return id;
    }

    function updateCard(cardId, text) {
        const el = document.getElementById(cardId);
        if (!el) return;
        el.classList.remove('loading');
        el.querySelector('.ws-cb').textContent = text;
    }

    function closeCard(cardId) {
        const el = document.getElementById(cardId);
        if (el) el.remove();
    }

    function copyText(text) {
        const done = () => toast('已复制到剪贴板');
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
        }
        return Promise.resolve(fallbackCopy(text, done));
    }

    function fallbackCopy(text, done) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请手动选中复制'); }
        ta.remove();
    }

    function saveStorage(pluginId, key, value) {
        if (!pluginData[pluginId]) pluginData[pluginId] = {};
        pluginData[pluginId][key] = value;
        return savePluginData(pluginId).then(() => true);
    }

    /* ---------------- 启动插件 ---------------- */

    async function sha256Hex(text) {
        try {
            if (!(window.crypto && window.crypto.subtle && window.TextEncoder)) return '';
            const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
            return Array.prototype.map.call(new Uint8Array(buf), (b) => ('00' + b.toString(16)).slice(-2)).join('');
        } catch (e) {
            return '';
        }
    }

    async function loadPluginCode(item) {
        // 本机插件：代码就存在 chrome.storage.local，没有 URL、也没有指纹可比
        if (item.dev) {
            const key = DEV_CODE_PREFIX + item.id;
            const code = (await get([key]))[key];
            if (!code) throw new Error('本机插件的代码不见了，请重新选一次文件');
            if (code.length > 200 * 1024) throw new Error('插件代码超过 200KB');
            return code;
        }
        let url = '';
        if (item.entry) url = assetUrl(item, item.entry);
        else if (item.url) url = assetUrl(item, item.url);
        if (!url) throw new Error('该插件没有代码入口');

        const res = await fetch(url, { cache: 'no-cache' });
        if (!res.ok) throw new Error('读取插件代码失败：' + res.status);
        const code = await res.text();
        if (!code || code.length > 200 * 1024) throw new Error('插件代码为空或超过 200KB');

        // 社区插件带 sha256 时必须对得上，防止 CDN 上的内容被换掉
        if (item.sha256) {
            const got = await sha256Hex(code);
            if (!got) throw new Error('本环境不支持指纹校验，已拒绝运行');
            if (got !== item.sha256) throw new Error('代码指纹不匹配（清单写的是 ' + item.sha256.slice(0, 8) + '…，实际 ' + got.slice(0, 8) + '…）');
        } else if (item.source === 'community') {
            throw new Error('社区插件必须在清单里提供 sha256');
        }
        return code;
    }

    // 沙盒是懒创建的，冷启动可能慢一拍：给它几次重试的机会，而不是一次就放弃。
    const SANDBOX_MAX_TRIES = 3;
    let sandboxTries = 0;
    let sandboxRetryTimer = null;

    function scheduleSandboxRetry() {
        if (sandboxRetryTimer) return;
        sandboxRetryTimer = setTimeout(() => {
            sandboxRetryTimer = null;
            runPlugins();
        }, sandboxTries * 1200);
    }

    // 沙盒真正就绪的那一刻，如果刚才因为没就绪而跳过启动，就补跑一次。
    function onSandboxReady() {
        // 只有「确实跳过过」才补跑，否则正常冷启动会重复启动一遍插件。
        const skipped = sandboxTries > 0;
        sandboxTries = 0;
        if (sandboxRetryTimer) { clearTimeout(sandboxRetryTimer); sandboxRetryTimer = null; }
        if (!skipped) return;
        const pending = Object.keys(state.installed).some((id) => {
            const rec = state.installed[id];
            return rec && rec.type === 'plugin' && rec.enabled !== false && !rec.crashed;
        });
        if (pending) setTimeout(() => { runPlugins(); }, 0);
    }

    async function runPlugins() {
        if (state.safeMode) return;
        const targets = Object.keys(state.installed).filter((id) => {
            const rec = state.installed[id];
            if (rec.revoked || isRevoked(id)) return false;   // 被下架的插件永不再启动
            if (rec.type !== 'plugin' || rec.enabled === false) return false;
            return true;
        });
        if (!targets.length) return;
        dbg('[pickcat-workshop] 启动插件：' + targets.join(', ') + '（已安装清单：' +
            (Object.keys(state.installed).join(',') || '(空)') + '）');

        await ensureSandbox();
        if (!frameReady) {
            // 沙盒是懒创建的，冷启动那一下偶尔会赶不上（iframe 还没跑起来）。
            // 这不是错误，重试就好 —— 以前这里直接 warn + 放弃，用户看到的是
            // 「沙盒未就绪」的报错，而且插件直到刷新页面才可能起来。
            if (sandboxTries < SANDBOX_MAX_TRIES) {
                sandboxTries += 1;
                dbg('[pickcat-workshop] 沙盒还没就绪，' + (sandboxTries * 1200) + 'ms 后重试（第 ' +
                    sandboxTries + '/' + SANDBOX_MAX_TRIES + ' 次）');
                scheduleSandboxRetry();
            } else {
                console.warn('[pickcat-workshop] 沙盒尝试 ' + SANDBOX_MAX_TRIES + ' 次仍未就绪，本次不启动插件（刷新页面即可重试）');
                sandboxTries = 0;
            }
            return;
        }
        sandboxTries = 0;

        for (const id of targets) {
            const rec = state.installed[id];
            const item = itemById(id);
            if (!item) continue;
            // 上次卡死过的插件不自动启动，等用户在卡片上点「重试」
            if (rec.crashed) continue;
            try {
                const code = await loadPluginCode(item);

                // 代码指纹变了 = 作者换了内容，必须让用户重新确认一次，
                // 不能因为「已经装过了」就静默升级权限。
                const hash = await sha256Hex(code);
                if (rec.dev) {
                    // 本机插件是你自己改自己测的，重传就该直接生效，不该弹「代码已更新」
                    if (hash) rec.codeHash = hash;
                } else {
                    if (hash && rec.codeHash && rec.codeHash !== hash) {
                        rec.needsConfirm = true;
                        rec.newHash = hash;
                        await saveState();
                        toast('「' + item.name + '」代码已更新，请到创意工坊重新确认');
                        render();
                        continue;
                    }
                    if (rec.needsConfirm) continue;      // 等用户确认
                    if (hash && !rec.codeHash) { rec.codeHash = hash; await saveState(); }
                }

                sendToSandbox({
                    type: 'run',
                    payload: {
                        id: id,
                        code: code,
                        data: pluginData[id] || {},
                        meta: {
                            id: item.id,
                            name: item.name,
                            version: item.version,
                            author: item.author,
                            hosts: rec.hosts || [],
                            granted: rec.permissions || []
                        }
                    }
                });
            } catch (e) {
                console.warn('[pickcat-workshop] 启动 ' + id + ' 失败：' + (e && e.message || e));
                toast('插件「' + item.name + '」启动失败');
            }
        }
    }

    /* ---------------- 事件绑定 ---------------- */

    // bind() 在 IIFE 作用域里，拿不到 mount(root) 的形参，所以把根节点存一份
    let wsRoot = null;

    function bind() {
        els.chips.addEventListener('click', (ev) => {
            const chip = ev.target.closest ? ev.target.closest('.ws-chip') : null;
            if (!chip) return;
            filterCat = chip.dataset.filter;
            render();
        });

        els.search.addEventListener('input', () => {
            keyword = els.search.value.trim();
            render();
        });

        // 「应急逃生」现在是按钮：按一下进逃生态，再按一下恢复
        if (els.safeMode) els.safeMode.addEventListener('click', () => setSafeMode(!state.safeMode));
        if (els.devMode) els.devMode.addEventListener('click', toggleDevMode);
        if (els.devPick) els.devPick.addEventListener('click', () => { if (els.devFile) els.devFile.click(); });
        if (els.devFile) els.devFile.addEventListener('change', onDevFilePicked);

        if (els.updateAll) {
            els.updateAll.addEventListener('click', () => { updateAll(); });
        }

        const openFullBtn = wsRoot ? wsRoot.getElementById('wsOpenFull') : null;
        if (openFullBtn) {
            openFullBtn.addEventListener('click', () => {
                // 交给 background 开新标签页。
                // 内容脚本直接 window.open('chrome-extension://…') 会被 Chrome 拦成
                // ERR_BLOCKED_BY_CLIENT —— 页面 origin 没有直达扩展页的权限。
                try {
                    chrome.runtime.sendMessage({ type: 'pickcat-open', payload: { page: 'workshop' } }, (res) => {
                        const err = (res && res.error) || (chrome.runtime.lastError && chrome.runtime.lastError.message);
                        if (!res || !res.ok) toast('打不开工坊页：' + (err || '未知原因'), 5000);
                    });
                } catch (e) {
                    toast('打不开工坊页：' + ((e && e.message) || e), 5000);
                }
            });
        }

        if (els.refresh) {
            els.refresh.addEventListener('click', async () => {
                els.refresh.disabled = true;
                els.refresh.textContent = '同步中…';
                // 手动同步 = 不听缓存，先把旧缓存删掉，免得又被它顶回来
                try { await remove([CATALOG_CACHE_KEY]); } catch (e) { /* ignore */ }
                const r = await refreshCommunity(null);
                els.refresh.disabled = false;
                els.refresh.textContent = '🌐 同步';
                toast(r === 'ok'
                    ? `社区清单已同步：${remoteMerged} 个条目` + (remoteUpdated ? `（清单 ${String(remoteUpdated).slice(0, 16).replace('T', ' ')}）` : '')
                    : '社区清单同步失败，先用内置内容');
            });
        }

        wsRoot.addEventListener('click', function (ev) {
            const btn = ev.target.closest ? ev.target.closest('button[data-act]') : null;
            if (!btn) return;
            const id = btn.dataset.id;
            const act = btn.dataset.act;
            const item = itemById(id);
            if (act === 'install' && item) install(item);
            else if (act === 'uninstall') uninstall(id);
            else if (act === 'toggle') togglePlugin(id);
            else if (act === 'reconfirm' && item) reconfirm(item);
            else if (act === 'revive') revivePlugin(id);
            else if (act === 'report' && item) reportItem(item);
            else if (act === 'update' && item) updateItem(item);
            else if (act === 'update-all') updateAll();
            else if (act === 'openPlugPage') {
                openPluginPage(id);
            }        }, true);

        wsRoot.addEventListener('change', function (ev) {
            const input = ev.target;
            if (!input || !input.dataset || !input.dataset.field) return;
            const card = input.closest('[data-card]');
            if (!card) return;
            const id = card.dataset.card;
            if (!pluginData[id]) pluginData[id] = {};
            if (!pluginData[id].settings) pluginData[id].settings = {};
            // switch 存 boolean，number 存数字，其余存字符串
            let val = input.value;
            if (input.dataset.kind === 'bool' || input.type === 'checkbox') val = !!input.checked;
            else if (input.type === 'number') val = input.value === '' ? '' : Number(input.value);
            pluginData[id].settings[input.dataset.field] = val;
            savePluginData(id).then(() => {
                sendToSandbox({ type: 'storage-sync', payload: { id: id, data: pluginData[id] } });
                toast('已保存设置');
            });
        });
    }

    /* ---------------- 对外接口 ---------------- */

    // 老用户补登记：清单里新加了 claims（比如万圣夜惊魂）时，不用卸载重装也能生效。
    // 只在「已安装版本」和「清单版本」不一致时补一次，这样用户手动点过「释放」不会被反复抢回去。
    async function syncClaimsFromCatalog() {
        let touched = false;
        for (const id of Object.keys(state.installed)) {
            const item = itemById(id);
            const rec = state.installed[id];
            if (!item || !rec || !item.claims || !item.claims.length) continue;
            if (rec.claimVer === item.version) continue;
            await pushClaims(item);
            rec.claimVer = item.version;
            touched = true;
            dbg('[pickcat-workshop] 已补登记接管项：', id, item.claims.map((c) => c.key).join(', '));
        }
        if (touched) {
            await saveState();
            loadAllConfigs();
            if (panelRefreshHook) { try { panelRefreshHook(); } catch (e) { /* ignore */ } }
        }
    }

    async function mount(root) {
        if (!mount.__iconGuard) {
            mount.__iconGuard = true;
            // 图床图挂了就退回 emoji，别留个破图占位
            document.addEventListener('error', function (e) {
                const t = e.target;
                if (!t || t.tagName !== 'IMG' || !t.parentElement) return;
                if (!t.parentElement.classList.contains('ws-ico')) return;
                t.parentElement.classList.remove('ws-ico');
                t.parentElement.textContent = '🖼';
            }, true);
        }
        shadow = root;
        wsRoot = root;
        els.grid = root.getElementById('wsGrid');
        els.chips = root.getElementById('wsChips');
        els.search = root.getElementById('wsSearch');
        els.safeMode = root.getElementById('wsSafeMode');
        els.devMode = root.getElementById('wsDevMode');
        els.devBar = root.getElementById('wsDevBar');
        els.devPick = root.getElementById('wsDevPick');
        els.devFile = root.getElementById('wsDevFile');
        els.status = root.getElementById('wsStatusText');
        els.refresh = root.getElementById('wsRefresh');
        els.updateAll = root.getElementById('wsUpdateAll');
        if (!els.grid) return;
        try {
            dbg('[pickcat-workshop] 工坊就绪 · v' + chrome.runtime.getManifest().version +
                ' · 逃生开关=' + (state.safeMode ? '开' : '关'));
        } catch (e) { /* ignore */ }

        bind();

        const res = await get([WS_STATE_KEY]);
        state = res[WS_STATE_KEY] && typeof res[WS_STATE_KEY] === 'object'
            ? Object.assign({ installed: {}, safeMode: false, pausedSkin: null }, res[WS_STATE_KEY])
            : { installed: {}, safeMode: false, pausedSkin: null };
        if (!state.installed) state.installed = {};

        const devRes = await get([DEV_MODE_KEY]);
        devMode = !!devRes[DEV_MODE_KEY];

        const dataKeys = Object.keys(state.installed).map((id) => WS_DATA_PREFIX + id);
        const dataRes = dataKeys.length ? await get(dataKeys) : {};
        dataKeys.forEach((k) => { pluginData[k.replace(WS_DATA_PREFIX, '')] = dataRes[k] || {}; });

        await loadCatalog();
        render();
        await syncClaimsFromCatalog();

        // 刷新页面后把皮肤重新贴回去（纯 CSS / 装饰件，不依赖插件沙盒）
        // 但「应急逃生」开着时不要贴 —— 那个开关的语义就是「现在别给我任何效果」。
        if (state.safeMode) {
            if (state.skin && state.skin.id && !state.pausedSkin) state.pausedSkin = state.skin.id;
            removeSkin();
        } else if (state.skin && state.skin.id) {
            const skinItem = itemById(state.skin.id);
            if (skinItem) await applySkin(skinItem);
        }

        if (runningCount() > 0) runPlugins();
    }

    function onTabOpen() {
        if (!els.grid) return;
        render();
        // 打开工坊不设门槛：逛市场、看主题都不需要签任何东西。
        // 需要确认的只有一件事 —— 让第三方代码在你页面上跑起来（装插件那一刻）。
        // 这里只留一句一次性提醒，不拦路。
        if (!hintShown) {
            hintShown = true;
            readConsent().then((signed) => {
                if (!signed) toast('装「主题」不用确认；装「插件」（会跑代码）时会请你看一次说明，签一次就够喵。', 8000);
            }).catch(() => { });
        }
    }

    /* 整页工坊（workshop.html）通过 background/tabs 消息调进这里。
       为什么让页面转手给内容脚本：注入 CSS、起沙盒、摘皮肤都只有页面上下文能做。 */
    async function cmd(op, payload) {
        const p = payload || {};
        if (op === 'ping') {
            return { ok: true, version: (function () { try { return chrome.runtime.getManifest().version; } catch (e) { return ''; } })(), installed: Object.keys(state.installed).length };
        }
        if (op === 'install') {
            const item = itemById(p.id);
            if (!item) return { ok: false, error: '清单里没有这个条目（可能已下架）' };
            if (isInstalled(p.id)) return { ok: true, already: true };
            await install(item, { skipConfirm: !!p.skipConfirm });
            return { ok: isInstalled(p.id) };
        }
        if (op === 'uninstall') {
            await uninstall(p.id);
            return { ok: !isInstalled(p.id) };
        }
        if (op === 'update') {
            const upItem = itemById(p.id);
            if (!upItem) return { ok: false, error: '清单里没有这个条目（可能已下架）' };
            if (!isInstalled(p.id)) return { ok: false, error: '它还没装呢' };
            await updateItem(upItem);
            return { ok: true };
        }
        if (op === 'toggle') {
            await togglePlugin(p.id);
            return { ok: true };
        }
        if (op === 'refresh') {
            await refreshCommunity(null);
            return { ok: true, total: catalog.length };
        }
        return { ok: false, error: '未知操作：' + op };
    }

    // 整页工坊发来的指令（content script 与扩展页共享 runtime）
    try {
        chrome.runtime.onMessage.addListener((msg, sender, reply) => {
            if (!msg || msg.type !== 'pickcat-ws') return false;
            if (sender && sender.id && sender.id !== chrome.runtime.id) return false;
            cmd(msg.op, msg.payload)
                .then((r) => reply(r || { ok: false }))
                .catch((e) => reply({ ok: false, error: String((e && e.message) || e) }));
            return true;   // 异步回包
        });
    } catch (e) { /* 扩展上下文失效时忽略 */ }

    return { mount: mount, onTabOpen: onTabOpen, onPluginTab: onPluginTab, run: runPlugins, toast: toast };
})();

/* ==========================================================================
   模块 9：内置 AI 助手（角色层 + 聊天面板 + 设置）
   —— 角色：用户从 4 张内置图里挑一张，或自己上传；点击展开面板。
   —— 面板两个 Tab：聊天（带当前页上下文）/ 统计（P3 接入）。
   —— 网络：一律走 background 的 pickcat-ai 出口，content 不直接跨域。
   ========================================================================== */

/* 声明已上移到文件顶部（避免 TDZ） */

function aiEsc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
}

function aiNormalizeCfg(raw) {
    const c = Object.assign({}, AI_DEFAULT, raw || {});
    c.enabled = c.enabled === true;
    c.autosum = c.autosum === true;
    c.sumcache = c.sumcache !== false;
    c.editor = c.editor === true;
    c.petOn = c.petOn !== false;
    c.key = String(c.key || '');
    c.model = String(c.model || '').trim().slice(0, 60) || AI_DEFAULT.model;
    c.modelCustom = String(c.modelCustom || '').trim().slice(0, 60);
    c.systemPrompt = String(c.systemPrompt || '').slice(0, 4000);
    c.sumPrompt = String(c.sumPrompt || '').slice(0, 2000);
    c.sumSystem = String(c.sumSystem || '').slice(0, 2000);
    c.base = String(c.base || '').trim() || AI_DEFAULT.base;
    c.petImg = String(c.petImg || '');
    c.petPick = AI_PET_CHOICES.indexOf(String(c.petPick || '')) >= 0 ? String(c.petPick) : AI_PET_CHOICES[0];
    c.petSize = Math.max(60, Math.min(260, Number(c.petSize) || 138));
    c.petOpacity = Math.max(0.2, Math.min(1, Number(c.petOpacity) || 1));
    c.petSide = ['auto', 'left', 'right'].indexOf(String(c.petSide)) >= 0 ? String(c.petSide) : 'auto';
    c.petMirror = ['auto', 'on', 'off'].indexOf(String(c.petMirror)) >= 0 ? String(c.petMirror) : 'auto';
    c.preferPeer = raw && raw.preferPeer === false ? false : true;
    return c;
}

function aiImageSrc() {
    if (aiCfg.petImg) return aiCfg.petImg;
    try {
        return safeGetURL(aiCfg.petPick);
    } catch (e) {
        return '';
    }
}

function aiHasKey() {
    return aiCfg.enabled && !!String(aiCfg.key || '').trim();
}

/* ---------------- 页面上下文 ---------------- */

function aiPageContext(maxChars) {
    const limit = maxChars || 6000;
    const out = [];
    const title = (document.querySelector('h1') || {}).textContent || document.title || '';
    out.push('页面标题：' + String(title).trim().slice(0, 200));
    out.push('页面地址：' + location.href);
    let body = '';
    const root = document.querySelector('article') || document.querySelector('main') || document.body;
    if (root) {
        const clone = root.cloneNode(true);
        clone.querySelectorAll('script,style,noscript,#pickcat-settings-host,#pickcat-pet-host,#pickcat-plugin-bar,.pickcat-ws-card').forEach(function (n) {
            n.remove();
        });
        body = String(clone.innerText || clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
    }
    if (body.length > limit) body = body.slice(0, limit) + '\n…（后文已截断）';
    out.push('正文：\n' + body);
    return out.join('\n');
}

/* ---------------- 请求 ---------------- */

let aiReqSeq = 0;
let aiPendingId = '';
let aiCancelled = false;

function aiRequest(messages, opts) {
    const o = opts || {};
    const reqId = 'ai' + (++aiReqSeq) + '_' + Date.now();
    return new Promise(function (resolve, reject) {
        if (!aiHasKey()) {
            reject(new Error('还没配置 API Key，先去「设置 → AI 助手」填一下喵'));
            return;
        }
        let done = false;
        const timer = setTimeout(function () {
            if (done) return;
            done = true;
            aiPendingId = '';
            reject(new Error('等太久了（45 秒），可能是网络或接口在排队'));
        }, 45000);
        try {
            aiPendingId = reqId;
            aiCancelled = false;
            chrome.runtime.sendMessage({
                type: 'pickcat-ai',
                payload: {
                    id: reqId,
                    base: aiCfg.base,
                    key: aiCfg.key,
                    model: aiEffectiveModel(),
                    messages: messages,
                    maxTokens: o.maxTokens || 1200,
                    temperature: typeof o.temperature === 'number' ? o.temperature : 0.3
                }
            }, function (res) {
                if (done) return;
                done = true;
                clearTimeout(timer);
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message || '扩展内部通信失败'));
                    return;
                }
                if (!res || !res.ok) {
                    reject(new Error((res && res.error) || '接口没有返回内容'));
                    return;
                }
                aiPendingId = '';
                resolve({
                    text: String(res.text || '').trim(),
                    usage: res.usage || null,
                    model: res.model || aiEffectiveModel()
                });
            });
        } catch (e) {
            done = true;
            clearTimeout(timer);
            reject(e);
        }
    });
}

function aiCancel() {
    const id = aiPendingId;
    if (!id) return;
    aiCancelled = true;
    try {
        chrome.runtime.sendMessage({ type: 'pickcat-ai-cancel', payload: { id: id } });
    } catch (e) {}
}

/* ---------------- 角色层 ---------------- */

function aiPetBuild() {
    if (aiPetHost && aiPetHost.isConnected) return aiPetRoot;

    const host = document.createElement('div');
    host.id = 'pickcat-pet-host';
    host.style.cssText = 'all:initial;position:fixed;right:0;bottom:0;width:0;height:0;z-index:2147482999;';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = [
        '<style>',
        '.pet-root{position:fixed;display:flex;flex-direction:column;gap:10px;',
        '  font:14px/1.6 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#ebebeb;}',
        '.pet-root[data-side="right"]{right:-26px;align-items:flex-end;}',
        '.pet-root[data-side="left"]{left:-26px;align-items:flex-start;}',
        '.pet-root[data-side="right"] .pet-btn:hover img{transform:translateX(-16px) scaleX(var(--pet-flip,1));}',
        '.pet-root[data-side="left"] .pet-btn:hover img{transform:translateX(16px) scaleX(var(--pet-flip,1));}',
        '.pet-btn{display:block;position:relative;z-index:1;padding:0;margin:0;border:0;background:transparent;cursor:grab;height:var(--pet-h,138px);opacity:var(--pet-op,1);',
        '  transition:filter .2s ease;filter:drop-shadow(0 10px 22px rgba(0,0,0,.42));}',
        '.pet-btn img{height:100%;width:auto;display:block;pointer-events:none;user-select:none;}',
        '.pet-root .pet-btn img{transform:scaleX(var(--pet-flip,1));transition:transform .24s cubic-bezier(.22,.61,.36,1);}',
        '.pet-btn:hover{filter:drop-shadow(0 14px 28px rgba(0,0,0,.5));}',
        '.pet-root.busy .pet-btn{animation:petNod 1.1s ease-in-out infinite;}',
        '@keyframes petNod{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-4px) scale(1.03)}}',
        '.pet-panel{position:fixed;z-index:2;width:364px;height:486px;display:flex;flex-direction:column;overflow:hidden;border-radius:14px;',
        '  opacity:0;visibility:hidden;pointer-events:none;transform:translateY(14px) scale(.985);',
        '  transition:opacity .2s ease,transform .26s cubic-bezier(.22,.61,.36,1),visibility .2s;',
        '  background:#1f1f1f;border:1px solid #2b2b2b;box-shadow:0 24px 64px rgba(0,0,0,.5);}',
        '.pet-panel.open{opacity:1;visibility:visible;pointer-events:auto;transform:none;}',
        '.pet-root.hop .pet-btn{animation:petHop .55s ease;}',
        '@keyframes petHop{0%,100%{transform:translateY(0)}30%{transform:translateY(-9px) rotate(-5deg)}60%{transform:translateY(-3px) rotate(4deg)}}',
        '.pp-use{margin-top:4px;font-size:10.5px;color:#7a7a7a;}',
        '.pp-src{margin-top:2px;opacity:.85;}',
        '.pet-root.pet-light .pp-src{color:#8a8a8a;}',
        '.ps-sec{margin:12px 0 6px;font-size:11.5px;color:#8a8a8a;letter-spacing:.02em;}',
        '.ps-sec:first-child{margin-top:0;}',
        '.ps-dim{color:#8a8a8a;line-height:1.6;}',
        '.ps-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;}',
        '.ps-cell{display:flex;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;background:#262626;}',
        '.ps-cell span{color:#8a8a8a;font-size:11.5px;}',
        '.ps-cell b{font-size:12.5px;}',
        '.ps-act{display:flex;gap:8px;margin-top:14px;}',
        '.ps-btn{height:30px;padding:0 12px;border-radius:8px;border:1px solid #3a3a3a;background:#2b2b2b;color:#ebebeb;font-size:12px;cursor:pointer;}',
        '.ps-btn:hover{border-color:#fa322d;color:#fa322d;}',
        '.ps-big{font-size:15px;margin:2px 0 8px;}',
        '.ps-big b{font-size:22px;color:#fa322d;}',
        '.ps-note{margin-top:10px;line-height:1.6;font-size:11px;color:#7a7a7a;}',
        '.pp-stop{height:32px;padding:0 12px;border-radius:8px;border:1px solid #3a3a3a;background:#2b2b2b;color:#ebebeb;font-size:12px;cursor:pointer;}',
        '.pp-stop:hover{border-color:#ef4444;color:#ef4444;}',
        '.pet-root.pet-light .pet-panel{background:#fff;border-color:#e6e6e6;color:#1a1a1a;}',
        '.pet-root.pet-light .pet-btn{background:transparent;}',
        '.pet-root.pet-light .ps-sec,.pet-root.pet-light .ps-dim,.pet-root.pet-light .ps-note{color:#6f6f6f;}',
        '.pet-root.pet-light .ps-cell{background:#f4f4f4;}',
        '.pet-root.pet-light .ps-cell span{color:#6f6f6f;}',
        '.pet-root.pet-light .ps-cell b{color:#1a1a1a;}',
        '.pet-root.pet-light .ps-big{color:#1a1a1a;}',
        '.pet-root.pet-light .ps-big b{color:#e02f2a;}',
        '.pet-root.pet-light .ps-btn{background:#fff;border-color:#e2e2e2;color:#333;}',
        '.pet-root.pet-light .ps-btn:hover{border-color:#fa322d;color:#fa322d;}',
        '.pet-root.pet-light .pp-use{color:#9a9a9a;}',
        '.pet-root.pet-light .pp-tip{color:#7a7a7a;}',
        '.pet-root.pet-light .pp-msg.err{background:rgba(239,68,68,.1);color:#c0392b;}',
        '.pet-root.pet-light .pp-stat{color:#4a4a4a;}',
        '.pet-root.pet-light .pp-stat b{color:#1a1a1a;}',
        '.pet-root.pet-light .pp-empty{color:#7a7a7a;}',
        '.pp-quick{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px;flex:0 0 auto;}',
        '.pet-tight .pp-quick,.pet-tight .pp-tip{display:none;}',
        '.pet-root .pet-btn{transition:filter .2s ease,transform .24s cubic-bezier(.22,.61,.36,1);}',
        '.pp-chip{height:26px;padding:0 9px;border-radius:13px;border:1px solid #3a3a3a;background:#262626;color:#d0d0d0;font-size:11.5px;cursor:pointer;}',
        '.pp-chip[disabled]{opacity:.42;cursor:not-allowed;}',
        '.pp-chip:hover{border-color:#fa322d;color:#fa322d;}',
        '.pp-chip[disabled]{opacity:.45;cursor:default;}',
        '.pet-root.pet-light .pp-chip{background:#f6f6f6;border-color:#e2e2e2;color:#444;}',
        '.pet-root.pet-light .pp-chip:hover{border-color:#fa322d;color:#fa322d;}',
        '.pp-card{align-self:stretch;background:#2b2b2b;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.65;white-space:pre-wrap;word-break:break-word;}',
        '.pet-root.pet-light .pp-card{background:#f4f4f4;color:#1a1a1a;}',
        '.pp-card .ct{font-size:11.5px;color:#8a8a8a;margin-bottom:6px;}',
        '.pp-card .ca{display:flex;gap:8px;justify-content:flex-end;margin-top:8px;}',
        '.pp-card .ca button{height:26px;padding:0 10px;border-radius:7px;border:1px solid #3a3a3a;background:#262626;color:#e8e8e8;font-size:12px;cursor:pointer;}',
        '.pp-card .ca button.pri{background:#fa322d;border-color:#fa322d;color:#fff;}',
        '.pet-root.pet-light .pp-card .ca button{background:#fff;border-color:#e2e2e2;color:#333;}',

        '.pp-head{display:flex;align-items:center;gap:6px;padding:10px 12px;flex:0 0 auto;border-bottom:1px solid #2b2b2b;}',
        '.pet-root.pet-light .pp-head{border-color:#eee;}',
        '.pp-tab{padding:6px 12px;border-radius:8px;font-size:13px;color:#b3b3b3;cursor:pointer;border:none;background:transparent;}',
        '.pp-tab.on{background:rgba(250,50,45,.14);color:#fa322d;font-weight:600;}',
        '.pp-close{margin-left:auto;width:28px;height:28px;border-radius:8px;border:none;background:transparent;color:#8a8a8a;cursor:pointer;font-size:16px;line-height:1;}',
        '.pp-close:hover{background:rgba(255,255,255,.08);color:#ebebeb;}',
        '.pp-body{flex:1;display:flex;flex-direction:column;min-height:0;}',
        '.pp-list{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px;}',
        '.pp-msg{max-width:86%;padding:9px 12px;border-radius:12px;font-size:13.5px;line-height:1.65;white-space:pre-wrap;word-break:break-word;}',
        '.pp-msg.me{align-self:flex-end;background:#fa322d;color:#fff;}',
        '.pp-msg.ai{align-self:flex-start;background:#2b2b2b;color:#ebebeb;}',
        '.pet-root.pet-light .pp-msg.ai{background:#f4f4f4;color:#1a1a1a;}',
        '.pp-msg.err{align-self:flex-start;background:rgba(239,68,68,.14);color:#ff8d8d;}',
        '.pp-tip{font-size:12px;color:#8a8a8a;padding:0 12px 8px;}',
        '.pp-foot{border-top:1px solid #2b2b2b;padding:10px 12px;display:flex;gap:8px;align-items:flex-end;flex:0 0 auto;}',
        '.pet-root.pet-light .pp-foot{border-color:#eee;}',
        '.pp-input{flex:1;min-height:38px;max-height:96px;resize:none;border-radius:10px;border:1px solid #2b2b2b;background:#262626;',
        '  color:#ebebeb;padding:9px 10px;font:13.5px/1.5 inherit;outline:none;}',
        '.pet-root.pet-light .pp-input{background:#f7f7f7;border-color:#e6e6e6;color:#1a1a1a;}',
        '.pp-input:focus{border-color:#fa322d;}',
        '.pp-send{height:38px;padding:0 14px;border-radius:10px;border:none;background:#fa322d;color:#fff;font-weight:600;cursor:pointer;font-size:13px;}',
        '.pp-send[disabled]{opacity:.5;cursor:default;}',
        '.pp-stat{padding:14px;font-size:13px;color:#b3b3b3;line-height:1.9;}',
        '.pp-stat b{color:#ebebeb;font-weight:600;}',
        '.pp-empty{padding:24px 14px;font-size:13px;color:#8a8a8a;line-height:1.8;}',
        '.pp-sum{margin-left:8px;border:none;background:transparent;color:#fa322d;font-size:12px;cursor:pointer;padding:0;}',
        '.pp-sum:hover{text-decoration:underline;}',
        '.pp-think{display:inline-flex;gap:5px;align-items:center;padding:12px 14px;}',
        '.pp-think i{width:6px;height:6px;border-radius:50%;background:#8a8a8a;animation:ppDot 1.1s infinite ease-in-out;}',
        '.pp-think i:nth-child(2){animation-delay:.16s;}',
        '.pp-think i:nth-child(3){animation-delay:.32s;}',
        '@keyframes ppDot{0%,80%,100%{opacity:.25;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}',
        '</style>',
        '<div class="pet-root" id="petRoot">',
        '  <div class="pet-panel" id="petPanel">',
        '    <div class="pp-head">',
        '      <button class="pp-tab on" data-tab="chat">聊天</button>',
        '      <button class="pp-tab" data-tab="stat">统计</button>',
        '      <button class="pp-close" id="petClose" title="收起">×</button>',
        '    </div>',
        '    <div class="pp-body" id="petChatWrap">',
        '      <div class="pp-list" id="petList"></div>',
        '      <div class="pp-tip"><span id="petTip">会把当前页面内容一起发给 AI</span><button class="pp-sum" id="petSum" style="display:none;">重新总结</button></div>',
        '      <div class="pp-quick" id="petQuick">',
        '        <button class="pp-chip" data-q="sum">总结本站</button>',
        '        <button class="pp-chip" data-q="polish">润色全文</button>',
        '        <button class="pp-chip" data-q="md">检查 MD</button>',
        '        <button class="pp-chip" data-q="peer" id="petPeer" hidden>唤起 PickScribe</button>',
        '        <button class="pp-chip" data-q="clear">清空对话</button>',
        '      </div>',
        '      <div class="pp-quick" id="petPeerActs" hidden></div>',
        '      <div class="pp-foot">',
        '        <textarea class="pp-input" id="petInput" placeholder="问点什么…（Enter 发送）" rows="1"></textarea>',
        '        <button class="pp-stop" id="petStop" style="display:none;">停止</button>',
        '        <button class="pp-send" id="petSend">发送</button>',
        '      </div>',
        '    </div>',
        '    <div class="pp-body" id="petStatWrap" style="display:none;">',
        '      <div class="pp-stat" id="petStat"></div>',
        '    </div>',
        '  </div>',
        '  <button class="pet-btn" id="petBtn" title="PICKCAT Plus 助手"><img id="petImg" alt=""></button>',
        '</div>'
    ].join('');

    document.body.appendChild(host);
    aiPetHost = host;
    aiPetRoot = root;

    root.getElementById('petBtn').addEventListener('click', function () {
        if (aiDragState && aiDragState.moved) return;
        aiPetOpen ? aiPetClose() : aiPetOpenPanel();
    });
    root.getElementById('petSum').addEventListener('click', function () {
        const id = aiPostId();
        if (!id) return;
        aiRunSummary(id, true);
    });
    root.getElementById('petClose').addEventListener('click', function () {
        aiPetClose();
    });
    Array.prototype.forEach.call(root.querySelectorAll('.pp-tab'), function (btn) {
        btn.addEventListener('click', function () {
            aiPetSwitchTab(btn.getAttribute('data-tab'));
        });
    });
    const quick = root.getElementById('petQuick');
    if (quick) {
        quick.addEventListener('click', function (ev) {
            const b = ev.target && ev.target.closest ? ev.target.closest('.pp-chip') : null;
            if (!b) return;
            aiQuick(b.getAttribute('data-q'));
        });
    }
    const send = root.getElementById('petSend');
    send.addEventListener('click', aiPetSend);
    const stop = root.getElementById('petStop');
    if (stop) stop.addEventListener('click', aiCancel);
    const input = root.getElementById('petInput');
    input.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && !ev.shiftKey) {
            ev.preventDefault();
            aiPetSend();
        }
    });
    input.addEventListener('input', function () {
        input.style.height = 'auto';
        input.style.height = Math.min(96, input.scrollHeight) + 'px';
    });
    aiPetBindDrag(root.getElementById('petBtn'));
    window.addEventListener('resize', aiPetOnResize);
    aiPetApplyPos();
    aiPetApplyImage();
    aiPetApplyLook();
    aiPetPaint();
    // 首次进入编辑页：等用户第一次点进正文再弹一次（比定时器可靠，也不会和页面重渲染打架）
    try {
        if (aiCfg.enabled && aiCfg.editor && !aiEditorTipScheduled) {
            aiEditorTipScheduled = true;
            const onFirstFocus = function (ev) {
                const el = ev && ev.target;
                const inEditor = el && el.nodeType === 1 && AI_EDIT_SELECTORS.some(function (sel) {
                    try { return el.matches(sel) || (el.closest && el.closest(sel)); } catch (e) { return false; }
                });
                if (!inEditor) return;
                document.removeEventListener('focusin', onFirstFocus, true);
                try {
                    chrome.storage.local.get(['pickcat_ai_editor_tip'], function (res) {
                        if (res && res.pickcat_ai_editor_tip) return;
                        try { chrome.storage.local.set({ pickcat_ai_editor_tip: 1 }); } catch (e) {}
                        // 等这次点击的 mousedown/mouseup 走完再开，否则会被页面自己的点击处理立刻收掉
                        setTimeout(function () {
                            try {
                                aiPetOpen = false;
                                aiPetOpenPanel();
                                aiPetBubble('ai', '在这个页面选中一段文字，会弹出「润色 / 纠错」；想整篇处理，用面板下面的「润色全文 / 检查 MD」喵。');
                            } catch (e) {}
                        }, 220);
                    });
                } catch (e) {}
            };
            document.addEventListener('focusin', onFirstFocus, true);
        }
    } catch (e) {}
    return root;
}

function aiPetBindDrag(btn) {
    let downAt = 0, sx = 0, sy = 0, offX = 0, offY = 0, w0 = 0, h0 = 0;

    btn.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0) return;
        const root = aiPetRoot && aiPetRoot.querySelector('.pet-root');
        if (!root) return;
        const r = root.getBoundingClientRect();
        aiDragState = { moved: false, id: ev.pointerId };
        downAt = Date.now();
        sx = ev.clientX;
        sy = ev.clientY;
        offX = ev.clientX - r.left;
        offY = ev.clientY - r.top;
        w0 = r.width;
        h0 = r.height;
        try { btn.setPointerCapture(ev.pointerId); } catch (e) {}
    });

    btn.addEventListener('pointermove', function (ev) {
        if (!aiDragState || aiDragState.id !== ev.pointerId) return;
        const dx = ev.clientX - sx;
        const dy = ev.clientY - sy;
        if (!aiDragState.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
        aiDragState.moved = true;
        const root = aiPetRoot.querySelector('.pet-root');
        if (!root) return;
        root.style.left = Math.max(-40, Math.min(window.innerWidth - 20, ev.clientX - offX)) + 'px';
        root.style.top = Math.max(0, Math.min(window.innerHeight - 24, ev.clientY - offY)) + 'px';
        root.style.right = 'auto';
        root.style.bottom = 'auto';
        btn.style.cursor = 'grabbing';
    });

    btn.addEventListener('pointerup', function (ev) {
        if (!aiDragState || aiDragState.id !== ev.pointerId) return;
        const moved = aiDragState.moved;
        aiDragState = null;
        btn.style.cursor = 'grab';
        if (!moved) return;
        const root = aiPetRoot.querySelector('.pet-root');
        if (!root) return;
        const cx = ev.clientX;
        const cy = ev.clientY;
        const side = cx < window.innerWidth / 2 ? 'left' : 'right';
        const ratio = Math.max(0.04, Math.min(0.84, (cy - h0 / 2) / window.innerHeight));
        aiPetPlace(side, ratio);
        try { chrome.storage.local.set({ [AI_PET_POS_KEY]: { side: side, ratio: ratio } }); } catch (e) {}
        if (aiPetOpen) { try { aiPetOpenPanel(); } catch (e) {} }
    });

    btn.addEventListener('pointercancel', function () {
        aiDragState = null;
        btn.style.cursor = 'grab';
    });
}

function aiPetPlace(side, ratio) {
    if (!aiPetRoot) return;
    const root = aiPetRoot.querySelector('.pet-root');
    if (!root) return;
    const s2 = side === 'left' ? 'left' : 'right';
    const r = Math.max(0.04, Math.min(0.84, typeof ratio === 'number' ? ratio : 0.6));
    root.setAttribute('data-side', s2);
    root.style.top = Math.round(r * window.innerHeight) + 'px';
    root.style.bottom = 'auto';
    root.style.left = s2 === 'left' ? '-26px' : 'auto';
    root.style.right = s2 === 'right' ? '-26px' : 'auto';
    try { aiPetSetFlip(); } catch (e) {}
}

function aiPetApplyPos() {
    if (!aiPetRoot) return;
    // 用户把方向钉死了就别用上次拖出来的位置覆盖它
    if (aiCfg.petSide === 'left' || aiCfg.petSide === 'right') return;
    try {
        chrome.storage.local.get([AI_PET_POS_KEY], function (res) {
            const p = (res && res[AI_PET_POS_KEY]) || null;
            if (p && (p.side === 'left' || p.side === 'right')) aiPetPlace(p.side, p.ratio);
            else aiPetPlace('right', 0.6);
        });
    } catch (e) {
        aiPetPlace('right', 0.6);
    }
}

function aiPetApplyImage() {
    if (!aiPetRoot) return;
    const img = aiPetRoot.getElementById('petImg');
    const src = aiImageSrc();
    if (img && src && img.getAttribute('src') !== src) img.setAttribute('src', src);
}

function aiPetApplyLook() {
    if (!aiPetRoot) return;
    const root = aiPetRoot.querySelector('.pet-root');
    if (!root) return;
    root.style.setProperty('--pet-h', (aiCfg.petSize || 138) + 'px');
    root.style.setProperty('--pet-op', String(aiCfg.petOpacity == null ? 1 : aiCfg.petOpacity));
    const side = aiCfg.petSide;
    if (side === 'left' || side === 'right') {
        const vh = Math.max(1, window.innerHeight);
        const ratio = Math.max(0.04, Math.min(0.84, root.getBoundingClientRect().top / vh));
        aiPetPlace(side, ratio);
    }
    aiPetSetFlip();
}

function aiPetSetFlip() {
    if (!aiPetRoot) return;
    const root = aiPetRoot.querySelector('.pet-root');
    if (!root) return;
    const mirror = aiCfg.petMirror;
    let flip = root.getAttribute('data-side') === 'left' ? -1 : 1;
    if (mirror === 'on') flip = -1;
    else if (mirror === 'off') flip = 1;
    root.setAttribute('data-mirror', mirror || 'auto');
    root.style.setProperty('--pet-flip', String(flip));
}

function aiPetApplyTheme() {
    if (!aiPetRoot) return;
    const root = aiPetRoot.querySelector('.pet-root');
    if (!root) return;
    let dark = true;
    try { dark = isDarkMode(); } catch (e) {}
    root.classList.toggle('pet-light', !dark);
}

function aiPetHop() {
    if (!aiPetRoot) return;
    const root = aiPetRoot.querySelector('.pet-root');
    if (!root) return;
    root.classList.remove('hop');
    void root.offsetWidth;
    root.classList.add('hop');
    setTimeout(function () { root.classList.remove('hop'); }, 700);
}

/** 窗口尺寸变了（含移动端转屏）：面板是 fixed 且高度按角色位置算的，得重新摆一次 */
function aiPetOnResize() {
    if (!aiPetOpen) return;
    clearTimeout(aiPetResizeTimer);
    aiPetResizeTimer = setTimeout(function () {
        if (!aiPetOpen) return;
        try { aiPetOpenPanel(); } catch (e) {}
    }, 160);
}

/* 面板开在角色上方。以前是「固定 486 高、塞不下就扔到角色下面」，在笔记本
   这种矮屏上会落进屏幕中段、再和角色重叠，靠把角色瞬移几百像素来躲开 —— 就是
   用户说的「飞天」。现在改成：先看上下哪边有余量，面板高度跟着余量收（聊天区
   本来就是 flex + 滚动），角色尽量一动不动。 */
function aiPetFitPanel(panelEl, rootEl) {
    // 面板永远开在角色旁边，角色自己不动 —— 以前「塞不下就把角色瞬移过去」，
    // 在矮窗口里就表现为角色突然飞走。现在改成：面板挑上下空间更大的一侧，
    // 高度跟着空间收缩（聊天区本来就是 flex + 滚动）；真挤到重叠时，
    // 由 .pet-panel 的 z-index 盖在角色前面，看着就是角色从面板后面探出头。
    if (!panelEl) return null;
    const vh = Math.max(320, window.innerHeight || 0);
    const maxH = 486, minH = 140, gap = 8, margin = 8;
    const rr = rootEl ? rootEl.getBoundingClientRect() : null;
    const hasPet = !!(rr && rr.height);
    const petTop = hasPet ? rr.top : vh - 160;
    const petBottom = hasPet ? rr.bottom : vh - 22;
    const above = petTop - gap - margin;
    const below = vh - margin - (petBottom + gap);
    const useAbove = above >= below;
    const room = Math.max(above, below);
    const h = Math.max(minH, Math.min(maxH, room, vh - margin * 2));
    let top = useAbove ? petTop - gap - h : petBottom + gap;
    top = Math.max(margin, Math.min(vh - h - margin, top));
    panelEl.style.height = Math.round(h) + 'px';
    panelEl.style.top = Math.round(top) + 'px';
    panelEl.style.bottom = 'auto';
    // 太矮就别摆快捷按钮了，保住输入框和发送按钮
    panelEl.classList.toggle('pet-tight', h < 220);
    return { top: Math.round(top), height: Math.round(h), petTop: petTop, petBottom: petBottom };
}

function aiPetOpenPanel() {
    aiPetBuild();
    aiPetOpen = true;
    aiPetApplyTheme();
    const panelEl = aiPetRoot.getElementById('petPanel');
    const rootEl = aiPetRoot.querySelector('.pet-root');
    const side = (rootEl && rootEl.getAttribute('data-side')) || 'right';
    panelEl.style.bottom = 'auto';
    if (side === 'left') { panelEl.style.left = '16px'; panelEl.style.right = 'auto'; }
    else { panelEl.style.right = '16px'; panelEl.style.left = 'auto'; }
    panelEl.classList.add('open');
    aiPetRefreshQuick();
    aiPetFitPanel(panelEl, rootEl);
    const sumBtn = aiPetRoot.getElementById('petSum');
    if (sumBtn) sumBtn.style.display = aiPostId() ? 'inline' : 'none';
    aiPetPaint();
    setTimeout(function () {
        const input = aiPetRoot && aiPetRoot.getElementById('petInput');
        if (input && !aiChatLog.length) input.focus();
    }, 60);
}

function aiPetClose() {
    aiPetOpen = false;
    if (!aiPetRoot) return;
    const panel = aiPetRoot.getElementById('petPanel');
    if (panel) panel.classList.remove('open');
}

function aiPetToggle(force) {
    const want = typeof force === 'boolean' ? force : !aiPetOpen;
    if (want) aiPetOpenPanel();
    else aiPetClose();
}

function aiPetSwitchTab(name) {
    if (!aiPetRoot) return;
    Array.prototype.forEach.call(aiPetRoot.querySelectorAll('.pp-tab'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-tab') === name);
    });
    const chat = aiPetRoot.getElementById('petChatWrap');
    const stat = aiPetRoot.getElementById('petStatWrap');
    if (chat) chat.style.display = name === 'chat' ? 'flex' : 'none';
    if (stat) stat.style.display = name === 'stat' ? 'flex' : 'none';
    if (name === 'stat') aiPetPaintStat();
}

function aiPetBubble(role, text, meta) {
    aiChatLog.push({
        role: role,
        text: String(text || ''),
        usage: (meta && meta.usage) || null,
        note: (meta && meta.note) || ''
    });
    if (aiChatLog.length > 40) aiChatLog = aiChatLog.slice(-40);
    aiPetPaint();
}

function aiPetPaint() {
    if (!aiPetRoot) return;
    const list = aiPetRoot.getElementById('petList');
    if (!list) return;
    if (!aiChatLog.length) {
        list.innerHTML = aiHasKey()
            ? '<div class="pp-empty">我是 PICKCAT Plus 的助手喵。<br>可以直接问我这页讲了什么、这个功能怎么用。<br>输入框上方那行说明：会把当前页正文一起发过去。</div>'
            : '<div class="pp-empty">还没配置 API Key。<br>打开右侧设置面板 → 「AI 助手」，填一个就能用。<br>支持 DeepSeek / Moonshot / OpenAI 兼容接口。</div>';
        return;
    }
    const thinking = aiThinking
        ? '<div class="pp-msg ai pp-think"><i></i><i></i><i></i></div>'
        : '';
    list.innerHTML = aiChatLog.map(function (m) {
        const cls = m.role === 'me' ? 'me' : (m.role === 'err' ? 'err' : 'ai');
        const use = (m.usage && (m.usage.in || m.usage.out))
            ? '<div class="pp-use">↑' + (m.usage.in || 0) + ' · ↓' + (m.usage.out || 0) + ' tokens</div>'
            : '';
        const note = m.note ? '<div class="pp-use pp-src">' + aiEsc(m.note) + '</div>' : '';
        return '<div class="pp-msg ' + cls + '">' + aiEsc(m.text) + use + note + '</div>';
    }).join('') + thinking;
    list.scrollTop = list.scrollHeight;
}

const AI_DAILY_KEY = 'pickcat_ai_daily';
let aiDayTs = Date.now();
let aiDayTimer = null;

function aiTodayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

function aiDailyRead() {
    try {
        const o = JSON.parse(localStorage.getItem(AI_DAILY_KEY) || '{}');
        return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
}

function aiDailyFlush() {
    const gap = Date.now() - aiDayTs;
    aiDayTs = Date.now();
    if (gap <= 0 || gap > 3600000) return;
    const o = aiDailyRead();
    const k = aiTodayKey();
    o[k] = (o[k] || 0) + gap;
    const keys = Object.keys(o).sort();
    while (keys.length > 14) {
        const drop = keys.shift();
        if (drop !== k) delete o[drop];
    }
    try { localStorage.setItem(AI_DAILY_KEY, JSON.stringify(o)); } catch (e) {}
}

function aiTodayMinutes() {
    aiDailyFlush();
    const o = aiDailyRead();
    const ms = (o[aiTodayKey()] || 0) + (Date.now() - aiDayTs);
    return Math.max(0, Math.round(ms / 60000));
}

let aiStatData = null;
let aiStatError = '';
let aiStatBusy = false;
let aiStatAt = 0;

function aiPageUserId() {
    const m = String(location.pathname || '').match(/\/profile\/([0-9a-f-]{8,})/i);
    if (m) return m[1];
    try {
        const links = document.querySelectorAll('a[href*="/profile/"]');
        for (let i = 0; i < links.length; i++) {
            const mm = String(links[i].getAttribute('href') || '').match(/\/profile\/([0-9a-f-]{8,})/i);
            if (mm) return mm[1];
        }
    } catch (e) {}
    return '';
}

function aiStatNums(obj, out, depth) {
    if (!obj || typeof obj !== 'object' || (depth || 0) > 4) return out;
    Object.keys(obj).forEach(function (k) {
        const v = obj[k];
        if (v && typeof v === 'object') { aiStatNums(v, out, (depth || 0) + 1); return; }
        if (typeof v !== 'number') return;
        if (!/level|exp|quota|remain|left|limit|used|score|point/i.test(k)) return;
        out.push({ key: k, value: v });
    });
    return out;
}

async function aiStatLoad(force) {
    if (aiStatBusy) return;
    if (!force && aiStatData && Date.now() - aiStatAt < 60000) return;
    aiStatBusy = true;
    aiStatError = '';
    const out = {};
    try {
        try {
            const r = await fetch('/api/v1/session', { credentials: 'include', cache: 'no-store' });
            if (r.ok) out.session = await r.json();
            else if (r.status === 401) out.needLogin = true;
        } catch (e) {}

        const uid = (out.session && out.session.user && out.session.user.id) || aiPageUserId();
        if (uid) {
            try {
                const r2 = await fetch('/api/v1/users/' + uid, { credentials: 'include', cache: 'no-store' });
                if (r2.ok) out.user = await r2.json();
            } catch (e) {}
        }

        out.levelsDenied = true;

        if (!out.session && !out.user) {
            aiStatError = out.needLogin
                ? '没有登录态：站点只给已登录用户返回数据，登录后刷新页面再试'
                : '这一页没有读到用户数据（去个人主页或刷新看看）';
        } else {
            aiStatData = out;
            aiStatAt = Date.now();
        }
    } catch (e) {
        aiStatError = (e && e.message) || '读取失败';
    } finally {
        aiStatBusy = false;
    }
}

function aiPetPaintStat() {
    if (!aiPetRoot) return;
    const box = aiPetRoot.getElementById('petStat');
    if (!box) return;
    const mins = Math.max(0, Math.round((Date.now() - aiSessionStart) / 60000));
    const turns = aiChatLog.filter(function (m) { return m.role === 'me'; }).length;
    const rows = [];
    rows.push('<div class="ps-sec">本机统计</div>');
    rows.push('<div>今天：<b>' + aiTodayMinutes() + ' 分钟</b></div>');
    rows.push('<div>本次停留：<b>' + mins + ' 分钟</b> · 对话 <b>' + turns + ' 条</b></div>');
    rows.push('<div>模型：<b>' + aiEsc(aiEffectiveModel()) + '</b></div>');

    rows.push('<div class="ps-sec">站点数据</div>');
    if (aiStatBusy) {
        rows.push('<div class="ps-dim">读取中…</div>');
    } else if (aiStatError) {
        rows.push('<div class="ps-dim">' + aiEsc(aiStatError) + '</div>');
    } else if (!aiStatData) {
        rows.push('<div class="ps-dim">还没有读取</div>');
    } else {
        const sess = aiStatData.session || null;
        const u = aiStatData.user || null;
        const me = (sess && sess.user) || null;
        const lv = (u && u.level && u.level.current) || (me && me.level && me.level.current);
        if (lv !== undefined && lv !== null) {
            rows.push('<div class="ps-big">Lv.<b>' + lv + '</b></div>');
        }
        if (me && typeof me.tokenBalance === 'number') {
            rows.push('<div>代币余额：<b>' + me.tokenBalance + '</b></div>');
        }
        if (u && u.stats) {
            rows.push('<div class="ps-grid">' + [
                ['帖子', u.stats.topics],
                ['回复', u.stats.replies],
                ['关注', u.stats.following],
                ['粉丝', u.stats.followers]
            ].filter(function (p) { return typeof p[1] === 'number'; }).map(function (p) {
                return '<div class="ps-cell"><span>' + p[0] + '</span><b>' + p[1] + '</b></div>';
            }).join('') + '</div>');
        }
        if (aiStatData.needLogin) {
            rows.push('<div class="ps-note">未登录：现在只显示公开资料；代币余额、等级成长这些要登录后才读得到。</div>');
        }
        if (aiStatData.levelsDenied) {
            rows.push('<div class="ps-note">等级成长 / 行为额度：站点把它们放在管理员权限下（community.level.manage），普通账号读不到，这块先只能显示等级本身。</div>');
        }
    }
    rows.push('<div class="ps-act">'
        + '<button class="ps-btn" id="petStatReload">刷新</button>'
        + (aiStatData ? '<button class="ps-btn" id="petStatRaw">复制原始数据</button>' : '')
        + '</div>');
    box.innerHTML = rows.join('');
    const reload = aiPetRoot.getElementById('petStatReload');
    if (reload) reload.onclick = function () { aiStatLoad(true).then(function () { aiPetPaintStat(); }); };
    const raw = aiPetRoot.getElementById('petStatRaw');
    if (raw) raw.onclick = function () {
        try { copyText(JSON.stringify(aiStatData.json, null, 2)); } catch (e) {}
    };
    if (!aiStatData && !aiStatError && !aiStatBusy) {
        aiStatLoad(false).then(function () { aiPetPaintStat(); });
    }
}

/* ---------------- 快捷动作（全文级） ---------------- */

function aiFullTextEl() {
    const list = ['textarea#post-content', 'textarea[name="content"]', '.ProseMirror', '.pcr-editor', '[contenteditable="true"]'];
    for (let i = 0; i < list.length; i++) {
        const el = document.querySelector(list[i]);
        if (el) return el;
    }
    return null;
}

function aiFullText() {
    const el = aiFullTextEl();
    if (!el) return '';
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return String(el.value || '');
    return String(el.innerText || el.textContent || '');
}

function aiReplaceFullText(text) {
    const el = aiFullTextEl();
    if (!el) return false;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
        const proto = Object.getPrototypeOf(el);
        const desc = Object.getOwnPropertyDescriptor(proto, 'value');
        if (desc && desc.set) desc.set.call(el, text);
        else el.value = text;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    }
    el.textContent = text;
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    return true;
}

function aiPetCard(title, text, actions) {
    if (!aiPetRoot) return;
    const list = aiPetRoot.getElementById('petList');
    if (!list) return;
    const card = document.createElement('div');
    card.className = 'pp-card';
    const ct = document.createElement('div');
    ct.className = 'ct';
    ct.textContent = title;
    card.appendChild(ct);
    const body = document.createElement('div');
    body.textContent = text;
    card.appendChild(body);
    if (actions && actions.length) {
        const row = document.createElement('div');
        row.className = 'ca';
        actions.forEach(function (a) {
            const b = document.createElement('button');
            b.textContent = a.label;
            if (a.pri) b.className = 'pri';
            b.addEventListener('click', function () { a.run(); });
            row.appendChild(b);
        });
        card.appendChild(row);
    }
    list.appendChild(card);
    list.scrollTop = list.scrollHeight;
}

// 「润色全文 / 检查 MD」只对发帖 / 编辑页有意义 —— 判断当前页面有没有可写的正文。
// 站点发布页是 /forum/editor；另外兼容站点改路径后仍能按控件认出来。
function aiComposerReady() {
    try {
        if (/^\/forum\/editor(\/|$)/.test(location.pathname)) return true;
    } catch (e) {}
    const list = ['textarea#post-content', 'textarea[name="content"]', '.pcr-root', '.pcr-editor', '.ProseMirror'];
    for (let i = 0; i < list.length; i++) {
        if (document.querySelector(list[i])) return true;
    }
    return false;
}

function aiPetRefreshQuick() {
    if (!aiPetRoot) return;
    const quick = aiPetRoot.getElementById('petQuick');
    if (!quick) return;
    const can = aiComposerReady();
    Array.prototype.forEach.call(quick.querySelectorAll('.pp-chip'), function (b) {
        const q = b.getAttribute('data-q');
        if (q === 'polish' || q === 'md') b.hidden = !can;
    });
}

async function aiQuick(action) {
    if (action === 'clear') {
        aiChatLog.length = 0;
        aiPetPaint();
        return;
    }
    if (action === 'peer') {
        if (!linkApiHas('ai.open')) {
            aiPetBubble('err', '没连上 PickScribe 的开放接口，先把它的新版装上并刷新这页喵。');
            return;
        }
        try {
            await linkApiSend('ai.open', { mode: 'writer' }, 8000);
            aiPetBubble('ai', '已经让 PickScribe 打开写作助手了喵。');
        } catch (e) {
            aiPetBubble('err', linkApiErrText(e));
        }
        return;
    }
    if (!aiHasKey()) {
        aiPetBubble('err', '还没填 API Key，去设置面板的「AI 助手」里填一下喵。');
        return;
    }
    if (action === 'sum') {
        const pid = aiPostId();
        if (pid) { aiRunSummary(pid, true); return; }
        const ctx = aiPageContext(9000);
        aiPetBubble('me', '总结当前页面');
        aiPetBubble('ai', '正在读这一页…');
        aiThinking = true;
        aiPetPaint();
        try {
            const r = await aiRequest([
                { role: 'system', content: aiSystemPrompt() },
                { role: 'user', content: '用一句话加 3~5 条要点总结下面这一页。\n\n' + ctx }
            ], { maxTokens: 900 });
            aiChatLog.pop();
            aiPetBubble('ai', r.text, r.usage);
        } catch (e) {
            aiChatLog.pop();
            aiPetBubble('err', e.message || String(e));
        } finally {
            aiThinking = false;
            aiPetPaint();
        }
        return;
    }

    const full = aiFullText().trim();
    if (!full) {
        aiPetBubble('err', action === 'md' ? '这个页面没找到可检查的正文。' : '这个页面没找到可润色的正文（要在发帖 / 编辑页）。');
        return;
    }
    if (full.length > 12000) {
        aiPetBubble('err', '正文太长了（超过 12000 字），先分段处理喵。');
        return;
    }
    const isMd = action === 'md';
    aiPetBubble('me', isMd ? '检查全文 Markdown' : '润色全文');
    aiPetBubble('ai', '正在处理，稍等…');
    aiThinking = true;
    aiPetPaint();
    try {
        const sys = isMd
            ? '你是 Markdown 校对员。检查下面全文的 Markdown 语法与排版问题：标题层级、列表与缩进、代码块闭合、链接与图片语法、多余空行等。只列出问题清单（每条一行，指出位置与原写法），不要重写全文，不要输出代码块。'
            : '你是中文写作编辑。在不改变原意、不改变 Markdown 结构的前提下润色下面全文：修掉病句与错别字、把啰嗦的表达收紧。只输出润色后的完整全文，不要任何解释、不要加代码块。';
        const r = await aiRequest([
            { role: 'system', content: sys },
            { role: 'user', content: full }
        ], { temperature: isMd ? 0.2 : 0.45, maxTokens: 2400 });
        aiChatLog.pop();
        aiThinking = false;
        aiPetPaint();
        const out = String(r.text || '').trim();
        try { linkApi.lastResult = out; linkApiPaint(); } catch (e) { }
        const acts = [{ label: '复制', run: function () { try { navigator.clipboard.writeText(out); } catch (e) {} } }];
        if (!isMd) {
            acts.push({
                label: '替换全文',
                pri: true,
                run: function () {
                    if (aiReplaceFullText(out)) aiPetBubble('ai', '已替换全文，不满意可以 Ctrl+Z 撤回喵。');
                }
            });
        }
        aiPetCard((isMd ? 'MD 检查结果' : '润色结果') + (r.usage ? '　↑' + r.usage.in + ' · ↓' + r.usage.out + ' tokens' : ''), out, acts);
    } catch (e) {
        aiChatLog.pop();
        aiThinking = false;
        aiPetPaint();
        aiPetBubble('err', e.message || String(e));
    }
}

function aiPetSend() {
    if (!aiPetRoot || aiPetBusy) return;
    const input = aiPetRoot.getElementById('petInput');
    const text = String((input && input.value) || '').trim();
    if (!text) return;
    if (!aiHasKey()) {
        aiPetBubble('err', '还没配置 API Key，先去「设置 → AI 助手」填一下喵');
        return;
    }
    input.value = '';
    input.style.height = 'auto';
    aiPetBubble('me', text);
    aiPetBusy = true;
    const root = aiPetRoot.querySelector('.pet-root');
    if (root) root.classList.add('busy');
    const sendBtn = aiPetRoot.getElementById('petSend');
    if (sendBtn) sendBtn.disabled = true;

    aiThinking = true;
    aiPetPaint();
    const messages = [{
        role: 'system',
        content: aiSystemPrompt()
    }, {
        role: 'user',
        content: '当前页面内容如下：\n\n' + aiPageContext(6000) + '\n\n我的问题：' + text
    }];

    const stopBtn = aiPetRoot.getElementById('petStop');
    if (stopBtn) stopBtn.style.display = 'inline-block';

    aiRequest(messages, { maxTokens: 900 }).then(function (res) {
        const reply = (res && res.text) || '';
        aiPetBubble('ai', reply || '（空回复）', { usage: res && res.usage });
    }).catch(function (err) {
        const msg = (err && err.message) || '请求失败';
        aiPetBubble(aiCancelled ? 'err' : 'err', aiCancelled ? '已停止' : msg);
    }).then(function () {
        aiThinking = false;
        aiCancelled = false;
        aiPetPaint();
        aiPetBusy = false;
        if (root) root.classList.remove('busy');
        if (sendBtn) sendBtn.disabled = false;
        if (stopBtn) stopBtn.style.display = 'none';
    });
}

function aiPetMount() {
    if (!aiCfg.enabled || !aiCfg.petOn) {
        aiPetDestroy();
        return;
    }
    aiPetBuild();
    aiPetApplyPos();
    if (!aiDayTimer) aiDayTimer = setInterval(aiDailyFlush, 30000);
    aiPetApplyImage();
    aiPetApplyTheme();
    aiPetApplyLook();
    try { linkPaintPeer(); } catch (e) { }
}

function aiPetDestroy() {
    try { window.removeEventListener('resize', aiPetOnResize); } catch (e) {}
    if (aiPetHost && aiPetHost.parentNode) aiPetHost.parentNode.removeChild(aiPetHost);
    aiPetHost = null;
    aiPetRoot = null;
    aiPetOpen = false;
}

/* ---------------- 编辑器选区辅助（P4） ---------------- */
const AI_EDIT_HOST_ID = 'pickcat-edit-host';
const AI_EDIT_SELECTORS = ['textarea#post-content', 'textarea[name="content"]', 'textarea[placeholder*="内容"]', 'textarea[placeholder*="正文"]', '.ProseMirror', '.pcr-editor', '.pcr-editor [contenteditable]', '.pcr-root [contenteditable]', '[contenteditable="true"]'];
const AI_EDIT_MODES = {
    polish: {
        label: '润色',
        tip: '让这段中文更通顺，不改原意',
        sys: '你是中文写作助手。只做润色：在不改变原意、不改变篇幅量级、不破坏 Markdown 语法的前提下，让文字更通顺自然。直接输出修改后的正文，不要任何解释、不要加引号、不要写“以下是”。',
        apply: true
    },
    fix: {
        label: '纠错',
        tip: '只改错别字、标点和病句',
        sys: '你是中文校对。只修正错别字、错误标点和明显病句，不改动风格、不增删内容、不重写句子结构，保持 Markdown 语法原样。直接输出修正后的正文，不要任何解释。',
        apply: true
    },
    md: {
        label: '检查 MD',
        tip: '列出 Markdown 语法问题，不改原文',
        sys: '你是 Markdown 语法检查器。检查用户给出的片段有哪些 Markdown 语法问题（标题层级、列表缩进、链接/图片语法、代码块围栏、强调符号配对、表格对齐等）。用简短中文条目列出问题与改法，每条一行，不要重写全文，不要输出修改后的正文。若没有问题就只回一句「没有发现 Markdown 语法问题」。',
        apply: false
    }
};
let aiEditHost = null;
let aiEditState = null;
let aiEditBusy = false;
let aiEditTimer = null;
let aiEditBound = false;

function aiEditTarget() {
    const sel = window.getSelection();
    let node = sel && sel.anchorNode;
    let el = node ? (node.nodeType === 1 ? node : node.parentElement) : null;
    const sel2 = AI_EDIT_SELECTORS.join(',');
    while (el && el !== document.body) {
        try { if (el.matches && el.matches(sel2)) return el; } catch (e) {}
        el = el.parentElement;
    }
    const ae = document.activeElement;
    try { if (ae && ae.matches && ae.matches(sel2)) return ae; } catch (e) {}
    return null;
}

function aiEditAnchorRect(el) {
    const sel = window.getSelection();
    if (sel && sel.rangeCount && String(sel.toString() || '').trim()) {
        const r = sel.getRangeAt(0).getBoundingClientRect();
        if (r && (r.width || r.height)) return { left: r.left, top: r.top, bottom: r.bottom, width: r.width };
    }
    const r2 = el.getBoundingClientRect();
    return { left: r2.left + 8, top: r2.top + 8, bottom: r2.top + 28, width: Math.min(280, r2.width) };
}

/* 富文本编辑器（editor.js）自带一条选区浮条 .pcr-float（加粗/斜体/…），
   以前 P4 自己在选区上方另画一条，两条就叠在一起。下面这几个函数把
   「润色 / 纠错」并进它里面，只有找不到浮条时才退回自绘。 */
function aiEditPcrFloat() {
    const list = document.querySelectorAll('.pcr-float');
    for (let i = 0; i < list.length; i++) {
        const el = list[i];
        if (!el.isConnected) continue;
        if (!el.querySelector('button')) continue;   // 只有按钮的浮条才值得并进去
        const r = el.getBoundingClientRect();
        if (r.width >= 60 && r.height >= 18) return el;
    }
    return null;
}

/** 清掉残留的 AI 按钮（keep 传当前浮条时保留它里面的那份） */
function aiEditUndock(keep) {
    const list = document.querySelectorAll('[data-pc-ai-dock]');
    for (let i = 0; i < list.length; i++) {
        const n = list[i];
        if (keep && keep.contains(n)) continue;
        if (n.parentNode) n.parentNode.removeChild(n);
    }
}

/** 把「润色 / 纠错」塞进编辑器浮条，尺寸/配色跟着浮条走，看起来是同一组按钮 */
function aiEditDock(floatEl) {
    if (!floatEl || floatEl.querySelector('[data-pc-ai-dock]')) return;
    const sep = document.createElement('span');
    sep.className = 'sep';
    const wrap = document.createElement('span');
    wrap.setAttribute('data-pc-ai-dock', '1');
    wrap.style.cssText = 'display:inline-flex;align-items:center;gap:2px;';
    ['polish', 'fix'].forEach(function (mode) {
        const m = AI_EDIT_MODES[mode];
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('data-pc-ai-mode', mode);
        b.textContent = m.label;
        b.title = m.tip + '（AI）';
        b.style.cssText = 'width:auto;padding:0 8px;font-size:12.5px;';
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            aiEditRun(mode);
        });
        wrap.appendChild(b);
    });
    floatEl.appendChild(sep);
    floatEl.appendChild(wrap);
}

/** 目标矩形是否压在别的工具条上（站点原生工具栏 / 编辑器浮条） */
function aiEditHitsToolbar(left, top, w, h) {
    const list = document.querySelectorAll('[role="toolbar"], .pcr-float, .pcr-toolbar');
    for (let i = 0; i < list.length; i++) {
        const el = list[i];
        if (!el.isConnected) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) continue;
        if (left < r.right && left + w > r.left && top < r.bottom && top + h > r.top) return true;
    }
    return false;
}

function aiEditEnsureHost() {
    if (aiEditHost && aiEditHost.isConnected) return aiEditHost;
    aiEditHost = document.createElement('div');
    aiEditHost.id = AI_EDIT_HOST_ID;
    aiEditHost.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483006;';
    const sh = aiEditHost.attachShadow({ mode: 'open' });
    sh.innerHTML = [
        '<style>',
        '.bar,.box{position:fixed;pointer-events:auto;font:13px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;}',
        '.bar{display:flex;gap:2px;padding:3px;background:#1f1f1f;border:1px solid #333;border-radius:9px;box-shadow:0 10px 26px rgba(0,0,0,.45);}',
        '.bar button{border:0;background:transparent;color:#e8e8e8;font:13px/1 inherit;padding:7px 10px;border-radius:6px;cursor:pointer;white-space:nowrap;}',
        '.bar button:hover{background:#333;}',
        '.bar button[data-m="md"]{color:#f0b429;}',
        '.box{width:min(420px,92vw);max-height:52vh;overflow:auto;padding:10px 12px;background:#1f1f1f;border:1px solid #333;border-radius:10px;box-shadow:0 14px 34px rgba(0,0,0,.5);color:#e8e8e8;white-space:pre-wrap;}',
        '.box .rd{font-size:12px;color:#9a9a9a;margin-bottom:6px;}',
        '.box .rt{font-size:13.5px;line-height:1.65;}',
        '.box .rf{display:flex;gap:8px;justify-content:flex-end;margin-top:10px;}',
        '.box .rf button{border:1px solid #3a3a3a;background:#262626;color:#e8e8e8;font:12.5px/1 inherit;padding:7px 12px;border-radius:7px;cursor:pointer;}',
        '.box .rf button.pri{background:#fa322d;border-color:#fa322d;color:#fff;}',
        '.box .rf button:hover{filter:brightness(1.12);}',
        '.box.err .rt{color:#ffb4b0;}',
        '</style>',
        '<div class="bar" id="bar" style="display:none">',
        '<button data-m="polish">润色</button><button data-m="fix">纠错</button>',
        '</div>',
        '<div class="box" id="box" style="display:none"></div>'
    ].join('');
    (document.body || document.documentElement).appendChild(aiEditHost);
    sh.getElementById('bar').addEventListener('mousedown', function (e) { e.preventDefault(); });
    sh.getElementById('bar').addEventListener('click', function (e) {
        const b = e.target && e.target.closest ? e.target.closest('button') : null;
        if (b && b.getAttribute('data-m')) aiEditRun(b.getAttribute('data-m'));
    });
    return aiEditHost;
}

function aiEditHide() {
    aiEditState = null;
    try { aiEditUndock(null); } catch (e) {}
    if (!aiEditHost) return;
    const sh = aiEditHost.shadowRoot;
    if (!sh) return;
    sh.getElementById('bar').style.display = 'none';
    sh.getElementById('box').style.display = 'none';
}

function aiEditShowBar() {
    aiEditEnsureHost();
    const sh = aiEditHost.shadowRoot;
    const bar = sh.getElementById('bar');
    const box = sh.getElementById('box');
    box.style.display = 'none';
    // 编辑器浮条在的话就并入它，自绘那条不再出现（避免两条叠在选区上方）
    const floatEl = aiEditPcrFloat();
    if (floatEl) {
        aiEditDock(floatEl);
        aiEditUndock(floatEl);
        bar.style.display = 'none';
        return;
    }
    aiEditUndock(null);
    bar.style.display = 'flex';
    const r = aiEditState.rect;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    bar.style.left = '0px';
    bar.style.top = '0px';
    const bw = bar.offsetWidth || 200;
    const bh = bar.offsetHeight || 34;
    let left = Math.round(r.left);
    let top = Math.round(r.top - bh - 8);
    if (top < 8) top = Math.round(r.bottom + 8);
    if (left + bw > vw - 8) left = vw - bw - 8;
    if (left < 8) left = 8;
    if (top + bh > vh - 8) top = Math.max(8, vh - bh - 8);
    // 站点自己的工具栏（或别的浮条）已经占了那块地方，就往下让一行
    if (aiEditHitsToolbar(left, top, bw, bh)) {
        const below = Math.round(r.bottom + 8);
        const above = Math.round(r.top - bh - 8);
        top = (below + bh <= vh - 8) ? below : Math.max(8, above);
        if (aiEditHitsToolbar(left, top, bw, bh) && below + bh <= vh - 8) top = below;
    }
    bar.style.left = left + 'px';
    bar.style.top = top + 'px';
}

function aiEditPaintBusy(on) {
    if (!aiEditHost) return;
    const sh = aiEditHost.shadowRoot;
    if (!sh) return;
    const bar = sh.getElementById('bar');
    Array.prototype.forEach.call(bar.querySelectorAll('button'), function (b) {
        b.disabled = !!on;
        b.style.opacity = on ? '0.5' : '1';
    });
    // 并进编辑器浮条的那两个按钮也要跟着禁用，否则能连点两次
    Array.prototype.forEach.call(document.querySelectorAll('[data-pc-ai-dock] button'), function (b) {
        b.disabled = !!on;
        b.style.opacity = on ? '0.5' : '1';
    });
    if (on) {
        const box = sh.getElementById('box');
        const r = aiEditState ? aiEditState.rect : { left: 120, top: 120 };
        box.className = 'box';
        box.innerHTML = '<div class="rd">正在处理…</div><div class="rt"><i></i></div>';
        box.style.left = Math.max(8, Math.round(r.left)) + 'px';
        box.style.top = Math.round(r.bottom + 42) + 'px';
        box.style.display = 'block';
    }
}

function aiEditResult(mode, text, usage) {
    if (!aiEditHost) return;
    const sh = aiEditHost.shadowRoot;
    const box = sh.getElementById('box');
    const bar = sh.getElementById('bar');
    const m = AI_EDIT_MODES[mode];
    const failed = /^出错了/.test(text);
    box.className = failed ? 'box err' : 'box';
    const useTxt = usage ? ('　↑' + (usage.in || 0) + ' · ↓' + (usage.out || 0) + ' tokens') : '';
    box.innerHTML = '';
    const rd = document.createElement('div');
    rd.className = 'rd';
    rd.textContent = failed ? '没成功' : ((mode === 'md' ? 'MD 检查结果' : m.label + '结果') + useTxt);
    const rt = document.createElement('div');
    rt.className = 'rt';
    rt.textContent = text;
    const rf = document.createElement('div');
    rf.className = 'rf';
    box.appendChild(rd);
    box.appendChild(rt);
    box.appendChild(rf);

    function addBtn(label, cls, fn) {
        const b = document.createElement('button');
        b.textContent = label;
        if (cls) b.className = cls;
        b.addEventListener('click', fn);
        rf.appendChild(b);
    }
    addBtn('关闭', '', function () { box.style.display = 'none'; });
    if (!failed) {
        addBtn('复制', '', function () {
            try {
                navigator.clipboard.writeText(text);
                pageToast('已复制修改后的内容', 'ok');
            } catch (e) {
                pageToast('复制失败，手动选一下喵', 'warn');
            }
        });
        if (m.apply) {
            addBtn('替换选中', 'pri', function () { aiEditReplace(text); });
        }
    }

    const r = aiEditState ? aiEditState.rect : { left: 120, bottom: 120 };
    const vh = window.innerHeight;
    box.style.left = Math.max(8, Math.round(r.left)) + 'px';
    let top = Math.round(r.bottom + 42);
    box.style.display = 'block';
    const bh = box.offsetHeight || 160;
    if (top + bh > vh - 8) top = Math.max(8, Math.round(r.top - bh - 8));
    box.style.top = top + 'px';
    bar.style.display = 'none';
}

function aiEditReplace(text) {
    const st = aiEditState;
    if (!st) { pageToast('选区已经变了，重新选一下喵', 'warn'); return; }
    const el = st.el;
    try {
        if (st.isArea) {
            el.focus();
            if (typeof el.setRangeText === 'function' && st.end > st.start) {
                el.setRangeText(text, st.start, st.end, 'end');
            } else {
                el.value = text;
            }
            el.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
            el.focus();
            const range = st.range;
            if (!range) throw new Error('no range');
            range.deleteContents();
            const node = document.createTextNode(text);
            range.insertNode(node);
            const after = document.createRange();
            after.setStartAfter(node);
            after.collapse(true);
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(after);
            el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
        }
        pageToast('已替换成 AI 修改后的内容', 'ok');
        aiEditHide();
    } catch (e) {
        pageToast('替换失败：' + (e && e.message ? e.message : e), 'warn');
    }
}

function aiEditRun(mode) {
    const m = AI_EDIT_MODES[mode];
    const st = aiEditState;
    if (!m || !st || aiEditBusy) return;
    if (!aiHasKey()) { pageToast('还没配置 API Key，先去「设置 → AI 助手」填一下喵', 'warn'); return; }
    aiEditBusy = true;
    aiEditPaintBusy(true);
    aiRequest([
        { role: 'system', content: m.sys },
        { role: 'user', content: st.text }
    ], { temperature: mode === 'md' ? 0.2 : 0.5, maxTokens: 1200 }).then(function (res) {
        aiEditResult(mode, String((res && res.text) || '').trim(), res && res.usage);
    }, function (err) {
        aiEditResult(mode, '出错了：' + (err && err.message ? err.message : err), null);
    }).then(function () {
        aiEditBusy = false;
        aiEditPaintBusy(false);
    });
}

function aiEditCapture() {
    clearTimeout(aiEditTimer);
    aiEditTimer = setTimeout(function () {
        try {
            if (!aiCfg.editor || !aiCfg.enabled || !aiHasKey()) { aiEditHide(); return; }
            const el = aiEditTarget();
            if (!el) { aiEditHide(); return; }
            const isArea = el.tagName === 'TEXTAREA' || el.tagName === 'INPUT';
            let text = '';
            let range = null;
            let start = 0;
            let end = 0;
            if (isArea) {
                start = el.selectionStart || 0;
                end = el.selectionEnd || 0;
                if (end - start < 2) { aiEditHide(); return; }
                text = String(el.value || '').slice(start, end);
            } else {
                const sel = window.getSelection();
                if (!sel || !sel.rangeCount) { aiEditHide(); return; }
                text = String(sel.toString() || '');
                if (text.trim().length < 2) { aiEditHide(); return; }
                range = sel.getRangeAt(0).cloneRange();
            }
            if (text.length > 4000) { aiEditHide(); return; }
            aiEditState = { el: el, isArea: isArea, start: start, end: end, range: range, text: text.trim(), rect: aiEditAnchorRect(el) };
            aiEditShowBar();
        } catch (e) {}
    }, 200);
}

function aiEditBind() {
    if (aiEditBound) return;
    aiEditBound = true;
    document.addEventListener('selectionchange', aiEditCapture, true);
    document.addEventListener('mouseup', aiEditCapture, true);
    document.addEventListener('keyup', function (e) {
        if (e.key === 'Escape') { aiEditHide(); return; }
        aiEditCapture();
    }, true);
    document.addEventListener('mousedown', function (e) {
        if (!aiEditHost || !aiEditState) return;
        const t = e.target;
        if (t && t.closest && t.closest('[data-pc-ai-dock]')) return;
        if (!aiEditHost.contains(t)) aiEditHide();
    }, true);
    window.addEventListener('scroll', function () { if (aiEditState) aiEditShowBar(); }, true);
}

try { aiEditBind(); } catch (e) {}

function aiApplyCfg(next) {
    aiCfg = aiNormalizeCfg(next);
    try { aiEditBind(); } catch (e) {}
    if (!aiCfg.enabled || !aiCfg.editor) { try { aiEditHide(); } catch (e) {} }
    try { chrome.storage.local.set({ [AI_CFG_KEY]: aiCfg }); } catch (e) {}
    aiPetMount();
    try { aiPetApplyLook(); } catch (e) {}
}

/* ---------------- 设置页：AI 助手 ---------------- */

function buildAiTab(root) {
    const pane = root.getElementById('tab-ai');
    if (!pane) return null;
    const E = function (id) { return root.getElementById(id); };

    pane.innerHTML = [
        '<div class="section-title">AI 助手</div>',
        '<div class="row-card">',
        '  <div class="row-info"><div class="row-title">启用 AI 助手</div><div class="row-desc">页面右下角会出现角色，点它就能聊天</div></div>',
        '  <label class="toggle-switch"><input type="checkbox" id="aiEnabled"><span class="toggle-slider"></span></label>',
        '</div>',

        '<div class="row-card">',
        '  <div class="row-info"><div class="row-title">显示角色</div><div class="row-desc">只想用别的功能时可以关掉</div></div>',
        '  <label class="toggle-switch"><input type="checkbox" id="aiPetOn"><span class="toggle-slider"></span></label>',
        '</div>',

        '<div class="section-title">角色形象</div>',
        '<div class="row-card" style="flex-direction:column; align-items:stretch;">',
        '  <div id="aiPets" style="display:grid; grid-template-columns:repeat(4,1fr); gap:10px;"></div>',
        '  <div style="display:flex; gap:8px; margin-top:12px;">',
        '    <input type="file" id="aiPetFile" accept="image/*" style="display:none;">',
        '    <button class="btn-secondary" id="aiPetUpload" style="flex:1;">上传自己的图</button>',
        '    <button class="btn-secondary" id="aiPetReset" style="flex:1;">用回内置</button>',
        '  </div>',
        '  <div class="row-desc" style="margin-top:8px; font-size:12px; color:var(--text-muted);">图片会被压到 512px 宽再存本地，不会上传到任何服务器。</div>',
        '</div>',

        '<div class="section-title">角色外观</div>',
        '<div class="row-card" style="flex-direction:column; align-items:stretch; gap:10px;">',
        '  <div class="row-line"><span class="rl-label">大小</span><input type="range" id="aiPetSize" min="60" max="260" step="2"><span class="rl-val" id="aiPetSizeVal">138px</span></div>',
        '  <div class="row-line"><span class="rl-label">不透明度</span><input type="range" id="aiPetOpacity" min="0.2" max="1" step="0.05"><span class="rl-val" id="aiPetOpacityVal">100%</span></div>',
        '  <div class="row-line"><span class="rl-label">贴在</span><select id="aiPetSide"><option value="auto">跟随拖动</option><option value="right">右边</option><option value="left">左边</option></select></div>',
        '  <div class="row-line"><span class="rl-label">翻转</span><select id="aiPetMirror"><option value="auto">跟随方向</option><option value="on">翻转</option><option value="off">不翻转</option></select></div>',
        '</div>',
        '<div class="section-title">正文来源</div>',
        '<div class="row-card" style="flex-direction:column; align-items:stretch; gap:8px;">',
        '  <div class="seg" id="aiSrcSeg" role="group" aria-label="AI 总结的正文来源">',
        '    <button type="button" class="seg-btn on" data-src="peer" aria-pressed="true">优先 PickScribe</button>',
        '    <button type="button" class="seg-btn" data-src="self" aria-pressed="false">只用本扩展</button>',
        '  </div>',
        '  <div class="row-desc" id="aiSrcNow" style="font-size:12px; color:var(--text-muted);">当前：优先用 PickScribe 的正文，读不到再回落</div>',
        '  <div class="row-desc" style="font-size:12px; color:var(--text-muted);">装了 PickScribe 4.x 时，它会把自己解析好的 Markdown 给我们，比从页面里抠更准；没装、被拒或超时就自动回落到本扩展读页面。</div>',
        '</div>',
        '<div class="section-title">接口</div>',
        '<div class="row-card" style="flex-direction:column; align-items:stretch; gap:10px;">',
        '  <div class="input-group"><input type="password" id="aiKey" placeholder="API Key（sk-...）"></div>',
        '  <div class="input-group"><select id="aiModel"></select></div>',
        '  <div class="input-group"><input type="text" id="aiModelCustom" placeholder="或直接填模型名（例如 qwen-plus、glm-4）"></div>',
        '  <div class="input-group"><input type="text" id="aiBase" placeholder="接口地址，默认 https://api.deepseek.com/chat/completions"></div>',
        '  <div style="display:flex; gap:8px;">',
        '    <button class="btn-primary" id="aiSave" style="flex:1;">保存</button>',
        '    <button class="btn-secondary" id="aiClear" style="flex:1;">清空 Key</button>',
        '  </div>',
        '  <div class="row-desc" style="font-size:12px; color:var(--text-muted);">Key 只存本机 chrome.storage，请求经扩展后台发出，不经过任何中转。DeepSeek / Moonshot / 通义 / 智谱这类 OpenAI 兼容接口都能用。</div>',
        '</div>',

        '<div class="section-title">提示词</div>',
        '<div class="row-card" style="flex-direction:column; align-items:stretch; gap:8px;">',
        '  <div class="row-desc" style="font-size:12px; color:var(--text-muted);">系统提示词 —— 决定它用什么语气、什么身份回答</div>',
        '  <textarea id="aiSysPrompt" rows="3" style="width:100%; box-sizing:border-box; border-radius:8px; border:1px solid var(--border-ctl); background:var(--bg-sunken); color:var(--text-main); padding:9px 10px; font:13px/1.6 inherit; resize:vertical;"></textarea>',
        '  <div class="row-desc" style="font-size:12px; color:var(--text-muted);">总结提示词 —— 用 {content} 代表正文，不写就用默认那套</div>',
        '  <textarea id="aiSumPrompt" rows="3" style="width:100%; box-sizing:border-box; border-radius:8px; border:1px solid var(--border-ctl); background:var(--bg-sunken); color:var(--text-main); padding:9px 10px; font:13px/1.6 inherit; resize:vertical;"></textarea>',
        '  <div style="display:flex; gap:8px;">',
        '    <button class="btn-secondary" id="aiPromptReset" style="flex:1;">恢复默认提示词</button>',
        '    <button class="btn-secondary" id="aiSumCacheClear" style="flex:1;">清空总结缓存</button>',
        '  </div>',
        '</div>',

        '<div class="section-title">附加功能</div>',
        '<div class="row-card">',
        '  <div class="row-info"><div class="row-title">进帖自动总结</div><div class="row-desc">打开帖子时角色自动跳出来总结（P2）</div></div>',
        '  <label class="toggle-switch"><input type="checkbox" id="aiAutosum"><span class="toggle-slider"></span></label>',
        '</div>',
        '<div class="row-card">',
        '  <div class="row-info"><div class="row-title">保存总结内容</div><div class="row-desc">开着时同一篇只总结一次（P2）</div></div>',
        '  <label class="toggle-switch"><input type="checkbox" id="aiSumcache"><span class="toggle-slider"></span></label>',
        '</div>',
        '<div class="row-card">',
        '  <div class="row-info"><div class="row-title">编辑器辅助</div><div class="row-desc">修错字 / 检查 Markdown / 润色选中段落（P4）</div></div>',
        '  <label class="toggle-switch"><input type="checkbox" id="aiEditor"><span class="toggle-slider"></span></label>',
        '</div>'
    ].join('');

    const petBox = E('aiPets');
    petBox.innerHTML = AI_PET_CHOICES.map(function (p, i) {
        return '<button class="ai-pet" data-pick="' + p + '" style="padding:0;border-radius:10px;overflow:hidden;cursor:pointer;' +
            'border:2px solid var(--border);background:var(--bg-sunken);height:72px;">' +
            '<img src="' + safeGetURL(p) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block;"></button>';
    }).join('');

    const modelSel = E('aiModel');
    modelSel.innerHTML = AI_MODELS.map(function (m) {
        return '<option value="' + m + '">' + m + '</option>';
    }).join('');

    function paintPetPick() {
        Array.prototype.forEach.call(petBox.querySelectorAll('.ai-pet'), function (b) {
            const on = !aiCfg.petImg && b.getAttribute('data-pick') === aiCfg.petPick;
            b.style.borderColor = on ? 'var(--primary)' : 'var(--border)';
        });
    }

    // 滑动条左侧「已选」段长度：把当前值换算成 0–100%，写进 --fill 给 CSS 画轨道
    function paintRange(el) {
        if (!el) return;
        const min = Number(el.min) || 0;
        const max = Number(el.max) || 100;
        const v = Number(el.value);
        const pct = max === min ? 0 : ((v - min) / (max - min)) * 100;
        el.style.setProperty('--fill', Math.max(0, Math.min(100, pct)) + '%');
    }

    function syncPetRangeLabels() {
        const sizeEl = E('aiPetSize');
        const opaEl = E('aiPetOpacity');
        paintRange(sizeEl);
        paintRange(opaEl);
        E('aiPetSizeVal').textContent = (Number(sizeEl.value) || 138) + 'px';
        E('aiPetOpacityVal').textContent = Math.round((Number(opaEl.value) || 1) * 100) + '%';
    }

    // 下拉被换成自绘按钮后，直接改 select.value 不会刷新按钮上的文字，这里补一次同步
    function syncDDText(sel) {
        if (!sel) return;
        const wrap = sel.closest ? sel.closest('.dd') : null;
        const btn = wrap && wrap.querySelector('.dd-btn');
        const opt = sel.options[sel.selectedIndex];
        if (btn && opt) btn.textContent = opt.textContent;
    }

    function fill() {
        E('aiEnabled').checked = aiCfg.enabled === true;
        E('aiPetOn').checked = aiCfg.petOn !== false;
        E('aiKey').value = aiCfg.key || '';
        E('aiModel').value = aiCfg.model;
        E('aiBase').value = aiCfg.base;
        E('aiModelCustom').value = aiCfg.modelCustom || '';
        E('aiSysPrompt').value = aiCfg.systemPrompt || '';
        E('aiSumPrompt').value = aiCfg.sumPrompt || '';
        E('aiAutosum').checked = aiCfg.autosum === true;
        E('aiSumcache').checked = aiCfg.sumcache !== false;
        E('aiEditor').checked = aiCfg.editor === true;
        E('aiPetSize').value = String(aiCfg.petSize || 138);
        E('aiPetOpacity').value = String(aiCfg.petOpacity == null ? 1 : aiCfg.petOpacity);
        E('aiPetSide').value = aiCfg.petSide || 'auto';
        E('aiPetMirror').value = aiCfg.petMirror || 'auto';
        syncPetRangeLabels();
        syncDDText(E('aiPetSide'));
        syncDDText(E('aiPetMirror'));
        paintPetPick();
    }

    E('aiEnabled').addEventListener('change', function (e) {
        aiCfg.enabled = e.target.checked === true;
        aiApplyCfg(aiCfg);
        pageToast(aiCfg.enabled ? 'AI 助手已开启，右下角点我喵' : 'AI 助手已关闭', { ms: 2400, tone: aiCfg.enabled ? 'ok' : 'info' });
    });

    ['aiPetSize', 'aiPetOpacity', 'aiPetSide', 'aiPetMirror'].forEach(function (id) {
        E(id).addEventListener('change', function () {
            aiCfg.petSize = Number(E('aiPetSize').value) || 138;
            aiCfg.petOpacity = Number(E('aiPetOpacity').value);
            aiCfg.petSide = E('aiPetSide').value;
            aiCfg.petMirror = E('aiPetMirror').value;
            aiApplyCfg(aiCfg);
            fill();
        });
    });

    // 滑动条：拖动时实时预览（不落盘），松手触发上面的 change 才持久化
    ['aiPetSize', 'aiPetOpacity'].forEach(function (id) {
        E(id).addEventListener('input', function () {
            aiCfg.petSize = Number(E('aiPetSize').value) || 138;
            aiCfg.petOpacity = Number(E('aiPetOpacity').value);
            syncPetRangeLabels();
            try { aiPetApplyLook(); } catch (e) {}
        });
    });

    E('aiPetOn').addEventListener('change', function (e) {
        aiCfg.petOn = e.target.checked === true;
        aiApplyCfg(aiCfg);
    });

    petBox.addEventListener('click', function (ev) {
        const btn = ev.target.closest ? ev.target.closest('.ai-pet') : null;
        if (!btn) return;
        aiCfg.petPick = btn.getAttribute('data-pick');
        aiCfg.petImg = '';
        aiApplyCfg(aiCfg);
        fill();
    });

    E('aiPetUpload').addEventListener('click', function () {
        E('aiPetFile').click();
    });

    E('aiPetFile').addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
            const img = new Image();
            img.onload = function () {
                const MAX = 512;
                const scale = Math.min(1, MAX / img.width);
                const w = Math.max(1, Math.round(img.width * scale));
                const h = Math.max(1, Math.round(img.height * scale));
                const cv = document.createElement('canvas');
                cv.width = w;
                cv.height = h;
                cv.getContext('2d').drawImage(img, 0, 0, w, h);
                aiCfg.petImg = cv.toDataURL('image/png');
                aiApplyCfg(aiCfg);
                fill();
                pageToast('角色换好了喵', { ms: 2200, tone: 'ok' });
            };
            img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    });

    E('aiPetReset').addEventListener('click', function () {
        aiCfg.petImg = '';
        aiApplyCfg(aiCfg);
        fill();
    });

    E('aiSave').addEventListener('click', function () {
        aiCfg.key = String(E('aiKey').value || '').trim();
        aiCfg.model = E('aiModel').value || AI_DEFAULT.model;
        aiCfg.base = String(E('aiBase').value || '').trim() || AI_DEFAULT.base;
        aiCfg.modelCustom = String(E('aiModelCustom').value || '').trim().slice(0, 60);
        aiCfg.systemPrompt = String(E('aiSysPrompt').value || '').slice(0, 4000);
        aiCfg.sumPrompt = String(E('aiSumPrompt').value || '').slice(0, 2000);
        aiApplyCfg(aiCfg);
        pageToast(aiCfg.key ? '保存好了喵' : '保存了，不过 Key 还是空的', { ms: 2600, tone: aiCfg.key ? 'ok' : 'warn' });
    });

    E('aiPromptReset').addEventListener('click', function () {
        aiCfg.systemPrompt = '';
        aiCfg.sumPrompt = '';
        aiCfg.sumSystem = '';
        aiCfg.modelCustom = '';
        aiApplyCfg(aiCfg);
        fill();
        pageToast('提示词已恢复默认', { ms: 2200, tone: 'info' });
    });

    E('aiSumCacheClear').addEventListener('click', function () {
        aiSumCacheClear();
        pageToast('总结缓存已清空，下次进帖会重新总结', { ms: 2600, tone: 'ok' });
    });

    E('aiClear').addEventListener('click', function () {
        aiCfg.key = '';
        E('aiKey').value = '';
        aiApplyCfg(aiCfg);
        pageToast('Key 已清空', { ms: 2200, tone: 'info' });
    });

    ['aiAutosum', 'aiSumcache', 'aiEditor'].forEach(function (id) {
        E(id).addEventListener('change', function (e) {
            const k = id === 'aiAutosum' ? 'autosum' : (id === 'aiSumcache' ? 'sumcache' : 'editor');
            aiCfg[k] = e.target.checked === true;
            aiApplyCfg(aiCfg);
        });
    });

    fill();
    return { fill: fill };
}

/* ---------------- 载入 ---------------- */

/* ---------------- P2：进帖自动总结 + 思考状态 ---------------- */

const AI_SUM_CACHE_KEY = 'pickcat_ai_sumcache';
const AI_SUM_CACHE_MAX = 200;
const AI_SUM_SYSTEM = [
    '你是阅读助手，帮用户快速抓住一篇帖子的重点。',
    '输出格式固定：',
    '第一行：一句话说清这篇在讲什么（不超过 40 字）。',
    '第二行起：3 到 5 条要点，每条以「· 」开头，每条不超过 40 字。',
    '不要用 markdown 标题、不要加粗、不要复述原文。如果内容太少，就只给一句话。'
].join('\n');
const AI_SUM_DEFAULT_PROMPT = '请总结下面这篇帖子。\n\n{content}';
const AI_SYS_DEFAULT = [
    '你是 PICKCAT（点猫社区）的助手，说话简短、口语、偶尔带「喵」，不要用 markdown 标题和大段列表。',
    '下面会给当前页面的内容，回答时优先依据它；页面里没有的信息就直说不知道，不要编。'
].join('\n');

let aiThinking = false;
let aiLastAutoPost = '';
let aiRouteTimer = null;
let aiQuickHref = '';

function aiEffectiveModel() {
    const custom = String(aiCfg.modelCustom || '').trim();
    return custom || aiCfg.model || AI_DEFAULT.model;
}

function aiSystemPrompt() {
    return String(aiCfg.systemPrompt || '').trim() || AI_SYS_DEFAULT;
}

function aiSumPrompt(content) {
    const tpl = String(aiCfg.sumPrompt || '').trim() || AI_SUM_DEFAULT_PROMPT;
    return tpl.indexOf('{content}') >= 0 ? tpl.split('{content}').join(content) : (tpl + '\n\n' + content);
}

function aiPostId() {
    const m = String(location.pathname || '').match(/\/forum\/post\/([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : '';
}

function aiSumCacheAll() {
    try {
        const raw = localStorage.getItem(AI_SUM_CACHE_KEY);
        const obj = raw ? JSON.parse(raw) : {};
        return (obj && typeof obj === 'object') ? obj : {};
    } catch (e) {
        return {};
    }
}

function aiSumCacheGet(id) {
    if (!aiCfg.sumcache) return '';
    const all = aiSumCacheAll();
    const hit = all[id];
    return hit && typeof hit.text === 'string' ? hit.text : '';
}

function aiSumCacheSet(id, text) {
    if (!aiCfg.sumcache) return;
    try {
        const all = aiSumCacheAll();
        all[id] = { text: text, at: Date.now() };
        const keys = Object.keys(all);
        if (keys.length > AI_SUM_CACHE_MAX) {
            keys.sort(function (a, b) { return (all[a].at || 0) - (all[b].at || 0); });
            keys.slice(0, keys.length - AI_SUM_CACHE_MAX).forEach(function (k) { delete all[k]; });
        }
        localStorage.setItem(AI_SUM_CACHE_KEY, JSON.stringify(all));
    } catch (e) {}
}

function aiSumCacheClear() {
    try { localStorage.removeItem(AI_SUM_CACHE_KEY); } catch (e) {}
}

function aiWaitFor(fn, timeout) {
    return new Promise(function (resolve) {
        const t0 = Date.now();
        (function loop() {
            let ok = false;
            try { ok = !!fn(); } catch (e) {}
            if (ok) { resolve(true); return; }
            if (Date.now() - t0 > (timeout || 6000)) { resolve(false); return; }
            setTimeout(loop, 200);
        })();
    });
}

function aiPostContent() {
    const root = document.querySelector('article') || document.querySelector('[class*="prose"]');
    if (!root) return '';
    const clone = root.cloneNode(true);
    clone.querySelectorAll('script,style,noscript,#pickcat-pet-host,.pickcat-ws-card,#pickcat-settings-host').forEach(function (n) { n.remove(); });
    return String(clone.innerText || clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 9000);
}

/* 正文双来源：装了 PickScribe 就优先用它解析好的 Markdown，失败静默回落 DOM */
function aiPeerReady() {
    return aiCfg.preferPeer !== false && linkApiHas('post.context');
}

async function aiContentFromPeer() {
    const data = await linkApiSend('post.context', { fields: ['id', 'title', 'body'] }, 70000);
    const body = String((data && data.body) || '').trim();
    if (!body) throw { code: 'EMPTY_POST', message: '对方没给正文' };
    return { text: body.slice(0, 9000), title: String((data && data.title) || '') };
}

async function aiResolveContent() {
    if (aiPeerReady()) {
        try {
            const got = await aiContentFromPeer();
            if (got.text && got.text.length > 120) return { text: got.text, source: 'pickscribe' };
        } catch (e) {
            /* 拒绝 / 超时 / 权限关掉都静默回落，不打扰用户 */
        }
    }
    await aiWaitFor(function () {
        const t = aiPostContent();
        return t && t.length > 120;
    }, 8000);
    return { text: aiPostContent(), source: 'page' };
}

async function aiRunSummary(postId, force) {
    if (!aiHasKey()) {
        aiPetBubble('err', '还没配置 API Key，先到「设置 → AI 助手」填一下喵');
        return;
    }
    const id = postId || aiPostId();
    if (!id) return;

    aiPetHop();
    aiPetOpenPanel();
    aiPetSwitchTab('chat');

    if (!force) {
        const cached = aiSumCacheGet(id);
        if (cached) {
            aiPetBubble('ai', cached);
            return;
        }
    }

    aiThinking = true;
    aiPetPaint();
    try {
        const got = await aiResolveContent();
        const content = got.text;
        if (!content) {
            aiThinking = false;
            aiPetPaint();
            aiPetBubble('err', '这一页没读到正文，可能是还没加载完');
            return;
        }
        const res = await aiRequest([
            { role: 'system', content: String(aiCfg.sumSystem || '').trim() || AI_SUM_SYSTEM },
            { role: 'user', content: aiSumPrompt(content) }
        ], { maxTokens: 700, temperature: 0.25 });
        const reply = (res && res.text) || '';
        try { linkApi.lastResult = reply; linkApiPaint(); } catch (e) { }
        aiSumCacheSet(id, reply);
        aiPetBubble('ai', reply, {
            usage: res && res.usage,
            note: got.source === 'pickscribe' ? '正文来自 PickScribe 接口' : '正文由本扩展读取'
        });
    } catch (e) {
        aiPetBubble('err', (e && e.message) || '总结失败');
    } finally {
        aiThinking = false;
        aiPetPaint();
    }
}

function aiRouteWatchStart() {
    if (aiRouteTimer) return;
    aiRouteTimer = setInterval(function () {
        // 站内是 SPA，换页不重载 —— 地址一变就重算「润色全文 / 检查 MD」该不该露出
        try {
            if (location.href !== aiQuickHref) {
                aiQuickHref = location.href;
                aiPetRefreshQuick();
            }
        } catch (e) {}
        const id = aiPostId();
        if (!id) {
            aiLastAutoPost = '';
            return;
        }
        if (id === aiLastAutoPost) return;
        aiLastAutoPost = id;
        if (!aiCfg.enabled || !aiCfg.autosum || !aiCfg.key) return;
        setTimeout(function () { aiRunSummary(id, false); }, 600);
    }, 1200);
}

function aiRouteWatchStop() {
    if (aiRouteTimer) clearInterval(aiRouteTimer);
    aiRouteTimer = null;
    aiLastAutoPost = '';
}

function aiLoadConfig(cb) {
    try {
        chrome.storage.local.get([AI_CFG_KEY], function (res) {
            const raw = (res && res[AI_CFG_KEY]) || null;
            aiCfg = aiNormalizeCfg(raw);
            if (!raw) {
                // 从旧的 AI 总结插件迁移一次
                try {
                    chrome.storage.local.get([WS_DATA_PREFIX + 'ai-summary'], function (r2) {
                        const legacy = r2 && r2[WS_DATA_PREFIX + 'ai-summary'];
                        const st = legacy && legacy.settings;
                        if (st && (st.apiKey || st.baseUrl)) {
                            aiCfg.key = String(st.apiKey || '');
                            aiCfg.model = AI_MODELS.indexOf(st.model) >= 0 ? st.model : aiCfg.model;
                            aiCfg.base = String(st.baseUrl || aiCfg.base) || aiCfg.base;
                            try { chrome.storage.local.set({ [AI_CFG_KEY]: aiCfg }); } catch (e) {}
                        }
                        try {
                            chrome.storage.local.get(['pickcat_ws_state'], function (r3) {
                                const st = (r3 && r3.pickcat_ws_state) || null;
                                if (st && st.installed && st.installed['ai-summary']) {
                                    delete st.installed['ai-summary'];
                                    chrome.storage.local.set({ pickcat_ws_state: st });
                                    console.info('[PICKCAT Plus] 已把旧的「AI 总结」插件换成内置助手喵');
                                }
                                if (typeof cb === 'function') cb();
                            });
                            return;
                        } catch (e) {}
                        if (typeof cb === 'function') cb();
                    });
                    return;
                } catch (e) {}
            }
            if (typeof cb === 'function') cb();
        });
    } catch (e) {
        if (typeof cb === 'function') cb();
    }
}

/* ==========================================================================
   模块 7：版本升级提示（只弹一次）
   说明：content script 拿不到 chrome.runtime.onInstalled，
        所以自己存一个「上次运行的版本号」来判断是升级还是首次安装。
   ========================================================================== */
(function initVersionNotice() {
    const VER_KEY = 'pickcat_app_version';
    // 旧版本（没有版本号标记）留下的痕迹，用来区分「升级」和「全新安装」
    const LEGACY_KEYS = ['pickcatBgUrl', 'pickcatMaskEnabled', 'pickcatCursor', 'pickcatCustomCursor'];

    function cmpVer(a, b) {
        const pa = String(a || '0').split('.');
        const pb = String(b || '0').split('.');
        const len = Math.max(pa.length, pb.length);
        for (let i = 0; i < len; i++) {
            const x = parseInt(pa[i], 10) || 0;
            const y = parseInt(pb[i], 10) || 0;
            if (x !== y) return x > y ? 1 : -1;
        }
        return 0;
    }

    function currentVersion() {
        try {
            if (chrome.runtime && chrome.runtime.getManifest) {
                return chrome.runtime.getManifest().version;
            }
        } catch (e) { /* 扩展被重载后旧上下文会抛错，忽略 */ }
        return '';
    }

    function show(text) {
        try {
            if (typeof Workshop !== 'undefined' && Workshop && Workshop.toast) {
                Workshop.toast(text, 9000);
            }
        } catch (e) { /* 面板还没建好就静默跳过 */ }
    }

    setTimeout(function () {
        const ver = currentVersion();
        if (!ver) return;
        try {
            chrome.storage.local.get([VER_KEY].concat(LEGACY_KEYS), function (res) {
                if (chrome.runtime.lastError) return;
                res = res || {};
                const prev = res[VER_KEY];
                const hasLegacy = LEGACY_KEYS.some(function (k) {
                    return res[k] !== undefined && res[k] !== '' && res[k] !== null;
                });

                if (prev && cmpVer(prev, ver) >= 0) return;   // 同版本或更旧，不打扰

                if (prev || hasLegacy) {
                    // 老用户升级：只说版本变化和新增了什么，不要吓唬人
                    // （以前这里写「加喵后缀需要重填」，但旧版 Pickcat-Plus 的键和新版同名同义，
                    //   背景/遮罩/指针全部自动继承；真正要重填的只有「独立的加喵插件」用户，
                    //   而那种用户是全新安装、storage 是空的，根本走不到这个分支，所以文案放在 README 里就好）
                    show('⚡ PICKCAT Plus 已更新到 v' + ver);
                } else {
                    // 全新安装：欢迎一下
                    show('🐾 欢迎使用 PICKCAT Plus v' + ver + '，点右边的小球开始折腾喵～');
                }

                try {
                    chrome.storage.local.set({ [VER_KEY]: ver });
                } catch (e) { /* 忽略 */ }
            });
        } catch (e) { /* 上下文失效，忽略 */ }
    }, 3000);
})();

