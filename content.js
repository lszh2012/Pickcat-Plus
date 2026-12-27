// 控制台策略：默认只说一句话（版本号），排查问题请在设置面板里打开「开发者模式」。
let PICKCAT_DEV = false;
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
    if (/\p{Extended_Pictographic}/u.test(v) && v.length <= 32) {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><text x="20" y="32" text-anchor="middle" font-size="32">' +
            escapeHtmlText(v) + '</text></svg>';
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    if (/^!?\[|^[\w-]{6,}$/.test(v)) return normalizeImgInput(v);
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
// AI 配置与当前标签页会话。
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
let aiChatLog = [];
let aiDragState = null;
let aiUsageDays = 7;
let aiUsageTimer;
let aiTabName = 'chat';
let aiPetRatio = 0.6;
let aiContextVersion = 0;
let aiCurrentUrl = location.href;
let aiRequestSequence = 0;
const aiJobs = new Map();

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
    const normal = cursorStyle === 'custom' ? customBase64 : safeGetURL(`cursors/${cursorStyle}.png`);
    cursorStyleTag.textContent = `
        html, body, div, span, p, h1, h2, h3, h4, h5, h6, li, ul, ol, table, tr, td, th, main, header, footer, section, article, textarea, input, a, button, [role="button"], select, option, summary, img, canvas, svg, video { cursor: url(${JSON.stringify(normal)}), auto !important; }
        a, a *, button, button *, [role="button"], .cursor-pointer, select, option, summary, [onclick], .btn { cursor: url(${JSON.stringify(normal)}), pointer !important; }
        input, textarea, [contenteditable="true"], p, span, .prose, .markdown-body { cursor: url(${JSON.stringify(normal)}), text !important; }
    `;
}

// ==========================================
// 自适应剥离站点「大背景层」
// 站点每次改版都会换容器类名（2026-10 的新版把背景画在
// div.flex.min-h-[var(--page-scroll-height,100dvh)]...bg-muted 上，
// 老的 body / #root / .min-h-dvh 全都不匹配了），所以不再靠写死选择器，
// 结合实际底色和背景图判定，宽高均达到视口的 80%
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
        (document.head || document.documentElement)?.appendChild(st);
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
    // 先撤去上一轮的样式再量一次，否则读到的永远是扩展自己设的透明背景。
    for (const old of document.querySelectorAll('[' + BG_STRIP_ATTR + ']')) old.removeAttribute(BG_STRIP_ATTR);
    const targets = [];
    for (let node = contentRoot()?.parentElement; node && node !== document.documentElement; node = node.parentElement) {
        const rect = node.getBoundingClientRect();
        if (rect.width < innerWidth * .8 || rect.height < innerHeight * .8) continue;
        const s = getComputedStyle(node);
        const blur = s.backdropFilter || s.webkitBackdropFilter;
        if (s.position === 'fixed' || (blur && blur !== 'none')) continue;
        const alpha = s.backgroundColor.match(/rgba\([^)]*,\s*([\d.]+)\)$/);
        const opacity = alpha ? Number(alpha[1]) : s.backgroundColor === 'transparent' ? 0 : 1;
        if (opacity >= .9 || (opacity === 0 && s.backgroundImage !== 'none')) targets.push(node);
    }
    targets.forEach(node => node.setAttribute(BG_STRIP_ATTR, '1'));
    return targets.length;
}

function scheduleBgStrip(delay) {
    if (bgStripTimer) clearTimeout(bgStripTimer);
    bgStripTimer = setTimeout(() => {
        bgStripTimer = 0;
        try { stripBigBackgrounds(); } catch (e) { /* 布局未就绪时忽略 */ }
    }, typeof delay === 'number' ? delay : 600);
}

function stopBgStrip() {
    window.removeEventListener('resize', scheduleBgResize);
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

function scheduleBgResize() { scheduleBgStrip(150); }

function startBgStrip() {
    window.addEventListener('resize', scheduleBgResize);
    ensureBgStripStyle();
    bgStripActive = true;
    // 站点是 SPA，首屏/hydrate/换页都可能晚一步才画出背景层，多打几枪
    [0, 400, 1200, 2600].forEach((d) => {
        setTimeout(() => { if (bgStripActive) { try { stripBigBackgrounds(); } catch (e) { /* ignore */ } } }, d);
    });
    if (!bgStripObserver && document.body) {
        bgStripObserver = new MutationObserver(records => {
            if (!bgStripActive || records.every(r => isPlusUI(r.target))) return;
            scheduleBgStrip(200);
        });
        bgStripObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    }
}

const originalBackgrounds = new WeakMap();
function applyBackground(bgUrl, bgBase64, maskEnabled) {
    const root = document.documentElement;
    if (!root || !document.head) return;
    const value = String(bgBase64 || bgUrl || '').trim();
    const cssImage = /^(?:(?:repeating-)?(?:linear|radial|conic)-gradient|url)\(/i.test(value);
    const image = cssImage ? value : CSS.supports('color', value)
        ? 'linear-gradient(' + value + ', ' + value + ')'
        : 'url(' + JSON.stringify(value) + ')';
    const hasBg = !!value && CSS.supports('background-image', image);
    const props = ['background-image', 'background-size', 'background-position', 'background-attachment', 'background-repeat'];
    if (hasBg) {
        if (!originalBackgrounds.has(root)) {
            originalBackgrounds.set(root, props.map(k => [k, root.style.getPropertyValue(k), root.style.getPropertyPriority(k)]));
        }
        const shade = isDarkMode() ? 'rgba(15,15,15,.85)' : 'rgba(255,255,255,.85)';
        const values = [maskEnabled ? 'linear-gradient(' + shade + ',' + shade + '),' + image : image, 'cover', 'center', 'fixed', 'no-repeat'];
        props.forEach((name, i) => root.style.setProperty(name, values[i], 'important'));
    } else if (originalBackgrounds.has(root)) {
        for (const [k, v, priority] of originalBackgrounds.get(root)) root.style.setProperty(k, v, priority);
        originalBackgrounds.delete(root);
    }
    let style = document.getElementById('pickcat-custom-theme-style');
    if (!style) {
        style = document.createElement('style');
        style.id = 'pickcat-custom-theme-style';
        document.head.appendChild(style);
    }
    style.textContent = `
        .pickcat-editor-stack { display: flex; flex-direction: column; }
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
const SITE_ORIGIN = 'https://shequ.pickcat.com';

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

function logoPair() {
    const single = config.logo || config.logoLight || config.logoDark || '';
    if (!config.logoSplit) return { light: single, dark: single };
    const L = config.logoLight || config.logoDark || config.logo || '';
    const D = config.logoDark || config.logoLight || config.logo || '';
    return { light: L, dark: D };
}

// ==========================================
// 模块 2.7：整站自定义（本站配色 / 页眉页脚侧栏主内容 / 自定义 CSS）
// 站点的背景和文字变量在不同层级复用。只对对应的区域生成 CSS，不改 Nuxt 节点。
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
function siteThemeSize(v) {
    const t = String(v == null ? '' : v)
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/[;{}<>\\]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (!t) return '';
    // 避免把 calc() 等表达式从中间截断。
    return t.length <= 256 ? t : '';
}

function siteThemeNormalize(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    const out = {
        colors: {}, header: {}, footer: {}, aside: {}, main: {}, card: {},
        css: siteThemeText(src.css, 20000)
    };
    const c = src.colors && typeof src.colors === 'object' ? src.colors : {};
    for (const key of Object.keys(SITE_THEME_DEFAULTS.colors)) {
        if (key === 'radius') continue;
        const value = String(c[key] ?? '').trim();
        // 支持较长的 CSS 颜色表达式，防止手输值串入其他声明。
        out.colors[key] = value && value.length <= 256 && !/[;{}<>\\]|\/\*/.test(value) &&
            CSS.supports('color', value) ? value : '';
    }
    // 圆角走滑块：干净的数值同时容得下老版本手打的 0.5rem / 8px / 50%
    out.colors.radius = siteThemeSize(c.radius);
    const h = src.header && typeof src.header === 'object' ? src.header : {};
    out.header.hide = h.hide === true;
    out.header.height = siteThemeSize(h.height);
    out.header.bg = siteThemeText(h.bg, 60);
    out.header.text = siteThemeText(h.text, 40);
    const f = src.footer && typeof src.footer === 'object' ? src.footer : {};
    out.footer.hide = f.hide === true;
    out.footer.bg = siteThemeText(f.bg, 60);
    out.footer.text = siteThemeText(f.text, 40);
    out.footer.padding = siteThemeSize(f.padding);
    const a = src.aside && typeof src.aside === 'object' ? src.aside : {};
    out.aside.hide = a.hide === true;
    out.aside.width = siteThemeSize(a.width);
    const m = src.main && typeof src.main === 'object' ? src.main : {};
    out.main.width = siteThemeSize(m.width);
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
    const setVar = (name, value) => {
        if (value) vars.push(name + ':' + value + ';');
    };
    const c = t.colors || {};
    setVar('--ui-primary', c.primary);
    if (c.primary) setVar('--ui-primary-hover', 'color-mix(in srgb,var(--ui-primary) 88%,var(--ui-text-highlighted))');
    setVar('--ui-text-muted', c.muted);
    setVar('--ui-text-dimmed', c.muted);
    setVar('--ui-border', c.border);
    setVar('--ui-border-muted', c.border);
    setVar('--ui-border-accented', c.border);
    setVar('--ui-radius', c.radius);
    if (vars.length) parts.push('html:root{' + vars.join('') + '}');

    // --ui-bg 还给帖子、菜单等用，--ui-bg-muted 也用于内嵌控件。只改页面底层，不盖掉背景图。
    if (c.bg) {
        parts.push('html:root,html body,html .bg-muted:has(main),html main.bg-muted,' +
            'html .bg-muted[class*="--page-scroll-height"]{background-color:' + c.bg + ';}');
    }
    // 首页、分区页会在局部把卡片变量重新指向 --ui-bg，根节点上的设置无法穿过这些声明。
    if (c.card) {
        parts.push('html:root,html [class*="--ui-card-translucent:"],html [class*="--ui-card-interactive:"]{' +
            '--ui-card-translucent:' + c.card + ';' +
            '--ui-card-interactive:color-mix(in srgb,var(--ui-card-translucent) 90%,var(--ui-text-highlighted));}');
    }
    if (c.text) parts.push('html main,html aside{--ui-text:' + c.text + ';color:var(--ui-text);}');

    // 帖子底部操作条也用了 --ui-bg-shell。只给站点页眉、页脚上色，单独的布局选项优先。
    const h = t.header || {};
    const f = t.footer || {};
    for (const [name, section] of [['header', h], ['footer', f]]) {
        const selector = 'html body ' + name + ':not(:where(main *,article *,aside *,dialog *))';
        if (section.hide) {
            parts.push(selector + '{display:none !important;}');
            continue;
        }
        if (section.bg) parts.push(selector + '{background:' + section.bg + ';}');
        else if (c.shell) parts.push(selector + '{background-color:' + c.shell + ';}');
        if (section.text) parts.push(selector + ',' + selector + ' :is(a,button,span){color:' + section.text + ' !important;}');
        if (section.height) parts.push(selector + '{height:' + section.height + ' !important;min-height:' + section.height + ' !important;}');
        if (section.padding) parts.push(selector + '{padding:' + section.padding + ' !important;}');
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

const replacedLogos = new WeakMap();
const svgLogos = new Map();
function applyLogo() {
    const SEL = 'a[href="/"] img[src*="pickcat-logo"], img[src*="pickcat-logo"]';
    // 换过之后 src 里就没有 pickcat-logo 了，靠这个标记才找得回来（Pro 原版这里还原会失效）
    const OWN = 'img[data-pickcat-logo]';
    // 2026-12 站点改版：Logo 从 <img src="...pickcat-logo..."> 换成内联 <svg><use href="...pickcat-wordmark...#wordmark"></use></svg>
    function wordmarkSvgs() {
        const out = [];
        document.querySelectorAll('svg use').forEach((u) => {
            const href = String(u.getAttribute('href') || u.getAttribute('xlink:href') || '');
            if (!/wordmark/i.test(href)) return;
            const svg = u.closest('svg');
            if (svg && out.indexOf(svg) < 0) out.push(svg);
        });
        return out;
    }
    const svgs = wordmarkSvgs();
    const pair = logoPair();
    const L = (pair.light && String(pair.light).trim()) || '';
    const D = (pair.dark && String(pair.dark).trim()) || '';
    const styleEl = document.getElementById('pickcat-logo-style');

    for (const [svg, prev] of svgLogos) {
        if ((L || D) && svgs.includes(svg) && prev.img.parentNode === svg.parentNode) continue;
        prev.img.remove();
        svg.style.setProperty('display', prev.display, prev.priority);
        svgLogos.delete(svg);
    }
    if (!L && !D) {
        if (styleEl) styleEl.remove();
        document.querySelectorAll(OWN).forEach(img => {
            const original = replacedLogos.get(img);
            if (!original) return;
            for (const [attr, value] of original) {
                if (value == null) img.removeAttribute(attr);
                else img.setAttribute(attr, value);
            }
            replacedLogos.delete(img);
            img.removeAttribute('data-pickcat-logo');
        });
        return;
    }

    // 自定义图通常和站点 logo 比例不同：让它在原来的框里完整显示，不要被拉变形
    if (!styleEl) {
        const st = document.createElement('style');
        st.id = 'pickcat-logo-style';
        st.textContent = 'a[href="/"] img[src*="pickcat-logo"], img[data-pickcat-logo] { object-fit: contain !important; }';
        (document.head || document.documentElement)?.appendChild(st);
    }

    document.querySelectorAll(SEL + ', ' + OWN).forEach((img) => {
        if (img.hasAttribute('data-pickcat-logo-svg')) return;
        if (!replacedLogos.has(img)) {
            replacedLogos.set(img, ['src', 'srcset', 'sizes'].map(name => [name, img.getAttribute(name)]));
        }
        img.setAttribute('data-pickcat-logo', '1');
        const orig = String(replacedLogos.get(img)[0][1] || '').toLowerCase();
        const wantDark = orig.indexOf('dark') >= 0 && orig.indexOf('light') < 0;
        const v = wantDark ? (D || L) : (L || D);
        if (v && img.getAttribute('src') !== v) {
            img.removeAttribute('srcset');
            img.removeAttribute('sizes');
            img.setAttribute('src', v);
        }
    });

    // 内联 SVG 版 Logo：别动它（Vue 管着），在旁边插一张 <img>，把 SVG 藏起来
    let svgDark = false;
    try { svgDark = isDarkMode(); } catch (e) { svgDark = false; }
    const vSvg = svgDark ? (D || L) : (L || D);
    svgs.forEach((svg) => {
        if (!svg.parentNode) return;
        let img = svgLogos.get(svg)?.img;
        if (!img) {
            img = document.createElement('img');
            img.setAttribute('data-pickcat-logo-svg', '1');
            img.setAttribute('alt', '');
            img.style.height = '1.6875rem';
            img.style.width = 'auto';
            img.style.maxWidth = '100%';
            img.style.objectFit = 'contain';
            svgLogos.set(svg, { img, display: svg.style.display, priority: svg.style.getPropertyPriority('display') });
            svg.parentNode.insertBefore(img, svg.nextSibling);
        }
        if (vSvg && img.getAttribute('src') !== vSvg) {
            img.removeAttribute('srcset');
            img.removeAttribute('sizes');
            img.setAttribute('src', vSvg);
        }
        svg.style.display = 'none';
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
    if (s.length <= 32 && /\p{Extended_Pictographic}/u.test(s)) return s;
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
        if (typeof p.hidden === 'boolean') one.hidden = p.hidden;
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
            if (textNode.nodeValue !== p.title) textNode.nodeValue = p.title;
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
    document.querySelectorAll('.pickcat-editor-stack').forEach(parent => parent.classList.remove('pickcat-editor-stack'));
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
    const groups = collectEditorContainers();
    if (!groups.length) { restoreEditorCards(); return; }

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
    if (!config.kitten4) { restoreEditorCards(); return; }
    if (!editorPrefs().order.length) document.querySelectorAll('.pickcat-editor-stack')
        .forEach(parent => parent.classList.remove('pickcat-editor-stack'));
    groups.forEach((g) => {
        const keys = g.items.map(editorKeyOf).filter(Boolean);
        // 普通块布局用纵向 flex 呈现排序，保留站点管理的节点顺序。
        if (getComputedStyle(g.parent).display === 'block' && editorPrefs().order.length) {
            g.parent.classList.add('pickcat-editor-stack');
        }

        g.items.forEach((item) => {
            const key = editorKeyOf(item);
            if (!key) return;
            const idx = editorIndexOf(key, keys);
            if (/^site:/.test(key)) applySiteEditorCard(item, key, idx);
            else item.style.order = String(idx);
        });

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
        document.querySelectorAll('a[id="' + CSS.escape(id) + '"]').forEach(el => {
            if (!el.hasAttribute('data-pickcat-sc')) el.remove();
        });
    });

    // 找站点原生的 KittenN 卡片当模板。
    // 关键：必须是「创作栏里的编辑器入口」，不能是正文里提到 KittenN 的帖子
    // （搜索结果页上那种 a 的 textContent 里也有 KittenN，拿它当模板会把整页带歪）。
    const isEditorEntry = link => {
        if (!isCreationLink(link) || link.hasAttribute('data-pickcat-sc') || link.closest('[data-pickcat-suite]')) return false;
        return editorHostOf(link.getAttribute('href')) === 'kn.codemao.cn' || editorTitleText(link) === 'KittenN';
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
            const existing = parent.querySelector(':scope > a[data-pickcat-sc="' + CSS.escape(sc.id) + '"]:not([data-pickcat-clone])');
            if (existing) {
                existing.id = id;
                decorate(existing, sc);
                anchor = existing;
                return;
            }

            const node = template.cloneNode(true);
            // 模板可能已被改名、隐藏或转成网格，克隆不能继承原卡的身份和简介。
            for (const attr of [SITE_EDITOR_ATTR, HIDDEN_FLAG, EDITOR_ORIG_STYLE, 'data-external-hooked']) node.removeAttribute(attr);
            node.style.removeProperty('display');
            node.style.removeProperty('order');
            node.querySelectorAll('[' + EDITOR_DESC_ATTR + ']').forEach(el => el.remove());
            node.querySelectorAll('[' + EDITOR_ORIG_TITLE + ']').forEach(el => el.removeAttribute(EDITOR_ORIG_TITLE));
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
    // 只移除扩展自己的卡片，保留布局、隐藏样式和网站原生链接。
    document.querySelectorAll('a[data-pickcat-sc]').forEach(el => el.remove());
}

// 兼容旧调用名（别的地方还在用）
function injectKitten4() { injectCreationShortcuts(); }
function injectKitten3() { /* 已并入 injectCreationShortcuts */ }
function removeKitten4() { removeCreationShortcuts(); }
function removeKitten3() { /* 已并入 removeCreationShortcuts */ }

// 站点复用链接时以点击时的地址为准，只接管普通左键的外链。
function processLinks() {
    for (const link of document.querySelectorAll('a[href]')) {
        if (!/^https?:$/.test(link.protocol) || link.origin === location.origin) {
            if (assignedTargets.delete(link) && link.target === '_blank') link.removeAttribute('target');
            continue;
        }
        if (!link.hasAttribute('target')) {
            link.target = '_blank';
            assignedTargets.add(link);
        }
        if (externalLinks.has(link)) continue;
        externalLinks.add(link);
        link.addEventListener('click', e => {
            if (e.button !== 0 || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
            if (!/^https?:$/.test(link.protocol) || link.origin === location.origin) return;
            e.preventDefault();
            e.stopPropagation();
            window.open(link.href, '_blank', 'noopener');
        });
    }
}
const externalLinks = new WeakSet();
const assignedTargets = new WeakSet();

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
        .map(el => [editorKeyOf(el), el.getAttribute('href'), editorTitleText(el), el.querySelector('img')?.getAttribute('src')]);
    return JSON.stringify([
        keys,
        editorPrefs().order,
        editorPrefs().prefs,
        (Array.isArray(config.customLinks) ? config.customLinks : [])
            .map(l => [l.id, l.title, l.url, l.desc === undefined ? '' : l.desc, l.icon]),
        config.kitten4 === true
    ]);
}

function revertCategoryList() {
    revertByKind('category', 'pickcat-category-listified');
    document.querySelectorAll('[data-pickcat-category-sig]').forEach(box => box.removeAttribute('data-pickcat-category-sig'));
}

function isCreationLink(a) {
    // 「创作」区里那一列入口都是外链编辑器（codemao / dao3）
    // 或者我们注入的那几个 pickcat-custom-* 克隆。
    if (a.hasAttribute(CLONE_FLAG)) return false;
    if (a.hasAttribute('data-pickcat-sc')) return true;
    if (a.closest('article p,[contenteditable="true"],footer,[data-pickcat-suite]')) return false;
    const href = a.getAttribute('href');
    if (!href || /\/(forum|post|search|profile|docs)\b/.test(href)) return false;
    if (!/(^|\.)(codemao\.cn|dao3\.fun)$/.test(editorHostOf(href))) return false;
    if (!a.querySelector('img, svg') || !a.querySelector('span.flex-1')) return false;
    return !!editorTitleText(a);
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
        listContainer.getAttribute(GRID_SIG_ATTR) === signature &&
        Array.from(listContainer.querySelectorAll('a')).filter(isCreationLink)
            .every(a => (config.kitten4 && editorHidden(editorKeyOf(a))) ||
                (a.getAttribute(HIDDEN_FLAG) === 'creation' && a.nextElementSibling?.getAttribute(CLONE_FLAG) === 'creation'))) return;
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
        const ed = config.kitten4 && key ? editorResolve(key) : null;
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

    const firstCard = document.querySelector('a[aria-label="创作与作品"]:not([data-pickcat-clone]), a[href*="/forum/category/"][data-pickcat-hidden="category"]');
    const listContainer = firstCard?.parentElement;
    if (!listContainer) { revertCategoryList(); return; }
    const items = Array.from(listContainer.querySelectorAll('a')).filter(a => !a.hasAttribute(CLONE_FLAG));
    const signature = JSON.stringify(items.map(a => [a.getAttribute('href'), a.getAttribute('aria-label'), a.textContent]));
    if (listContainer.getAttribute('data-pickcat-category-sig') === signature &&
        items.every(a => a.getAttribute(HIDDEN_FLAG) === 'category' && a.nextElementSibling?.getAttribute(CLONE_FLAG) === 'category')) return;
    revertCategoryList();
    listContainer.classList.add('pickcat-category-listified');
    listContainer.setAttribute('data-pickcat-category-sig', signature);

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
            newHtml += `<div class="flex items-center justify-center size-12 shrink-0 rounded-xl ${escapeHtmlText(iconBgClass)}">${svgCopy.outerHTML}</div>`;
        }

        newHtml += `<div class="flex flex-col text-left">
            <span class="text-[15px] font-bold">${escapeHtmlText(titleText)}</span>
            <span class="text-[12px] text-muted mt-0.5">${escapeHtmlText(descText)}</span>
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
            position: fixed; right: 24px; bottom: 24px; z-index: 2147483200;
            display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
            pointer-events: none;
        }
        #${PAGE_TOAST_ID} .pc-toast-card {
            pointer-events: none; display: flex; align-items: flex-start; gap: 10px;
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
            pointer-events: auto; display: inline-block; margin-top: 8px; padding: 0; border: 0; background: none;
            font: 600 13px/1.4 inherit; font-family: inherit; color: inherit; opacity: .82;
            cursor: pointer; text-decoration: none;
        }
        #${PAGE_TOAST_ID} .pc-toast-act:hover { opacity: 1; text-decoration: underline; }
        @media (prefers-reduced-motion: reduce) {
            #${PAGE_TOAST_ID} .pc-toast-card { transition: opacity .2s ease; transform: none; }
        }
    `;
    (document.head || document.documentElement)?.appendChild(st);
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

    const notice = aiPetOpen && aiPetRoot?.getElementById('petNotice');
    if (notice && !o.action) {
        clearTimeout(notice.hideTimer);
        notice.textContent = text;
        notice.hidden = false;
        notice.hideTimer = setTimeout(() => { notice.hidden = true; }, o.ms || 3200);
        return;
    }
    let host = document.getElementById(PAGE_TOAST_ID);
    if (!host) {
        host = document.createElement('div');
        host.id = PAGE_TOAST_ID;
        document.body.appendChild(host);
    }
    host.classList.toggle('pc-dark', (function () { try { return isDarkMode(); } catch (err) { return false; } })());

    // 抽屉内的操作提示已在上方处理，其他提示浮在设置面板之上。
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

    clearTimeout(host.__remove);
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

// 明确记录插入位置。纯文本和带格式的编辑区共用同一套判重、断句和围栏规则。
function suffixOffsets(text, words, mode, caret = null) {
    const offsets = [];
    if (!words.length) return offsets;
    let fence = '', base = 0;
    const end = caret == null ? text.length : caret;
    for (const line of text.slice(0, end).split('\n')) {
        const start = base;
        base += line.length + 1;
        const raw = line.replace(/^(?: {0,3}>[ \t]?)+/, '');
        // 列表项也可以直接以围栏开始。只接受同类且足够长的结束标记。
        const marker = /^ {0,3}(?:(?:[-+*]|\d+[.)])[ \t]+)?(\x60{3,}|~{3,})(.*)$/.exec(raw);
        if (fence) {
            if (marker && raw.trim() === marker[1] && marker[1].startsWith(fence)) fence = '';
            continue;
        }
        if (marker) { fence = marker[1]; continue; }
        if (caret != null && base <= caret) continue;
        // 缩进代码、分隔线、表格，以及没有正文的列表标记保持原样。
        if (/^(?: {4}|\t)|^\s*(?:\||[-=*_~# >]+$|(?:[-+*]|\d+[.)])\s*$)/.test(raw)) continue;
        const candidate = pos => {
            let i = pos;
            while (i && /\s/.test(line[i - 1])) i--;
            // Markdown 尾部闭合符之后的标点也要回看可见文本。
            let visible = i;
            while (visible && /[*_~]/.test(line[visible - 1])) visible--;
            if (!visible || words.some(w => line.endsWith(w, i) || line.endsWith(w, visible))) return;
            if (line[visible - 1] === '\x60') return;
            offsets.push(start + i);
        };
        if (mode !== 'sentence') {
            if (line.replace(/(\x60+).*?\1/g, '').includes('\x60')) continue;
            candidate(line.length);
            continue;
        }
        // 先吃掉完整词，再处理相邻的整组标点。后缀本身可以包含多个句号。
        const punctuation = /(?:[。！？；]|……)+/y;
        for (let i = 0; i < line.length;) {
            if (line[i] === '\x60') {
                let j = i + 1;
                while (line[j] === '\x60') j++;
                const close = line.indexOf(line.slice(i, j), j);
                if (close === -1) break;
                i = close + j - i;
                continue;
            }
            const word = words.find(w => line.startsWith(w, i));
            if (word) { i += word.length; continue; }
            punctuation.lastIndex = i;
            if (!punctuation.test(line)) { i++; continue; }
            candidate(i);
            i = punctuation.lastIndex;
        }
    }
    return offsets;
}

function initSuffixModule() {
    let index = 0, words = [], matches = [];
    const keys = [SUFFIX_ENABLED_KEY, SUFFIXES_KEY, RANDOM_KEY, MODE_KEY, TOAST_ENABLED_KEY];
    function sync(values) {
        if (SUFFIX_ENABLED_KEY in values) isSuffixEnabled = values[SUFFIX_ENABLED_KEY] === true;
        if (RANDOM_KEY in values) isSuffixRandom = values[RANDOM_KEY] === true;
        if (TOAST_ENABLED_KEY in values) isToastEnabled = values[TOAST_ENABLED_KEY] !== false;
        if (MODE_KEY in values) currentMode = values[MODE_KEY] || 'line';
        if (SUFFIXES_KEY in values) {
            const list = Array.isArray(values[SUFFIXES_KEY]) ? values[SUFFIXES_KEY] : [{text: '喵'}];
            words = list.filter(s => s && s.enabled !== false && typeof s.text === 'string' && s.text.trim() && !/[\r\n]/.test(s.text)).map(s => s.text);
            matches = words.slice().sort((a, b) => b.length - a.length);
            index = 0;
        }
    }
    const initial = Object.create(null);
    chrome.storage.local.get(keys, result => {
        sync({ [SUFFIXES_KEY]: undefined, ...result, ...initial });
        isConfigLoaded = true;
    });
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        for (const key of keys) {
            if (!changes[key]) continue;
            const value = changes[key].newValue;
            if (!isConfigLoaded) initial[key] = value;
            else sync({ [key]: value });
        }
    });

    const skip = 'pre,code,script,style,[contenteditable="false"],[aria-readonly="true"],[aria-disabled="true"],[hidden],[inert]';
    function editable(node) {
        const el = node?.closest?.('textarea,input,[contenteditable]');
        if (!el?.isConnected || el.closest(skip) || isPlusUI(el) || el.matches(':disabled,[readonly]')) return null;
        if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return null;
        if (!el.isContentEditable && !(el instanceof HTMLTextAreaElement) &&
            !(el instanceof HTMLInputElement && el.type === 'text')) return null;
        const hint = [el.id, el.name, el.placeholder, el.getAttribute('aria-label')].join(' ');
        if (/搜索|标题|网址|邮箱|search|title|email|url/i.test(hint) || el.closest('[role="search"],.search,#search')) return null;
        if (el instanceof HTMLInputElement && location.pathname.includes('/editor') && !/comment|reply|message|评论|回复/i.test(hint)) return null;
        return el;
    }

    // 建立可见文字与文本节点的映射。按块和 br 换行，保留链接、图片及所有行内样式。
    function richText(root) {
        const runs = [];
        let text = '';
        const br = () => { if (text && !text.endsWith('\n')) text += '\n'; };
        function visit(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                if (node.length) runs.push({ node, start: text.length });
                text += node.data;
                return;
            }
            if (node.nodeType !== Node.ELEMENT_NODE) return;
            if (node.matches('br,pre')) { br(); return; }
            if (node.matches(skip)) { text += '\x60x\x60'; return; }
            const block = node.matches('div,p,h1,h2,h3,h4,h5,h6,li,blockquote,td,th,dd,figcaption,section');
            if (block) br();
            node.childNodes.forEach(visit);
            if (block) br();
        }
        visit(root);
        return { runs, text };
    }
    function apply(el, atCursor = false) {
        if (!el || !words.length || (atCursor && currentMode === 'sentence')) return;
        const suffix = words[isSuffixRandom ? Math.floor(Math.random() * words.length) : index % words.length];
        if (el.isContentEditable) {
            const selection = window.getSelection();
            const { runs, text } = richText(el);
            let caret = null;
            if (atCursor) {
                // 非折叠选区由浏览器先替换，失焦时再补，不能把选中内容折叠回原稿。
                if (!selection?.isCollapsed || !selection.rangeCount) return;
                const run = runs.find(r => r.node === selection.anchorNode);
                if (!run) return;
                caret = run.start + selection.anchorOffset;
            }
            const positions = suffixOffsets(text, matches, currentMode, caret);
            if (!positions.length) return;
            let i = runs.length - 1;
            for (const pos of positions.reverse()) {
                while (i >= 0 && runs[i].start >= pos) i--;
                if (i < 0 || pos - runs[i].start > runs[i].node.length) continue;
                const { node, start } = runs[i];
                node.insertData(pos - start, suffix);
                if (atCursor) selection.collapse(node, caret - start + suffix.length);
            }
        } else {
            const before = el.value;
            const start = el.selectionStart, end = el.selectionEnd;
            const positions = suffixOffsets(before, matches, currentMode, atCursor ? start : null);
            if (!positions.length) return;
            const reserve = atCursor && el.tagName === 'TEXTAREA' ? 1 : 0;
            if (el.maxLength >= 0 && before.length + suffix.length * positions.length + reserve > el.maxLength) {
                if (isToastEnabled) pageToast('已达到字数限制，未添加后缀。', { tone: 'warn' });
                return;
            }
            let next = '', last = 0;
            for (const pos of positions) {
                next += before.slice(last, pos) + suffix;
                last = pos;
            }
            const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
            Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, next + before.slice(last));
            const shift = n => n + positions.filter(pos => pos <= n).length * suffix.length;
            el.setSelectionRange(shift(start), shift(end));
        }
        index = (index + 1) % words.length;
        el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: suffix }));
        if (!atCursor && isToastEnabled) showToast('已添加后缀');
    }

    const active = () => isConfigLoaded && isSuffixEnabled && !location.pathname.startsWith('/search');
    let lastEditable = null, pointerInPanel = false;
    document.addEventListener('pointerdown', e => {
        pointerInPanel = e.composedPath().some(isPlusUI);
        if (pointerInPanel) setTimeout(() => { pointerInPanel = false; }, 0);
    }, true);
    document.addEventListener('keydown', e => {
        if (!active() || e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
        apply(editable(e.target), true);
    }, true);
    document.addEventListener('focusin', e => {
        const el = editable(e.target);
        if (el && el.tagName !== 'INPUT') lastEditable = el;
    }, true);
    document.addEventListener('blur', e => {
        if (active() && !pointerInPanel && !isPlusUI(e.relatedTarget)) apply(editable(e.target));
    }, true);

    function publish(button) {
        const form = button.form || button.closest('form');
        const scope = form || button.closest('[role="dialog"],[role="form"],article') || document;
        const targets = [...scope.querySelectorAll('textarea,[contenteditable]')]
            .filter(el => editable(el) === el && (el.form || el.closest('form')) === form);
        const body = targets.filter(el => el.matches('#post-content,[name="content"],.ProseMirror,.pcr-editor'));
        const candidates = body.length ? body : targets;
        if (candidates.length === 1) apply(candidates[0]);
        else if (candidates.includes(lastEditable)) apply(lastEditable);
    }
    document.addEventListener('click', e => {
        if (!active() || e.composedPath().some(isPlusUI)) return;
        const button = e.target.closest?.('button,[type="submit"],[role="button"]');
        if (!button) return;
        const label = (button.textContent || button.value || button.getAttribute('aria-label') || '').trim();
        if (label.length <= 10 && /^(?:确认|立即)?(?:发布|发送|回复|发表|提交)/.test(label)) publish(button);
    }, true);
    document.addEventListener('submit', e => {
        if (active() && !isPlusUI(e.target)) publish(e.target);
    }, true);
}

// ==========================================
// 模块 5：设置入口与主程序桥。设置表单统一由 ui/panel.js 提供。
function isPlusUI(el) {
    return !!el?.closest?.('#pickcat-settings-host,#pickcat-pet-host,#pickcat-edit-host,#pickcat-panel-host,[data-pc-ai-dock]');
}

function openSettingsEntry(tab) {
    aiPetClose();
    if (window.PC?.openPanel) window.PC.openPanel(tab);
    else if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => openSettingsEntry(tab), { once: true });
    } else pageToast('设置尚未加载，请稍后重试。');
}

function createSettingsEntry() {
    if (!document.body || document.getElementById('pickcat-settings-host')) return;

    const host = document.createElement('div');
    host.id = 'pickcat-settings-host';
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });

    shadow.innerHTML = `
        <style>
            ${PickcatAssistantUI.tokens}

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
            #theme-ball svg { width: 26px; height: 26px; color: var(--text-main); pointer-events: none; }
            #theme-ball .ico-sun { display: block; }
            #theme-ball .ico-moon { display: none; }
            :host(.pickcat-dark) #theme-ball .ico-sun { display: none; }
            :host(.pickcat-dark) #theme-ball .ico-moon { display: block; }
            #theme-ball:hover svg { animation: pc-sun-spin 1.4s ease-in-out; }
            @keyframes pc-sun-spin { from { transform: rotate(0deg) scale(1); } 50% { transform: rotate(18deg) scale(1.08); } to { transform: rotate(0deg) scale(1); } }
            /* 悬浮标签：仿 BewlyBewly Tooltip（深色白底黑字、浅色黑底白字） */
            #theme-ball { position: relative; }
            #theme-ball::after {
                content: attr(data-tip);
                position: absolute; right: calc(100% + 8px); top: 50%; transform: translateY(-50%);
                padding: 0 8px; line-height: 2em; border-radius: 8px;
                font-size: 14px; white-space: nowrap; pointer-events: none;
                background: #111; color: #fff; box-shadow: 0 4px 12px rgba(0,0,0,.24);
                opacity: 0; transition: opacity .3s;
            }
            #theme-ball:hover::after { opacity: 1; }
            #hover-zone[data-side="left"] #theme-ball::after { right: auto; left: calc(100% + 8px); }
            :host(.pickcat-dark) #theme-ball::after { background: #f4f4f4; color: #111; }
            /* 深色悬停：像 BewlyBewly 那样月亮背后透出一圈冷光 */
            :host(.pickcat-dark) #theme-ball::before {
                content: ""; position: absolute; inset: 2px; border-radius: 50%;
                background: transparent; opacity: 0; z-index: -1; pointer-events: none;
                transition: opacity .6s;
                box-shadow: -8px 4px 40px 6px hsla(226, 85%, 77%, .7), -4px 2px 8px 0 hsla(226, 85%, 77%, .8);
            }
            :host(.pickcat-dark) #theme-ball:hover::before { opacity: .9; }

            /* 设置球同一个气泡：跟 BewlyBewly 的 Tooltip 一致 */
            #floating-ball { position: relative; }
            #floating-ball::after {
                content: attr(data-tip);
                position: absolute; right: calc(100% + 8px); top: 50%; transform: translateY(-50%);
                padding: 0 8px; line-height: 2em; border-radius: 8px;
                font-size: 14px; white-space: nowrap; pointer-events: none;
                background: #111; color: #fff; box-shadow: 0 4px 12px rgba(0,0,0,.24);
                opacity: 0; transition: opacity .3s;
            }
            #floating-ball:hover::after, #floating-ball:focus-visible::after { opacity: 1; }
            #hover-zone[data-side="left"] #floating-ball::after { right: auto; left: calc(100% + 8px); }
            :host(.pickcat-dark) #floating-ball::after { background: #f4f4f4; color: #111; }
            /* 首次进入社区时原位展开。气泡跟着悬浮球移动，不查找或遮挡站点节点。 */
            #hover-zone[data-side][data-hint], #hover-zone[data-side]:focus-within { --ball-tuck: 0px; }
            #hover-zone[data-hint] #floating-ball, #hover-zone:focus-within #floating-ball { opacity: 1; }
            #hover-zone[data-hint] #floating-ball::after {
                content: "点齿轮打开扩展设置"; opacity: 1;
                padding: 4px 12px; font-size: 13px; line-height: 1.6;
                background: var(--text-main); color: var(--bg-sunken); box-shadow: none;
            }
            #floating-ball:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
            /* 悬停转 180°，学 BewlyBewly 的 group-hover:rotate-180 transition="all 2000 ease-out" */
            #floating-ball svg { transition: transform 2s ease-out; }
            #hover-zone[data-state="open"] #floating-ball svg { transform: rotate(180deg); }
            #hover-zone[data-state="tucked"] #theme-ball { opacity: 0.45; }
            #hover-zone[data-state="peek"] #theme-ball { opacity: 0.8; }
            #hover-zone[data-state="open"] #theme-ball { opacity: 1; }
            #hover-zone[data-state="open"] #theme-ball:hover { transform: scale(1.06); }

            /* 悬停：浮起来一点，明确"能抓" */
            #hover-zone[data-state="open"] #floating-ball { transform: scale(1.06); }
            /* 拖动中：关掉过渡才能跟手 */
            #hover-zone.dragging { cursor: grabbing; }
            #hover-zone.dragging #floating-ball {
                transition: none; opacity: 1; transform: scale(1.02);
                box-shadow: 0 10px 26px rgba(0,0,0,0.28); cursor: grabbing;
            }
            @media (prefers-reduced-motion: reduce) {
                #hover-zone, #floating-ball, #theme-ball, svg { transition: none; animation: none; }
            }
</style>

        <div id="hover-zone">
            <div id="ball-stack">
                <div id="theme-ball" data-tip="亮色模式">
                    <svg class="ico-sun" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path stroke-dasharray="34" d="M12 7c2.76 0 5 2.24 5 5c0 2.76 -2.24 5 -5 5c-2.76 0 -5 -2.24 -5 -5c0 -2.76 2.24 -5 5 -5Z"><animate fill="freeze" attributeName="stroke-dashoffset" dur="0.4s" values="34;0"/></path><path d="M12 21v1M21 12h1M12 3v-1M3 12h-1" opacity="0"><set fill="freeze" attributeName="opacity" begin="0.5s" to="1"/><animate fill="freeze" attributeName="d" begin="0.5s" dur="0.2s" values="M12 19v1M19 12h1M12 5v-1M5 12h-1;M12 21v1M21 12h1M12 3v-1M3 12h-1"/></path><path d="M18.5 18.5l0.5 0.5M18.5 5.5l0.5 -0.5M5.5 5.5l-0.5 -0.5M5.5 18.5l-0.5 0.5" opacity="0"><set fill="freeze" attributeName="opacity" begin="0.7s" to="1"/><animate fill="freeze" attributeName="d" begin="0.7s" dur="0.2s" values="M17 17l0.5 0.5M17 7l0.5 -0.5M7 7l-0.5 -0.5M7 17l-0.5 0.5;M18.5 18.5l0.5 0.5M18.5 5.5l0.5 -0.5M5.5 5.5l-0.5 -0.5M5.5 18.5l-0.5 0.5"/></path></g></svg>
                    <svg class="ico-moon" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path stroke-dasharray="56" stroke-width="2" d="M7 6c0 6.08 4.92 11 11 11c0.53 0 1.05 -0.04 1.56 -0.11c-1.61 2.47 -4.39 4.11 -7.56 4.11c-4.97 0 -9 -4.03 -9 -9c0 -3.17 1.64 -5.95 4.11 -7.56c-0.07 0.51 -0.11 1.03 -0.11 1.56Z"><animate fill="freeze" attributeName="stroke-dashoffset" dur="0.6s" values="56;0"/></path><g stroke-dasharray="4" stroke-dashoffset="4"><path d="M12 5h1.5M12 5h-1.5M12 5v1.5M12 5v-1.5"><animate fill="freeze" attributeName="stroke-dashoffset" begin="0.7s" dur="0.2s" to="0"/></path><path d="M17 11h1.5M17 11h-1.5M17 11v1.5M17 11v-1.5"><animate fill="freeze" attributeName="stroke-dashoffset" begin="1s" dur="0.2s" to="0"/></path><path d="M20 5h1.5M20 5h-1.5M20 5v1.5M20 5v-1.5"><animate fill="freeze" attributeName="stroke-dashoffset" begin="1.3s" dur="0.2s" to="0"/></path></g></g></svg>
                </div>
                <div id="floating-ball" data-tip="设置" role="button" tabindex="0" aria-label="打开 PICKCAT Plus 设置">
                    <svg viewBox="0 0 24 24"><path d="M12.474 8.03a3.9 3.9 0 0 1 2.02.845c3.12 2.54 1.029 7.522-2.968 7.096a3.9 3.9 0 0 1-2.02-.845c-3.12-2.54-1.029-7.522 2.968-7.096m-.747 1.991c-.43.058-.833.26-1.14.567c-1.345 1.345-.195 3.646 1.686 3.392c.43-.058.833-.26 1.14-.567c1.345-1.345.195-3.646-1.686-3.392m3.375-7.488c.414.054.809.251 1.178.429c.526.254.938.493 1.42.823c.36.246.813.538 1.046.937c.245.421.18.833.177 1.296a3.4 3.4 0 0 0 .44 1.732c.241.418.576.773.97 1.051c.605.427 1.234.519 1.474 1.309c.258.851.281 3.12-.057 3.938c-.083.2-.217.387-.379.532c-.213.189-.484.286-.728.425a3.4 3.4 0 0 0-1.28 1.247a3.4 3.4 0 0 0-.44 1.732c.002.28.053.563-.005.842a1.5 1.5 0 0 1-.269.592c-.542.707-2.515 1.821-3.384 2.023c-.803.187-1.198-.313-1.87-.623A3.3 3.3 0 0 0 12 20.503c-.482 0-.958.113-1.395.315c-.792.366-1.134.895-2.082.561c-.789-.279-1.535-.69-2.223-1.161c-.484-.331-.987-.668-1.176-1.244c-.108-.331-.049-.648-.047-.99a3.4 3.4 0 0 0-.44-1.732a3.3 3.3 0 0 0-.97-1.05c-.605-.427-1.234-.52-1.474-1.309c-.263-.868-.263-2.916 0-3.784c.067-.219.176-.404.329-.574c.232-.261.537-.368.834-.537c.42-.239.795-.556 1.083-.945a3.3 3.3 0 0 0 .623-1.667c.058-.637-.132-1.252.289-1.802c.252-.328.614-.57.949-.799c.482-.33.894-.569 1.42-.823c.396-.191.88-.442 1.347-.444c.487-.002.812.261 1.212.495A3.4 3.4 0 0 0 12 3.5c.482 0 .958-.114 1.395-.316c.581-.268 1.019-.741 1.707-.651M7.064 5.715c.119 2.215-.998 4.151-2.977 5.155a8.7 8.7 0 0 0 0 2.263c1.979 1.003 3.096 2.939 2.977 5.154c.61.468 1.248.838 1.958 1.133c1.86-1.212 4.096-1.212 5.956 0a8.6 8.6 0 0 0 1.958-1.133c-.119-2.215.998-4.15 2.977-5.154a8.7 8.7 0 0 0 0-2.263c-1.979-1.004-3.096-2.94-2.977-5.155a8.6 8.6 0 0 0-1.959-1.133c-1.859 1.212-4.095 1.212-5.954 0a8.6 8.6 0 0 0-1.959 1.133"/></svg>
                </div>
            </div>
        </div>
    `;

    const themeBall = shadow.getElementById('theme-ball');
    const hoverZone = shadow.getElementById('hover-zone');

    const gear = shadow.getElementById('floating-ball');
    const dismissHint = () => hoverZone.removeAttribute('data-hint');
    gear.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (e.repeat) return;
        dismissHint();
        openSettingsEntry();
    });
    function showFirstHint() {
        if (!chrome.runtime?.id || !host.isConnected) return;
        if (document.hidden) {
            document.addEventListener('visibilitychange', showFirstHint, { once: true });
            return;
        }
        chrome.runtime.sendMessage({ type: 'pickcat-gear-hint' }, granted => {
            if (chrome.runtime.lastError || !granted || document.hidden || !host.isConnected ||
                aiPetOpen || window.PC?.getPanel()?.isOpen() || dragState) return;
            hoverZone.setAttribute('data-hint', '');
            setTimeout(dismissHint, 8000);
        });
    }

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

    function applyBallPos(p) {
        hoverZone.style.left = p.x + 'px';
        hoverZone.style.top = p.y + 'px';
        hoverZone.style.right = 'auto';
        /* 不要写 transform：贴边三态的位移就靠 CSS 的 --ball-tuck */
        hoverZone.style.transform = '';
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

    /* ---------- 站点明暗切换：View Transition 圆形扩散（照 Bewly 的做法） ---------- */
    function siteDarkNow() { return isDarkMode(); }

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
        /* 跟 BewlyBewly 一样：标签显示的是「当前是什么模式」 */
        themeBall.setAttribute('data-tip', siteDarkNow() ? '暗色模式' : '亮色模式');
        themeBall.removeAttribute('title');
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
                window.postMessage({ __pickcatTheme: 1, id, want: dark ? 'dark' : 'light', expires: Date.now() + 1200 }, '*');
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
            const hit = function () { return re.test(document.documentElement?.className || ''); };
            return new Promise(function (res) {
                let done = false;
                const finish = function () { if (!done) { done = true; try { mo.disconnect(); } catch (e) {} res(); } };
                const mo = new MutationObserver(function () { if (hit()) finish(); });
                try { if (document.documentElement) mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); } catch (e) {}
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
                document.documentElement?.animate(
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

    window.__pickcatUi = {
        isOpen: () => !!window.PC?.getPanel()?.isOpen(),
        openPanel: () => openSettingsEntry(),
        openTab: openSettingsEntry,
        closePanel: () => window.PC?.closePanel()
    };
    window.__pickcatDock = { toggleTheme: () => flipSiteTheme(null), openSettings: () => openSettingsEntry() };

    hoverZone.addEventListener('pointerdown', (e) => {
        dismissHint();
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
        chrome.storage.local.get([BALL_KEY, 'pickcat_gear_hint_v1'], (res) => {
            if (dragState) return; // 用户已经开始拖了，别用旧坐标覆盖
            const saved = res && res[BALL_KEY];
            ballPos = (saved && typeof saved.x === 'number' && typeof saved.y === 'number')
                ? clampBall(saved.x, saved.y)
                : defaultBallPos();
            applyBallPos(ballPos);
            if (res?.pickcat_gear_hint_v1 === true) {
                if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', showFirstHint, { once: true });
                } else showFirstHint();
            }
        });
    } catch (err) {
        ballPos = defaultBallPos();
        applyBallPos(ballPos);
    }

    // 设置和 AI 抽屉互斥，收起任一界面时不清空会话。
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
        editorKeys: liveEditorKeyOrder,
        saveSiteTheme(delta) {
            const fail = () => pageToast('站点定制保存失败，请刷新页面后重试。', { tone: 'warn' });
            try {
                chrome.runtime.sendMessage({ type: 'pickcat-theme-patch', delta }, ok => {
                    if (chrome.runtime.lastError || !ok) fail();
                });
            } catch { fail(); }
        },
        refresh: function (done) {
            try { loadAllConfigs(done); } catch (e) { if (done) done(); }
        },
        openAssistant: function (tab) {
            aiPetOpenPanel(tab === 'usage' ? 'usage' : 'chat');
        },
        clearSummaryCache: aiSumCacheClear,
        replayTour: function () {
            // 从后台打开扩展内页，保留「关于」页和所在社区的浏览位置。
            const failed = () => pageToast('欢迎页未能打开，请刷新社区页面后重试。', { tone: 'warn' });
            try {
                chrome.runtime.sendMessage({ type: 'pickcat-welcome' }, ok => {
                    if (chrome.runtime.lastError || !ok) failed();
                });
            } catch { failed(); }
        },
        isDarkMode,
        /* AI 配置：面板写部分字段，这里合并进当前值再应用（会落盘 + 重挂角色） */
        setAiCfg: function (patch) {
            try {
                aiApplyCfg(Object.assign({}, aiCfg, patch || {}));
            } catch (e) {}
        },
        checkUpdate: async function () {
            const current = localVersion();
            const latest = await fetchRemoteVersion();
            return { current, latest: latest || '', newer: !!latest && verCmp(latest, current) > 0 };
        },
        resetAll: function (done) {
            try {
                chrome.storage.local.get(null, function (items) {
                    const keys = Object.keys(items || {}).filter(k => k.startsWith('pickcat') && k !== PickcatUsage.key);
                    chrome.storage.local.remove(keys, function () {
                        try { loadAllConfigs(); } catch (e) {}
                        if (done) done();
                    });
                });
            } catch (e) {
                if (done) done();
            }
        },
        linkAction: linkApiAction,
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
                    message: linkApi.message,
                    confirming: !!linkApi.confirmWrite,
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
    // 只在用户点击检查更新时查远端。

    const UPDATE_SOURCES = [
        'https://raw.githubusercontent.com/lszh2012/Pickcat-Plus/main/manifest.json',
        'https://cdn.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/manifest.json',
        'https://fastly.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/manifest.json',
        'https://gcore.jsdelivr.net/gh/lszh2012/Pickcat-Plus@main/manifest.json'
    ];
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
                if (!linkApi.ready) linkApiPing().then(linkApiPaint);
                return;
            }

            if (d.type === 'pickscribe:link-ping') {
                linksend({ source: 'pickcat-plus', type: 'pickcat:hello', version: pickcatVersion(), features: [] });
            }
        });

        // 对方可能比我们晚加载，多喊几次（一共不到 5 秒，喊不到就算了）
        [0, 700, 1800, 3500, 4800].forEach(function (ms) {
            setTimeout(function () { linksend({ source: 'pickcat-plus', type: 'pickcat:link-ping', version: pickcatVersion() }); }, ms);
        });
    }

    initLinkBridge();
    linkApiStart();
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
    inited: false,
    message: '',
    lastResult: '',
    confirmWrite: null,
    nextSlot: 0,
    revision: 0,
    writing: false
};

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

// 入队就预留发送时隙。换页或修改了待写内容时，旧操作不得发到新目标。
function linkApiSend(action, payload, timeoutMs, valid = () => true) {
    const page = location.href;
    const target = JSON.stringify(linkApi.info?.page);
    const current = () => page === location.href && target === JSON.stringify(linkApi.info?.page) && valid();
    return new Promise((resolve, reject) => {
        if (!linkApi.ready) return reject({ code: 'NOT_READY' });
        const now = Date.now();
        const at = Math.max(now, linkApi.nextSlot, linkApi.lastAt + 1200);
        linkApi.nextSlot = at + 1200;
        const stale = { message: '页面或内容已变化，请重新操作。' };
        setTimeout(() => {
            if (!linkApi.ready || !current()) return reject(stale);
            linkApiPost(action, payload, timeoutMs).then(data => {
                if (action !== 'editor.write' && !current()) reject(stale);
                else resolve(data);
            }, reject);
        }, at - now);
    });
}

let linkProbe;
function linkApiPing() {
    if (linkApi.ready) return Promise.resolve(true);
    if (linkProbe) return linkProbe;
    linkProbe = (async () => {
        for (const delay of [0, 500, 1500, 4000, 8000]) {
            if (delay) await new Promise(resolve => setTimeout(resolve, delay));
            if (linkApi.ready) return true;
            try {
                const data = await linkApiPost('ping', {}, 800);
                // 握手期间可能已收到包含更新页面信息的 hello。
                if (!linkApi.ready) {
                    linkApi.ready = true;
                    linkApi.info = data || {};
                    linkApi.at = Date.now();
                }
                return true;
            } catch { /* 对方可能还没加载。 */ }
        }
        return linkApi.ready;
    })().finally(() => { linkProbe = null; });
    return linkProbe;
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
            if (JSON.stringify(linkApi.info?.page) !== JSON.stringify(d.payload?.page)) linkInvalidate();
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

function linkApiPaint() {
    linkPaintPeer();
    window.PC?.refreshLink?.();
}

function linkInvalidate() {
    linkApi.revision++;
    linkApi.confirmWrite = null;
    linkApi.message = '';
}
function linkSetResult(text) {
    linkInvalidate();
    linkApi.lastResult = text;
    linkApiPaint();
}
function linkApiShowMsg(text, ok) {
    linkApi.message = text;
    linkApiPaint();
    if (aiPetOpen) aiPetBubble(ok ? 'ai' : 'err', text, { plain: true, title: 'PickScribe' });
}

async function linkApiDoContext() {
    try {
        const data = await linkApiSend('post.context', {}, 70000);
        linkInvalidate();
        const title = String((data && data.title) || '(无标题)');
        const author = data && data.author ? String(data.author.username || data.author.id || '') : '';
        const len = Number(data?.bodyLength || data?.body?.length || 0);
        linkApiShowMsg('已读到《' + title.slice(0, 40) + '》' + (author ? ' · ' + author : '') + ' · ' + len + ' 字' +
            (data && data.bodyTruncated ? '（太长，对方只给了开头）' : ''), true);
    } catch (e) {
        linkApiShowMsg(linkApiErrText(e), false);
    }
}

async function linkApiDoReadEditor() {
    try {
        const data = await linkApiSend('editor.read', { format: 'markdown' }, 70000);
        linkInvalidate();
        linkApiShowMsg('编辑器：' + Number(data.length || 0) + ' 字 · revision ' +
            String(data.revision || '').slice(0, 8) +
            (data.isEmpty ? ' · 空的' : '') + (data.dirty ? ' · 有未保存改动' : ''), true);
    } catch (e) {
        linkApiShowMsg(linkApiErrText(e), false);
    }
}

async function linkApiDoWrite() {
    if (linkApi.writing) return;
    const text = linkApi.lastResult;
    if (!text) return linkApiShowMsg('请先生成一份完整的总结或润色结果。', false);
    if (!linkApi.ready || !linkApiHas('editor.write') || !linkApiPermOk('writeEditor') || linkApiPageType() !== 'editor') {
        return linkApiShowMsg('当前页面无法写入，请打开编辑器并检查 PickScribe 授权。', false);
    }
    const ticket = linkApi.confirmWrite;
    if (!ticket?.valid()) {
        const revision = linkApi.revision;
        const target = aiFullTextEl();
        const before = aiReadText(target);
        const page = location.href;
        const expires = Date.now() + 30000;
        linkApi.confirmWrite = {
            valid: () => revision === linkApi.revision && text === linkApi.lastResult &&
                page === location.href && Date.now() < expires && linkApiPermOk('writeEditor') &&
                linkApiHas('editor.write') && linkApiPageType() === 'editor' &&
                target === aiFullTextEl() && before === aiReadText(target)
        };
        linkApiShowMsg('将插入 ' + text.length + ' 字「' + text.slice(0, 60) + (text.length > 60 ? '…' : '') + '」。请在 30 秒内再次确认。', true);
        return;
    }
    linkApi.confirmWrite = null;
    linkApi.writing = true;
    linkApiShowMsg('正在写入…', true);
    try {
        const data = await linkApiSend('editor.write', { text, mode: 'insert' }, 70000, ticket.valid);
        linkApiShowMsg('已插入 ' + Number(data.insertedLength ?? text.length) + ' 字。', true);
    } catch (e) {
        linkApiShowMsg(linkApiErrText(e), false);
    } finally {
        linkApi.writing = false;
        linkApiPaint();
    }
}

async function linkApiDoSummarize() {
    if (linkApi.summarizing || linkApiPageType() !== 'post') return;
    linkApi.summarizing = true;
    linkSetResult('');
    const revision = linkApi.revision;
    const current = () => revision === linkApi.revision;
    linkApiShowMsg('正在让 PickScribe 总结…', true);
    try {
        const data = await linkApiSend('post.summarize', {}, 165000, current);
        if (!current()) return;
        const text = String((data && data.summary) || '');
        linkSetResult(text);
        linkApiShowMsg((data && data.cached ? '命中缓存：' : '总结完成：') + text.slice(0, 300) + (text.length > 300 ? '…' : ''), true);
    } catch (e) {
        if (current()) linkApiShowMsg(linkApiErrText(e), false);
    } finally {
        linkApi.summarizing = false;
    }
}

function linkApiAction(action) {
    if (action === 'post.context') { linkApiDoContext(); return; }
    if (action === 'editor.read') { linkApiDoReadEditor(); return; }
    if (action === 'editor.write') { linkApiDoWrite(); return; }
    if (action === 'post.summarize') { linkApiDoSummarize(); return; }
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
        { act: 'post.summarize', label: '让它总结', need: 'aiQuota', on: t === 'post' }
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


// ==========================================
// 主程序：启动与初始化
// ==========================================
function loadAllConfigs(callback) {
    chrome.storage.local.get([
        'pickcatBgUrl', 'pickcatBgBase64', 'pickcatMaskEnabled', 'pickcatCursor', 'pickcatCustomCursor', 'pickcatLogo',
        'pickcatLogoLight', 'pickcatLogoDark', 'pickcatLogoSplit', 'pickcatSiteTheme',
        'pickcatHideCat', 'pickcatKitten4', 'pickcatCategoryList', 'pickcatCreationGrid',
        'pickcatShortcutOn', 'pickcatCustomLinks', 'pickcatEditors',
        'pickcat_dev_mode'
    ], (res) => {
        const devNow = res.pickcat_dev_mode === true;
        const devChanged = devNow !== PICKCAT_DEV;
        PICKCAT_DEV = devNow;
        if (devChanged) {
            console.info('[PICKCAT Plus] v' + pickcatVersion() + (PICKCAT_DEV ? ' · 开发者模式已开启，详细信息会打印在这里' : ' · 开发者模式已关闭'));
        }
        pickcatBanner();

        config.hideCat = res.pickcatHideCat === true;
        config.kitten4 = res.pickcatKitten4 === true;
        config.categoryList = res.pickcatCategoryList === true;
        config.creationGrid = res.pickcatCreationGrid === true;

        // 创作入口的细项：直接读
        config.shortcutOn = (res.pickcatShortcutOn && typeof res.pickcatShortcutOn === 'object') ? res.pickcatShortcutOn : {};
        config.customLinks = Array.isArray(res.pickcatCustomLinks) ? res.pickcatCustomLinks : [];
        config.editors = sanitizeEditors(res.pickcatEditors);

    /* 新面板把输入框里的原文直接存进来：站内图床 ID 和应用时一样要先归一化，
       否则只贴一串 ID 时会被当成相对地址，图就出不来 */
    config.bgUrl = normalizeImgInput(res.pickcatBgUrl || '');
    config.bgBase64 = res.pickcatBgBase64 || '';
        config.maskEnabled = res.pickcatMaskEnabled === true;

        applyBackground(config.bgUrl, config.bgBase64, config.maskEnabled);
        
        let cursorStyle = res.pickcatCursor || 'default'; 
        if (['style4', 'style5'].includes(cursorStyle)) cursorStyle = 'default';
        injectCursorStyle(cursorStyle, normalizeImgInput(res.pickcatCustomCursor || ''));

        applyHideCat(config.hideCat);
    config.logo = normalizeImgInput(res.pickcatLogo || '');
    config.logoLight = normalizeImgInput(res.pickcatLogoLight || '');
    config.logoDark = normalizeImgInput(res.pickcatLogoDark || '');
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

function syncShadowTheme() {
    const dark = isDarkMode();
    for (const el of [document.getElementById('pickcat-settings-host'), aiPetHost, aiEditHost]) {
        el?.classList.toggle('pickcat-dark', dark);
        const ball = el?.shadowRoot?.getElementById('theme-ball');
        if (ball) ball.setAttribute('data-tip', dark ? '暗色模式' : '亮色模式');
    }
}

let themeTimer;
const themeObserver = new MutationObserver(() => {
    clearTimeout(themeTimer);
    themeTimer = setTimeout(() => {
        syncShadowTheme();
        applyBackground(config.bgUrl, config.bgBase64, config.maskEnabled);
        applyLogo();
    }, 60);
});

function startApp() {
    if (!document.body) { setTimeout(startApp, 50); return; }
    
    for (const node of [document.documentElement, document.body]) {
        if (node) themeObserver.observe(node, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode'] });
    }

    initSuffixModule(); 
    processLinks();
    loadAllConfigs();
    createSettingsEntry();
    aiEditBind();
    aiLoadConfig();
    let domTimer;
    const observer = new MutationObserver(records => {
        if (records.every(rec => isPlusUI(rec.target) ||
            (rec.type === 'childList' && [...rec.addedNodes, ...rec.removedNodes].every(isPlusUI)) ||
            (rec.type !== 'childList' && !(rec.target.parentElement?.closest('a') || rec.target.localName === 'a')))) return;
        clearTimeout(domTimer);
        domTimer = setTimeout(() => {
            processLinks();
            injectKitten4();
            injectKitten3();
            applyEditorEntries();
            applyLogo();
            transformCreationCards(); 
            transformCategoriesToList();
            // 只丢弃本次同步更新产生的记录，防止克隆、标题和链接回写再次触发自己。
            observer.takeRecords();
        }, 100);
    });
    observer.observe(document.body, {
        childList: true, subtree: true, characterData: true,
        attributes: true, attributeFilter: ['href', 'aria-label', 'src']
    });
}


// 系统亮/暗切换时，实时同步遮罩与设置面板配色（网站未显式声明主题时才生效）
try {
    const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemThemeChange = () => {
        syncShadowTheme();
        applyBackground(config.bgUrl, config.bgBase64, config.maskEnabled);
        applyLogo();
    };
    if (systemThemeQuery.addEventListener) {
        systemThemeQuery.addEventListener('change', onSystemThemeChange);
    } else if (systemThemeQuery.addListener) {
        systemThemeQuery.addListener(onSystemThemeChange);
    }
} catch (e) { /* 环境不支持 matchMedia 时忽略 */ }

chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[AI_CFG_KEY]) aiSyncConfig(changes[AI_CFG_KEY].newValue);
    if (changes[PickcatUsage.key] && aiPetOpen && aiTabName === 'usage') aiLoadUsage();
    if (
        changes.pickcatSiteTheme || changes.pickcat_dev_mode || changes.pickcatLogo || changes.pickcatLogoSplit ||
        changes.pickcatLogoLight || changes.pickcatLogoDark ||
        changes.pickcatBgUrl || changes.pickcatBgBase64 || changes.pickcatMaskEnabled || 
        changes.pickcatCursor || changes.pickcatCustomCursor ||
        changes.pickcatHideCat || changes.pickcatKitten4 || 
        changes.pickcatCategoryList || changes.pickcatCreationGrid ||
        changes.pickcatShortcutOn || changes.pickcatCustomLinks || changes.pickcatEditors
    ) { 
        loadAllConfigs(); 
    }
});

/* AI 助手。DOM 在 ui/assistant.js，网络与用量写入在 background.js。 */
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

// 从已渲染的正文中取可见文本。innerText 保留块边界，不在脱离页面的克隆上读取。
function aiVisibleText(root, limit) {
    if (!root || !root.getClientRects().length) return '';
    return String(root.innerText || '').replace(/\n{3,}/g, '\n\n').trim().slice(0, limit);
}
function aiPageContext(maxChars) {
    const root = document.querySelector('article') || document.querySelector('main') || document.body;
    const title = document.querySelector('h1')?.innerText || document.title;
    return '页面标题：' + title.slice(0, 200) + '\n页面地址：' + location.href +
        '\n正文：\n' + aiVisibleText(root, maxChars);
}

/* 按任务关联请求与占位消息。一次停止只取消一个任务，离开页面则全部作废。 */
function aiStartJob(kind) {
    const job = {
        id: 'ai-' + Date.now() + '-' + (++aiRequestSequence),
        page: location.href, kind, controller: new AbortController()
    };
    aiJobs.set(kind, job);
    return job;
}
function aiLive(job) {
    return aiJobs.get(job.kind) === job && job.page === location.href &&
        !job.controller.signal.aborted && aiCfg.enabled;
}
function aiCancel(kind, reason = '已停止') {
    const job = aiJobs.get(kind);
    if (!job) return;
    aiJobs.delete(kind);
    job.controller.abort();
    if (job.message) Object.assign(job.message, { text: reason, pending: false, actions: [] });
    aiPetPaint();
}
function aiCancelAll() {
    for (const kind of [...aiJobs.keys()]) aiCancel(kind);
    clearTimeout(aiAutoTimer);
    aiEditHide();
}
function aiRequest(job, messages, options) {
    return new Promise((resolve, reject) => {
        if (!aiLive(job) || !aiHasKey()) return reject(new Error('请先启用助手并配置 API Key。'));
        const signal = job.controller.signal;
        const abort = () => {
            try { chrome.runtime.sendMessage({ type: 'pickcat-ai-cancel', payload: { id: job.id } }); } catch {}
            reject(new Error('已停止'));
        };
        signal.addEventListener('abort', abort, { once: true });
        chrome.runtime.sendMessage({
            type: 'pickcat-ai',
            payload: {
                id: job.id, feature: options.feature || job.kind,
                base: aiCfg.base, key: aiCfg.key, model: aiEffectiveModel(), messages,
                maxTokens: options.maxTokens, temperature: options.temperature
            }
        }, res => {
            signal.removeEventListener('abort', abort);
            const error = chrome.runtime.lastError?.message;
            if (error || !res?.ok) reject(new Error(error || res?.error || '接口没有返回内容'));
            else resolve(res);
        });
    });
}

async function aiCopy(text) {
    try {
        await navigator.clipboard.writeText(text);
        pageToast('已复制。', { tone: 'ok' });
    } catch {
        pageToast('剪贴板不可用，请选中文字手动复制。', { tone: 'warn' });
    }
}
function aiWarning(result, editing) {
    const warnings = [];
    if (result.finish_reason === 'length') warnings.push('回答已截断，请分段处理。');
    else if (editing && result.finish_reason !== 'stop') warnings.push('无法确认回答完整，仅供预览和复制。');
    if (result.recorded === false) warnings.push('用量保存失败，请检查扩展存储空间。');
    return warnings.join(' ');
}
function aiPetBubble(role, text, meta = {}) {
    const message = { role, text, ...meta };
    aiChatLog.push(message);
    if (aiChatLog.length > 40) {
        const index = aiChatLog.findIndex(m => !m.pending);
        if (index >= 0) aiChatLog.splice(index, 1);
    }
    aiPetPaint(true);
    return message;
}

async function aiRunTask(kind, title, run) {
    if (aiJobs.has(kind)) return;
    if (!aiHasKey()) return aiPetBubble('err', '请在 AI 设置中启用助手并填写 API Key。');
    if (kind === 'summary' || kind === 'polish') linkSetResult('');
    const job = aiStartJob(kind);
    job.message = aiPetBubble('ai', '正在处理…', {
        title, pending: true, actions: [{ label: '停止', run: () => aiCancel(kind) }]
    });
    try {
        const message = await run(job);
        if (!aiLive(job)) return;
        const { text, usage, note, warning, actions = [], plain, turn } = message;
        Object.assign(job.message, {
            text, usage, note, warning, plain, turn, pending: false,
            actions: [{ label: '复制', run: () => aiCopy(text) }, ...actions]
        });
    } catch (error) {
        if (aiLive(job)) Object.assign(job.message, {
            role: 'err', text: error.message || '请求失败，请重试。', pending: false, actions: []
        });
    } finally {
        if (aiJobs.get(kind) === job) {
            aiJobs.delete(kind);
            aiPetPaint();
        }
    }
}

function aiClearChat() {
    aiCancelAll();
    aiChatLog = [];
    linkSetResult('');
    aiPetPaint();
}

/* ---------------- 角色与全高抽屉 ---------------- */
function aiPetBuild() {
    if (aiPetHost?.isConnected) return aiPetRoot;
    if (!document.body) return null;
    const host = document.createElement('div');
    host.id = 'pickcat-pet-host';
    const root = host.attachShadow({ mode: 'open' });
    PickcatAssistantUI.build(root);
    document.body.appendChild(host);
    aiPetHost = host;
    aiPetRoot = root;
    syncShadowTheme();
    const el = id => root.getElementById(id);
    el('petBtn').onclick = () => aiPetOpenPanel('chat');
    el('petClose').onclick = aiPetClose;
    el('petSettings').onclick = () => openSettingsEntry('ai');
    el('petList').onclick = e => {
        if (e.target.closest('[data-settings]')) openSettingsEntry('ai');
    };
    root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => aiPetSwitchTab(b.dataset.tab));
    root.querySelectorAll('[data-days]').forEach(b => b.onclick = () => {
        aiUsageDays = Number(b.dataset.days);
        aiLoadUsage();
    });
    el('petClear').onclick = aiClearChat;
    el('petQuick').onclick = e => {
        const action = e.target.closest('[data-q]')?.dataset.q;
        if (action) aiQuick(action);
    };
    el('petSend').onclick = () => aiPetSend();
    el('petStop').onclick = () => aiCancel('chat');
    const input = el('petInput');
    input.onkeydown = e => {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        aiPetSend();
    };
    input.oninput = () => {
        input.style.height = 'auto';
        input.style.height = input.scrollHeight + 'px';
    };
    aiPetBindDrag(el('petBtn'));
    window.addEventListener('resize', aiPetOnResize);
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && aiPetOpen && !e.isComposing && !e.defaultPrevented) aiPetClose();
    });
    aiPetApplyLook();
    aiPetApplyPos();
    aiPetApplyImage();
    linkPaintPeer();
    return root;
}

function aiPetBindDrag(btn) {
    let sx, sy, offX, offY;
    let suppressClick = false;
    btn.addEventListener('click', ev => {
        if (suppressClick && ev.detail) ev.stopImmediatePropagation();
        suppressClick = false;
    }, true);
    btn.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0) return;
        const root = aiPetRoot && aiPetRoot.querySelector('.pet-root');
        if (!root) return;
        const r = root.getBoundingClientRect();
        aiDragState = { moved: false, id: ev.pointerId };
        suppressClick = false;
        sx = ev.clientX;
        sy = ev.clientY;
        offX = ev.clientX - r.left;
        offY = ev.clientY - r.top;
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
        suppressClick = true;
        const side = ev.clientX < window.innerWidth / 2 ? 'left' : 'right';
        const ratio = (ev.clientY - offY) / Math.max(1, window.innerHeight);
        aiPetPlace(side, ratio);
        try { chrome.storage.local.set({ [AI_PET_POS_KEY]: { side, ratio: aiPetRatio } }); } catch {}
    });

    btn.addEventListener('pointercancel', function () {
        aiDragState = null;
        aiPetOnResize();
        btn.style.cursor = 'grab';
    });
}

function aiPetPlace(side, ratio) {
    if (!aiPetRoot) return;
    const root = aiPetRoot.querySelector('.pet-root');
    if (!root) return;
    const edge = aiCfg.petSide === 'auto' ? side : aiCfg.petSide;
    const left = edge === 'left';
    aiPetRatio = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0.6;
    root.dataset.side = left ? 'left' : 'right';
    const maxTop = Math.max(0, window.innerHeight - aiCfg.petSize);
    root.style.top = Math.min(maxTop, Math.round(aiPetRatio * window.innerHeight)) + 'px';
    root.style.left = left ? '-12px' : 'auto';
    root.style.right = left ? 'auto' : '-12px';
    aiPetRoot.getElementById('petPanel').classList.toggle('panel-left', left);
    aiPetSetFlip();
}

function aiPetApplyPos() {
    if (!aiPetRoot) return;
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
    aiPetPlace(root.dataset.side, aiPetRatio);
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

function aiPetHop() {
    if (!aiPetRoot) return;
    const root = aiPetRoot.querySelector('.pet-root');
    if (!root) return;
    root.classList.remove('hop');
    void root.offsetWidth;
    root.classList.add('hop');
    setTimeout(function () { root.classList.remove('hop'); }, 700);
}

function aiPetOnResize() {
    if (aiPetRoot) aiPetPlace(aiPetRoot.getElementById('petRoot').dataset.side, aiPetRatio);
}

function aiPetOpenPanel(tab = 'chat', automatic = false) {
    if (!aiPetBuild()) return;
    if (!automatic) window.PC?.closePanel();
    hidePageToast();
    aiPetOpen = true;
    const panel = aiPetRoot.getElementById('petPanel');
    panel.inert = false;
    panel.classList.add('open');
    aiPetRoot.getElementById('petRoot').hidden = true;
    syncShadowTheme();
    aiPetSwitchTab(tab);
    if (!automatic) {
        const focus = tab === 'chat' && aiHasKey() ? 'petInput' : 'petClose';
        aiPetRoot.getElementById(focus).focus({ preventScroll: true });
    }
}
function aiPetClose() {
    aiPetOpen = false;
    clearTimeout(aiUsageTimer);
    if (!aiPetRoot) return;
    const panel = aiPetRoot.getElementById('petPanel');
    aiPetRoot.getElementById('petNotice').hidden = true;
    panel.inert = true;
    panel.classList.remove('open');
    aiPetRoot.getElementById('petRoot').hidden = !aiCfg.enabled || !aiCfg.petOn;
}
function aiPetSwitchTab(tab) {
    aiTabName = tab;
    const usage = tab === 'usage';
    aiPetRoot.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    aiPetRoot.getElementById('petChatWrap').hidden = usage;
    aiPetRoot.getElementById('petStatWrap').hidden = !usage;
    clearTimeout(aiUsageTimer);
    if (usage) aiLoadUsage();
    else {
        aiPetRefreshQuick();
        aiPetPaint();
    }
}
let aiUsageRead = 0;
function aiLoadUsage() {
    const read = ++aiUsageRead;
    chrome.storage.local.get([PickcatUsage.key], res => {
        const error = chrome.runtime.lastError;
        if (read !== aiUsageRead || !aiPetOpen || aiTabName !== 'usage') return;
        if (error) {
            aiPetRoot.getElementById('petStat').textContent = '读取用量失败，请重新打开用量页。';
            return;
        }
        PickcatAssistantUI.dashboard(aiPetRoot, res[PickcatUsage.key], aiUsageDays);
        clearTimeout(aiUsageTimer);
        const midnight = new Date();
        midnight.setHours(24, 0, 0, 0);
        aiUsageTimer = setTimeout(aiLoadUsage, Math.max(1000, midnight - Date.now()));
    });
}
function aiPetPaint(scroll = false) {
    if (!aiPetRoot) return;
    const el = id => aiPetRoot.getElementById(id);
    const busy = aiJobs.has('chat');
    const ready = aiHasKey();
    el('petModel').textContent = aiEffectiveModel();
    el('petInput').disabled = !ready;
    el('petSend').disabled = !ready;
    el('petSend').hidden = busy;
    el('petStop').hidden = !busy;
    el('petClear').disabled = !aiChatLog.length;
    el('petQuick').hidden = !ready;
    const list = el('petList');
    const end = scroll || list.scrollHeight - list.scrollTop - list.clientHeight < 36;
    const top = list.scrollTop;
    if (!aiChatLog.length) list.innerHTML = PickcatAssistantUI.welcome(ready);
    else list.replaceChildren(...aiChatLog.map(PickcatAssistantUI.message));
    list.scrollTop = end ? list.scrollHeight : top;
}

function aiPetMount() {
    if (!aiPetRoot && (!aiCfg.enabled || !aiCfg.petOn)) return;
    if (!aiPetBuild()) return;
    aiPetRoot.getElementById('petRoot').hidden = !aiCfg.enabled || !aiCfg.petOn || aiPetOpen;
    aiPetApplyLook();
    aiPetApplyImage();
    aiPetPaint();
}

function aiFullTextEl() {
    const list = ['textarea#post-content', 'textarea[name="content"]', '.ProseMirror', '.pcr-editor', '[contenteditable="true"]'];
    for (const selector of list) {
        for (const el of document.querySelectorAll(selector)) {
            if (el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') return el;
        }
    }
    return null;
}

function aiReadText(el) {
    return el ? (el.tagName === 'TEXTAREA' ? el.value : el.innerText || '') : '';
}

function aiAreaWritable(el, page, before) {
    return el?.isConnected && el.tagName === 'TEXTAREA' && !el.readOnly && !el.disabled &&
        location.href === page && el.value === before;
}
function aiApplyText(el, text) {
    if (el.maxLength >= 0 && text.length > el.maxLength) {
        pageToast('超过输入框字数限制，未替换。', { tone: 'warn' });
        return false;
    }
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
}

function aiWriteArticle(snapshot, next, message) {
    const { el, before, page, version } = snapshot;
    next = next.replace(/\r\n?/g, '\n');
    if (el !== aiFullTextEl() || version !== aiContextVersion || !aiAreaWritable(el, page, before)) {
        pageToast('原稿或页面已变化，请重新润色。', { tone: 'warn' });
        return;
    }
    if (!aiApplyText(el, next)) return;
    const restore = () => {
        if (version !== aiContextVersion || el !== aiFullTextEl() || !aiAreaWritable(el, page, next)) {
            pageToast('替换后正文有改动，请复制原稿再对照。', { tone: 'warn' });
            return;
        }
        if (!aiApplyText(el, before)) return;
        message.actions = message.actions.slice(0, 1);
        message.note = '已恢复替换前的原稿';
        aiPetPaint();
    };
    message.note = '已替换全文。清空对话或离开前请检查原稿。';
    message.actions = [message.actions[0], { label: '恢复原稿', pri: true, run: restore },
        { label: '复制原稿', run: () => aiCopy(before) }];
    aiPetPaint();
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
    quick.querySelector('[data-q="sum"]').textContent = aiPostId() ? '总结本帖' : '总结本页';
}

async function aiQuick(action) {
    if (action === 'peer') {
        try {
            await linkApiSend('ai.open', { mode: 'writer' }, 8000);
            linkApiShowMsg('已请求打开 PickScribe 写作助手。', true);
        } catch (e) { linkApiShowMsg(linkApiErrText(e), false); }
        return;
    }
    if (action === 'sum') return aiRunSummary(aiPostId(), true);
    const el = aiFullTextEl();
    const full = aiReadText(el);
    if (!full.trim()) return aiPetBubble('err', '未找到正文，请先在编辑页输入内容。');
    if (full.length > 12000) return aiPetBubble('err', '正文超过 12000 字，请分段处理。');
    const snapshot = { el, before: full, page: location.href, version: aiContextVersion };
    const isMd = action === 'md';
    return aiRunTask(isMd ? 'markdown' : 'polish', isMd ? 'Markdown 检查' : '全文润色', async job => {
        const sys = isMd
            ? '你是 Markdown 校对员。检查下面全文的 Markdown 语法与排版问题：标题层级、列表与缩进、代码块闭合、链接与图片语法、多余空行等。只列出问题清单（每条一行，指出位置与原写法），不要重写全文，不要输出代码块。'
            : '你是中文写作编辑。在不改变原意、不改变 Markdown 结构的前提下润色下面全文：修掉病句与错别字、把啰嗦的表达收紧。只输出润色后的完整全文，不要任何解释、不要加代码块。';
        const r = await aiRequest(job, [
            { role: 'system', content: sys },
            { role: 'user', content: full }
        ], { temperature: isMd ? 0.2 : 0.45, maxTokens: 2400 });
        const actions = [];
        let warning = aiWarning(r, true);
        if (aiLive(job) && !isMd && r.finish_reason === 'stop') {
            if (el !== aiFullTextEl() || aiReadText(el) !== full) {
                warning += ' 原稿已变化，请重新润色。';
            } else if (el.tagName !== 'TEXTAREA' || el.readOnly || el.disabled) {
                warning += ' 为保留原有排版和图片，此处仅提供复制。';
            } else {
                linkSetResult(r.text);
                actions.push({ label: '替换全文', pri: true, run: () => aiWriteArticle(snapshot, r.text, job.message) });
            }
        }
        return { text: r.text, usage: r.usage, warning, actions, plain: !isMd };
    });
}

function aiPetSend(retry) {
    if (!aiPetRoot || aiJobs.has('chat') || !aiHasKey()) return;
    const input = aiPetRoot.getElementById('petInput');
    const question = retry || input.value.trim();
    if (!question) return;
    if (!retry) {
        input.value = '';
        input.style.height = '';
    }
    // 只携带当前页面最近的完整问答，不发送其他页面原文、状态或错误提示。
    const history = [];
    let remaining = 6000;
    for (const msg of aiChatLog.slice().reverse()) {
        if (!msg.turn || msg.turn.page !== location.href || msg.turn.version !== aiContextVersion) continue;
        if (retry && msg.turn.question === question) continue;
        remaining -= msg.turn.question.length + msg.text.length;
        if (remaining < 0 || history.length >= 8) break;
        history.unshift({ role: 'user', content: msg.turn.question }, { role: 'assistant', content: msg.text });
    }
    aiPetBubble('me', question);
    return aiRunTask('chat', 'AI 助手', async job => {
        const res = await aiRequest(job, [
            { role: 'system', content: aiSystemPrompt() },
            ...history,
            { role: 'user', content: '当前页面内容如下：\n\n' + aiPageContext(6000) + '\n\n我的问题：' + question }
        ], { maxTokens: 900 });
        return {
            text: res.text, usage: res.usage, warning: aiWarning(res),
            turn: res.finish_reason === 'length' ? null : { question, page: job.page, version: aiContextVersion },
            actions: [{ label: '重新生成', run: () => {
                if (job.page === location.href) aiPetSend(question);
                else pageToast('页面已变化，请重新提问。');
            } }]
        };
    });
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

/* PickScribe 等富文本编辑器自带一条选区浮条 .pcr-float（加粗/斜体/…），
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
        b.style.cssText = 'width:auto;padding:0 8px;font-size:12px;';
        b.addEventListener('mousedown', function (e) { e.preventDefault(); });
        b.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            aiEditRun(mode);
        });
        wrap.appendChild(b);
    });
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
        '<style>', PickcatAssistantUI.tokens,
        `
        .bar,.box { position: fixed; pointer-events: auto; font: 13px/1.6 system-ui, -apple-system, sans-serif;
            color: var(--text-main); background: var(--bg-glass); border: 1px solid var(--border);
            border-radius: var(--radius-card); box-shadow: var(--float-shadow); }
        .bar { gap: 4px; padding: 4px; }
        .bar button,.rf button { padding: 8px 12px; border-radius: var(--radius-ctl); }
        .bar button:hover,.rf button:hover { background: var(--bg-card); }
        .box { width: min(420px, 92vw); max-height: 52dvh; overflow: auto; padding: 16px; }
        .rd { font-size: 12px; color: var(--text-muted); margin-bottom: 8px; }
        .rt { overflow-wrap: anywhere; white-space: pre-wrap; }
        .rf { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; margin-top: 12px; }
        .rf button { font-size: 12px; border: 1px solid var(--border-ctl); }
        .rf button.pri { background: var(--primary); border-color: var(--primary); color: var(--on-primary); }
        .box.err .rt { color: var(--danger); }
        </style>`,
        '<div class="bar" id="bar" style="display:none">',
        '<button data-m="polish">润色</button><button data-m="fix">纠错</button>',
        '</div>',
        '<div class="box" id="box" style="display:none"></div>'
    ].join('');
    if (document.body) document.body.appendChild(aiEditHost);
    syncShadowTheme();
    sh.getElementById('box').addEventListener('mousedown', e => {
        if (e.target.closest('button')) e.preventDefault();
    });
    sh.getElementById('bar').addEventListener('mousedown', function (e) { e.preventDefault(); });
    sh.getElementById('bar').addEventListener('click', function (e) {
        const b = e.target && e.target.closest ? e.target.closest('button') : null;
        if (b && b.getAttribute('data-m')) aiEditRun(b.getAttribute('data-m'));
    });
    return aiEditHost;
}

function aiEditHide() {
    clearTimeout(aiEditTimer);
    aiEditState = null;
    if (aiEditBusy) {
        aiCancel('edit');
        aiEditBusy = false;
        aiEditPaintBusy(false);
    }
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
        box.className = 'box';
        box.innerHTML = '<div class="rd">正在处理…</div><div class="rt"><i></i></div>';
        box.style.display = 'block';
        aiEditPlaceBox();
    }
}

function aiEditResult(mode, text, result) {
    const st = aiEditState;
    if (!st) return;
    if (!aiEditHost) return;
    const sh = aiEditHost.shadowRoot;
    const box = sh.getElementById('box');
    const bar = sh.getElementById('bar');
    const m = AI_EDIT_MODES[mode];
    const failed = !result;
    const canApply = !failed && m.apply && result.finish_reason === 'stop' && (st.isArea ||
        (st.range.startContainer === st.range.endContainer && st.range.startContainer.nodeType === Node.TEXT_NODE));
    box.className = failed ? 'box err' : 'box';
    const useTxt = failed ? '' : '　' + PickcatAssistantUI.usageText(result.usage) + ' ' +
        (aiWarning(result, true) || (m.apply && !canApply ? '选区跨越格式边界，仅可复制。' : ''));
    box.replaceChildren();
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
    addBtn('关闭', '', aiEditHide);
    if (!failed) {
        addBtn('复制', '', () => aiCopy(text));
        if (canApply) addBtn('替换选中', 'pri', () => aiEditReplace(st, text));
    }
    box.style.display = 'block';
    bar.style.display = 'none';
    aiEditPlaceBox();
}

function aiEditPlaceBox() {
    if (!aiEditState || !aiEditHost) return;
    const box = aiEditHost.shadowRoot.getElementById('box');
    const r = aiEditAnchorRect(aiEditState.el);
    const clamp = (x, max) => Math.max(8, Math.min(Math.round(x), max - 8));
    const left = clamp(r.left, innerWidth - box.offsetWidth);
    const below = r.bottom + 8;
    const top = below + box.offsetHeight > innerHeight - 8 ? r.top - 8 - box.offsetHeight : below;
    box.style.left = left + 'px';
    box.style.top = clamp(top, innerHeight - box.offsetHeight) + 'px';
}
function aiSameSelection(st) {
    if (!st || !st.el.isConnected || st.page !== location.href) return false;
    const el = st.el;
    if (st.isArea) {
        return aiAreaWritable(el, st.page, st.before) && el.selectionStart === st.start && el.selectionEnd === st.end;
    }
    const sel = window.getSelection();
    if (!sel?.rangeCount || !el.contains(sel.anchorNode) || !el.contains(sel.focusNode)) return false;
    const live = sel.getRangeAt(0);
    return sel.toString() === st.raw && live.startContainer === st.range.startContainer &&
        live.endContainer === st.range.endContainer && live.startOffset === st.range.startOffset &&
        live.endOffset === st.range.endOffset;
}
function aiEditReplace(st, text) {
    if (st !== aiEditState || !aiSameSelection(st)) {
        pageToast('选区已变化，请重新选择。', { tone: 'warn' });
        return;
    }
    text = text.replace(/\r\n?/g, '\n');
    const replacement = st.raw.match(/^\s*/)[0] + text.trim() + st.raw.match(/\s*$/)[0];
    const el = st.el;
    if (st.isArea) {
        const next = st.before.slice(0, st.start) + replacement + st.before.slice(st.end);
        if (!aiApplyText(el, next)) return;
        el.focus();
        el.setSelectionRange(st.start + replacement.length, st.start + replacement.length);
    } else {
        // 只改一个文本节点内的选区，绝不跨图片、标签或段落删除内容。
        const range = st.range;
        if (range.startContainer !== range.endContainer || range.startContainer.nodeType !== Node.TEXT_NODE) return;
        range.startContainer.replaceData(range.startOffset, range.endOffset - range.startOffset, replacement);
        el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertReplacementText', data: replacement }));
    }
    aiEditHide();
    pageToast('已替换选中的文字。', { tone: 'ok' });
}

async function aiEditRun(mode) {
    const m = AI_EDIT_MODES[mode];
    const st = aiEditState;
    if (!m || !aiHasKey() || !aiSameSelection(st) || aiEditBusy) return;
    clearTimeout(aiEditTimer);
    const job = aiStartJob('edit');
    aiEditBusy = true;
    aiEditPaintBusy(true);
    try {
        const result = await aiRequest(job, [
            { role: 'system', content: m.sys },
            { role: 'user', content: st.text }
        ], { feature: mode === 'md' ? 'markdown' : mode === 'fix' ? 'correction' : 'selection',
            temperature: mode === 'md' ? 0.2 : 0.5, maxTokens: 1200 });
        if (!aiLive(job) || st !== aiEditState) return;
        if (!aiSameSelection(st)) { aiEditHide(); return; }
        aiEditResult(mode, result.text, result);
    } catch (err) {
        if (aiLive(job) && st === aiEditState) aiEditResult(mode, err.message, null);
    } finally {
        if (aiJobs.get('edit') === job) {
            aiJobs.delete('edit');
            aiEditBusy = false;
            aiEditPaintBusy(false);
        }
    }
}

function aiEditCapture() {
    clearTimeout(aiEditTimer);
    aiEditTimer = setTimeout(function () {
        try {
            if (!aiCfg.editor || !aiCfg.enabled || !aiHasKey()) { aiEditHide(); return; }
            if (aiSameSelection(aiEditState)) return;
            const el = aiEditTarget();
            aiEditHide();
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
            if (text.length > 4000 || text.trim().length < 2 || (range && !el.contains(range.commonAncestorContainer))) return;
            aiEditState = { el, isArea, start, end, range, text: text.trim(), raw: text,
                page: location.href, before: isArea ? el.value : null, rect: aiEditAnchorRect(el) };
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
    const reposition = () => {
        if (!aiEditState) return;
        aiEditState.rect = aiEditAnchorRect(aiEditState.el);
        const box = aiEditHost.shadowRoot.getElementById('box');
        if (box.style.display === 'block') aiEditPlaceBox();
        else aiEditShowBar();
    };
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
}

function aiApplyCfg(next) {
    aiSyncConfig(next);
    chrome.storage.local.set({ [AI_CFG_KEY]: aiCfg });
}

/* ---------------- 帖子总结 ---------------- */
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

let aiLastAutoPost = '';
let aiRouteTimer = null;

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
    try {
        localStorage.removeItem(AI_SUM_CACHE_KEY);
        pageToast('已清空本机的帖子总结缓存。', { tone: 'ok' });
    } catch {
        pageToast('无法清空总结缓存，请检查站点存储权限。', { tone: 'warn' });
    }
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
    return aiVisibleText(root, 9000);
}

/* 正文双来源：装了 PickScribe 就优先用它解析好的 Markdown，失败静默回落 DOM */
function aiPeerReady() {
    return aiCfg.preferPeer !== false && linkApi.ready && linkApiHas('post.context') && linkApiPermOk('readPost');
}

async function aiContentFromPeer(job) {
    const data = await linkApiSend('post.context', { fields: ['id', 'title', 'body'] }, 70000, () => aiLive(job));
    if (data.id && String(data.id) !== aiPostId()) throw new Error('帖子已切换');
    const body = String((data && data.body) || '').trim();
    if (!body) throw { code: 'EMPTY_POST', message: '对方没给正文' };
    return { text: body.slice(0, 9000), title: String((data && data.title) || '') };
}

async function aiResolveContent(job) {
    if (aiPeerReady()) {
        try {
            const got = await aiContentFromPeer(job);
            if (got.text && got.text.length > 120) return { text: got.text, source: 'pickscribe' };
        } catch (e) {
            /* 拒绝 / 超时 / 权限关掉都静默回落，不打扰用户 */
        }
    }
    await aiWaitFor(() => !aiLive(job) || !!aiPostContent(), 8000);
    return { text: aiPostContent(), source: 'page' };
}

async function aiRunSummary(postId, force) {
    const automatic = !force;
    if (postId !== aiPostId() || !aiHasKey() || (automatic && !aiCfg.autosum) || aiJobs.has('summary')) return;
    if (automatic && aiCfg.petOn && !aiPetOpen && !window.PC?.getPanel()?.isOpen()) {
        aiPetHop();
        aiPetOpenPanel('chat', true);
    }
    const cached = automatic && postId && aiSumCacheGet(postId);
    const again = { label: '重新总结', run: () => {
        if (postId === aiPostId()) aiRunSummary(postId, true);
        else pageToast('帖子已切换，请总结当前页面。');
    } };
    if (cached) {
        linkSetResult(cached);
        aiPetBubble('ai', cached, { title: '帖子总结', note: '来自缓存', actions: [
            { label: '复制', run: () => aiCopy(cached) }, again
        ] });
        return;
    }
    return aiRunTask('summary', postId ? '帖子总结' : '页面总结', async job => {
        const got = postId ? await aiResolveContent(job) : { text: aiPageContext(9000), source: 'page' };
        if (!aiLive(job) || postId !== aiPostId()) throw new Error('已切换页面。');
        if (!got.text) throw new Error('未读到正文，请等页面加载后重试。');
        const result = await aiRequest(job, [
            { role: 'system', content: String(aiCfg.sumSystem || '').trim() || AI_SUM_SYSTEM },
            { role: 'user', content: aiSumPrompt(got.text) }
        ], { maxTokens: 900, temperature: 0.25, feature: automatic ? 'auto' : 'summary' });
        if (aiLive(job) && postId === aiPostId() && result.finish_reason === 'stop') {
            linkSetResult(result.text);
            if (postId) aiSumCacheSet(postId, result.text);
        }
        return {
            text: result.text, usage: result.usage, warning: aiWarning(result), actions: [again],
            note: got.source === 'pickscribe' ? '正文来自 PickScribe' : '正文来自当前页面'
        };
    });
}

let aiAutoTimer;
function aiRouteCheck() {
    if (aiCurrentUrl !== location.href) {
        aiCurrentUrl = location.href;
        aiContextVersion++;
        aiCancelAll();
        linkInvalidate();
        linkApiPaint();
        aiPetRefreshQuick();
        aiLastAutoPost = '';
    }
    const id = aiPostId();
    if (!id || id === aiLastAutoPost || !aiHasKey() || !aiCfg.autosum) return;
    aiLastAutoPost = id;
    clearTimeout(aiAutoTimer);
    aiAutoTimer = setTimeout(() => aiRunSummary(id, false), 600);
}

// 老浏览器没有 Navigation API 时，只在助手已启用时轮询 SPA 路由。
function aiSyncConfig(raw) {
    const prev = aiCfg;
    aiCfg = aiNormalizeCfg(raw);
    if (prev.enabled && !aiCfg.enabled) {
        aiClearChat();
        aiPetClose();
        if (aiPetRoot) aiPetRoot.getElementById('petInput').value = '';
    }
    if (!aiCfg.editor || !aiHasKey()) {
        aiCancel('edit');
        aiEditHide();
    }
    if (!aiHasKey() || !aiCfg.autosum) {
        clearTimeout(aiAutoTimer);
        aiLastAutoPost = '';
        if (prev.autosum && !aiCfg.autosum) aiCancel('summary');
    }
    if (prev.key && !aiCfg.key) aiCancelAll();
    aiPetMount();
    if (prev.petSide !== aiCfg.petSide) aiPetApplyPos();
    if (aiCfg.enabled && !aiRouteTimer && !window.navigation) aiRouteTimer = setInterval(aiRouteCheck, 800);
    if (!aiCfg.enabled && aiRouteTimer) {
        clearInterval(aiRouteTimer);
        aiRouteTimer = null;
    }
    aiRouteCheck();
}
function aiLoadConfig() {
    const legacyKey = 'pickcat_ws_data_ai-summary';
    chrome.storage.local.get([AI_CFG_KEY, legacyKey], res => {
        const legacy = res[legacyKey]?.settings;
        if (!res[AI_CFG_KEY] && (legacy?.apiKey || legacy?.baseUrl)) {
            const known = AI_MODELS.includes(legacy.model);
            aiApplyCfg({
                key: legacy.apiKey || '', base: legacy.baseUrl || AI_DEFAULT.base,
                model: known ? legacy.model : AI_DEFAULT.model, modelCustom: known ? '' : legacy.model || ''
            });
        } else aiSyncConfig(res[AI_CFG_KEY]);
    });
    window.navigation?.addEventListener('currententrychange', aiRouteCheck);
    window.addEventListener('popstate', aiRouteCheck);
}


startApp();

// 首次安装由后台打开欢迎页。这里仅保留从旧版本更新后的通知。
(function initVersionNotice() {
    const VER_KEY = 'pickcat_app_version';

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
            if (!aiPetOpen && !window.PC?.getPanel()?.isOpen()) pageToast(text, { ms: 9000 });
        } catch (e) { /* 面板还没建好就静默跳过 */ }
    }

    setTimeout(function () {
        const ver = currentVersion();
        if (!ver) return;
        try {
            chrome.storage.local.get([VER_KEY], function (res) {
                if (chrome.runtime.lastError) return;
                res = res || {};
                const prev = res[VER_KEY];
                if (prev && cmpVer(prev, ver) >= 0) return;
                if (prev) show('PICKCAT Plus 已更新到 v' + ver);

                try {
                    chrome.storage.local.set({ [VER_KEY]: ver });
                } catch (e) { /* 忽略 */ }
            });
        } catch (e) { /* 上下文失效，忽略 */ }
    }, 3000);
})();
