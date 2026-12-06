/* 主世界桥（world: "MAIN"）
 *
 * 为什么需要它：content script 跑在隔离世界，看不到页面 JS 挂在 DOM 上的扩展属性，
 * 所以 `document.getElementById('__nuxt').__vue_app__` 在 content.js 里永远是 undefined。
 * 站点的明暗状态由 @nuxtjs/color-mode 的 `$colorMode` 持有，只有主世界能碰它。
 *
 * 协议（都用 window.postMessage，单向请求 + 单向回执）：
 *   收到 { __pickcatTheme: 1, id, want: 'dark'|'light' } → 设 $colorMode.preference
 *   回   { __pickcatThemeReply: 1, id, ok: true|false, value }
 */
(function () {
    'use strict';
    if (window.__pickcatThemeBridge) return;
    window.__pickcatThemeBridge = true;

    function findColorMode() {
        var ids = ['__nuxt', '__next'];
        for (var i = 0; i < ids.length; i++) {
            var el = document.getElementById(ids[i]);
            var app = el && el.__vue_app__;
            var cm = app && app.config && app.config.globalProperties && app.config.globalProperties.$colorMode;
            if (cm && typeof cm.preference !== 'undefined') return cm;
        }
        return null;
    }

    /* 站点可能还没挂载完，按 200ms 间隔找最多 5 秒 */
    function whenColorMode(cb) {
        var cm = findColorMode();
        if (cm) { cb(cm); return; }
        var tries = 0;
        var timer = setInterval(function () {
            tries += 1;
            cm = findColorMode();
            if (cm || tries > 25) {
                clearInterval(timer);
                cb(cm || null);
            }
        }, 200);
    }

    window.addEventListener('message', function (ev) {
        if (ev.source && ev.source !== window) return;
        var d = ev.data;
        if (!d || d.__pickcatTheme !== 1 || !d.id) return;

        whenColorMode(function (cm) {
            var reply = { __pickcatThemeReply: 1, id: d.id, ok: false };
            if (!cm) {
                window.postMessage(reply, '*');
                return;
            }
            try {
                cm.preference = d.want === 'dark' ? 'dark' : 'light';
                reply.ok = true;
                reply.value = cm.value;
            } catch (e) {
                reply.ok = false;
            }
            window.postMessage(reply, '*');
        });
    }, false);
})();
