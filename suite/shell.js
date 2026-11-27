/* ============================================================
 * PICKCAT Plus · 主题套装 / 设计稿复刻版
 * shell.js —— 左侧 100px 导航栏 + 顶栏标题 + 滚动态顶栏
 * 只负责「外壳」，不改任何页面数据。
 * ============================================================ */
(function () {
    'use strict';

    const NS = window.__PICKCAT_SUITE__;
    if (!NS) return;

    /* 设计稿图标（组合 299.svg 左栏放大临摹） */
    const ICONS = {
        menu: '<path d="M4.5 7.2h15M4.5 12h15M4.5 16.8h15"/>',
        home: '<path d="M4.6 11.2 12 4.4l7.4 6.8V19.6h-5v-4.4h-4.8v4.4h-5Z"/>',
        works: '<rect x="3.6" y="5" width="11" height="6" rx="0.6"/><rect x="16.4" y="5" width="4" height="6" rx="0.6"/><rect x="3.6" y="13" width="4" height="6" rx="0.6"/><rect x="9.4" y="13" width="11" height="6" rx="0.6"/>',
        forum: '<path d="M7.2 7.6h9.6a4.6 4.6 0 0 1 4.5 5.6l-.5 2.7a2.5 2.5 0 0 1-4.3 1.2L14.6 15h-5.2l-1.9 2.1a2.5 2.5 0 0 1-4.3-1.2l-.5-2.7a4.6 4.6 0 0 1 4.5-5.6Z"/><path d="M8.7 10.3v3M7.2 11.8h3"/><path d="M15.4 10.4h.01M17.6 12.6h.01"/>',
        bell: '<path d="M6.4 14.6V10a5.6 5.6 0 0 1 11.2 0v4.6"/><path d="M4.8 14.6h14.4"/><path d="M10 18a2 2 0 0 0 4 0"/>',
        gear: '<circle cx="12" cy="12" r="3.1"/><path d="M19.2 13.5a7.4 7.4 0 0 0 0-3l1.9-1.4-1.8-3.2-2.3.9a7.6 7.6 0 0 0-2.6-1.5L14 3h-4l-.4 2.3a7.6 7.6 0 0 0-2.6 1.5l-2.3-.9-1.8 3.2 1.9 1.4a7.4 7.4 0 0 0 0 3l-1.9 1.4 1.8 3.2 2.3-.9a7.6 7.6 0 0 0 2.6 1.5L10 21h4l.4-2.3a7.6 7.6 0 0 0 2.6-1.5l2.3.9 1.8-3.2Z"/>'
    };

    function icon(name) {
        return '<svg class="pcs-ico" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
    }

    function item(route, iconName, label, href) {
        return '<a class="pcs-item" data-nav="' + route + '" href="' + href + '" title="' + label + '">' +
            icon(iconName) + '<span class="pcs-label">' + label + '</span></a>';
    }

    /* 顶栏标题（页面在路由时调用 NS.setHeadTitle） */
    NS.setHeadTitle = function (text) {
        const el = document.querySelector('header .pcs-head-title');
        if (el && el.textContent !== (text || '')) el.textContent = text || '';
    };

    const Shell = {
        mounted: false,
        rail: null,
        scrollEl: null,
        scrollBound: false,

        mount: function () {
            if (this.mounted || document.querySelector('.pcs-rail')) return;
            const self = this;

            const accountBtn = document.querySelector('header button[aria-label="打开账号菜单"]');
            const avatarImg = (accountBtn && accountBtn.querySelector('img')) ||
                document.querySelector('header img[src*="/avatars/"]') ||
                document.querySelector('header a[href^="/profile/"] img');
            const avatarSrc = (avatarImg && avatarImg.getAttribute('src')) || chrome.runtime.getURL('icons/icon128.png');

            /* 顶栏里补一个页面标题槽（logo 的姊妹位） */
            const header = document.querySelector('header');
            if (header && !header.querySelector('.pcs-head-title')) {
                const title = document.createElement('span');
                title.className = 'pcs-head-title';
                title.setAttribute('data-pickcat-suite', '');
                header.appendChild(title);
            }

            const rail = NS.el('aside', 'pcs-rail');
            rail.setAttribute('data-pickcat-suite', '');
            rail.setAttribute('aria-label', 'PICKCAT 导航');
            rail.innerHTML =
                '<button class="pcs-burger" type="button" aria-label="展开导航" aria-expanded="false">' + icon('menu') + '</button>' +
                '<nav class="pcs-nav">' +
                    item('home', 'home', '首页', '/') +
                    item('works', 'works', '作品', '/works') +
                    item('forum', 'forum', '论坛', '/forum') +
                '</nav>' +
                '<div class="pcs-fill"></div>' +
                '<button class="pcs-avatar" type="button" data-action="account" title="我的主页"><img alt="" src="' + avatarSrc + '"></button>' +
                '<button class="pcs-item" type="button" data-action="notify" title="通知">' + icon('bell') + '<span class="pcs-label">通知</span></button>' +
                '<button class="pcs-item" type="button" data-action="settings" title="PICKCAT 设置">' + icon('gear') + '<span class="pcs-label">设置</span></button>';

            document.body.appendChild(rail);
            this.rail = rail;
            this.mounted = true;

            const avatarBtn = rail.querySelector('.pcs-avatar');
            if (avatarBtn) {
                NS.api('/api/v1/session').then(function (session) {
                    const user = session && session.user;
                    if (!user) return;
                    const url = user.avatar && user.avatar.url;
                    if (url) avatarBtn.querySelector('img').src = url;
                    avatarBtn.setAttribute('data-profile', '/profile/' + user.id);
                    avatarBtn.setAttribute('title', (user.username || '我的') + '的主页');
                }).catch(function () { /* 未登录 */ });
            }

            rail.addEventListener('click', function (e) {
                const burger = e.target.closest('.pcs-burger');
                if (burger) {
                    const open = !rail.classList.contains('is-open');
                    rail.classList.toggle('is-open', open);
                    document.documentElement.classList.toggle('pickcat-suite-rail-open', open);
                    burger.setAttribute('aria-expanded', String(open));
                    burger.setAttribute('aria-label', open ? '收起导航' : '展开导航');
                    return;
                }

                const action = e.target.closest('[data-action]');
                if (action) {
                    if (action.dataset.action === 'notify') self.notify();
                    if (action.dataset.action === 'settings') self.openSettings();
                    if (action.dataset.action === 'account') {
                        const profile = action.getAttribute('data-profile');
                        if (profile) { NS.navigate(profile); return; }
                        const account = document.querySelector('header button[aria-label="打开账号菜单"]');
                        if (account) account.click();
                        else NS.navigate('/login');
                    }
                    return;
                }

                const link = e.target.closest('a[data-nav]');
                if (!link) return;
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                const href = link.getAttribute('href');
                if (!href || href.charAt(0) !== '/') return;
                e.preventDefault();
                NS.navigate(href);
            });

            NS.onRoute(function () {
                self.syncActive();
                self.bindScroll();
                self.onScroll();
            });
            this.syncActive();
            this.bindScroll();
        },

        /* 滚动超过 120px → 顶栏变 70px 白条（frame 9 / 10） */
        bindScroll: function () {
            if (this.scrollBound) return;
            const el = document.querySelector('.v3-scroll-body') || document.scrollingElement;
            if (!el) return;
            this.scrollEl = el;
            this.scrollBound = true;
            const self = this;
            let last = -1;
            el.addEventListener('scroll', function () {
                const top = el.scrollTop;
                if (top !== last) {
                    last = top;
                    self.onScroll();
                }
            }, { passive: true });
            window.addEventListener('scroll', function () { self.onScroll(); }, { passive: true });
        },

        onScroll: function () {
            const el = this.scrollEl;
            const top = el ? el.scrollTop : (window.scrollY || document.documentElement.scrollTop || 0);
            document.documentElement.classList.toggle('pickcat-suite-scrolled', top > 120);
        },

        syncActive: function () {
            if (!this.rail) return;
            const path = location.pathname;
            let active = 'home';
            if (path.indexOf('/works') === 0) active = 'works';
            else if (path.indexOf('/forum') === 0) active = 'forum';
            NS.qsa('[data-nav]', this.rail).forEach(function (link) {
                const on = link.getAttribute('data-nav') === active;
                link.classList.toggle('is-active', on);
                if (on) link.setAttribute('aria-current', 'page');
                else link.removeAttribute('aria-current');
            });
        },

        notify: function () {
            const btn = document.querySelector('header a[aria-label="消息中心"], header button[aria-label*="通知"], header [aria-label*="通知"]');
            if (btn) { btn.click(); return; }
            NS.toast('没有找到通知入口');
        },

        openSettings: function () {
            const host = document.getElementById('pickcat-settings-host');
            const root = host && host.shadowRoot;
            if (!root) { NS.toast('设置面板还在加载，请稍后再试'); return; }
            const panel = root.getElementById('settings-panel');
            const zone = root.getElementById('hover-zone');
            if (!panel) { NS.toast('设置面板还在加载，请稍后再试'); return; }
            if (panel.classList.contains('open')) {
                panel.classList.remove('open');
                if (zone) zone.style.display = 'flex';
                return;
            }
            panel.classList.add('open');
            if (zone) zone.style.display = 'none';
        },

        unmount: function () {
            if (this.rail) this.rail.remove();
            this.rail = null;
            this.mounted = false;
            document.documentElement.classList.remove('pickcat-suite-rail-open', 'pickcat-suite-scrolled');
        }
    };

    NS.shell = Shell;
})();
