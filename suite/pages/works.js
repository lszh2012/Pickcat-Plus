/* ============================================================
 * PICKCAT Plus · 主题套装 / 设计稿复刻版
 * pages/works.js —— 作品页（frame 2 / 10）
 * 我的收藏 + 推荐位 · 作品分类 + 创作活动推荐
 * ============================================================ */
(function () {
    'use strict';

    const NS = window.__PICKCAT_SUITE__;
    if (!NS) return;
    if (!NS.pages) return;

    const ICONS = {
        eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
        heart: '<path d="M20.8 5.8a5 5 0 0 0-7.1 0L12 7.5l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.1a5 5 0 0 0 0-7.1Z"/>',
        arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
        refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/>'
    };

    function icon(name, cls) {
        return '<svg class="' + (cls || 'pcs-ico') + '" viewBox="0 0 24 24" fill="none" ' +
            'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            (ICONS[name] || '') + '</svg>';
    }

    function coverOf(work) {
        return work.screenshotCoverUrl || work.preview || NS.extURL('icons/icon128.png');
    }

    function cleanText(text) {
        return String(text == null ? '' : text)
            .replace(/\[emoji:[^\]]*$/, '')
            .replace(/\[emoji:[^\]]+\]/g, '')
            .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
            .replace(/https?:\/\/\S+/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function workCardHtml(work, big) {
        const desc = cleanText(work.description) || ((work.author && work.author.username) ? '来自 ' + work.author.username : '');
        return '<a class="pcs-work' + (big ? ' is-big' : '') + '" href="/works/' + NS.esc(work.id) + '" data-suite-link>' +
            '<span class="pcs-work-cover">' +
            '<img class="pcs-work-img" src="' + NS.esc(coverOf(work)) + '" alt="" loading="lazy">' +
            '<span class="pcs-work-shade"></span>' +
            '<span class="pcs-work-stats">' +
            '<span class="pcs-stat">' + icon('eye') + NS.fmtNum(work.viewCount) + '</span>' +
            '<span class="pcs-stat">' + icon('heart') + NS.fmtNum(work.likeCount) + '</span>' +
            '</span>' +
            '<span class="pcs-work-avatars">' +
            '<img src="' + NS.esc(NS.avatarOf(work.author)) + '" alt="" loading="lazy">' +
            '</span>' +
            '<span class="pcs-work-title">' + NS.esc(work.workName || '未命名作品') + '</span>' +
            '</span>' +
            (big ? '' : '<span class="pcs-work-desc">' + NS.esc(desc) + '</span>') +
            '</a>';
    }

    function mount(main) {
        const node = NS.pageMount(main, 'works');
        const state = {
            featured: [],
            recommended: [],
            cursor: null,
            type: (new URLSearchParams(location.search).get('type') || '').toUpperCase()
        };

        function secrow(label, rightHtml) {
            return '<div class="pcs-secrow"><span class="pcs-seclabel">' + NS.esc(label) + '</span>' +
                (rightHtml || '') + '</div>';
        }

        function shellHtml() {
            const fav = state.featured.length ? state.featured : state.recommended;
            const favCards = fav.slice(0, 7).map(function (w) { return workCardHtml(w); }).join('');
            const reco = state.recommended.slice(0, 3);
            const recoBig = reco[0] ? workCardHtml(reco[0], true) : '';
            const recoSmall = reco.slice(1, 3).map(function (w) { return workCardHtml(w); }).join('');
            const cats = ['指如疾风！势如闪电', '文化艺术展览馆', '', '', '时下热门', '最近更新', '', ''];
            const catCards = cats.map(function (name) {
                if (!name) return '<span class="pcs-cat-card" aria-hidden="true"></span>';
                return '<a class="pcs-cat-card" href="/works" data-suite-link>' +
                    '<span class="pcs-cat-name">' + NS.esc(name) + '</span>' +
                    icon('arrow') + '</a>';
            }).join('');
            const acts = state.featured.slice(7, 10);
            const actBig = acts[0] ? workCardHtml(acts[0], true) : '';
            const actSmall = acts.slice(1, 3).map(function (w) { return workCardHtml(w); }).join('');

            return '<div class="pcs-works">' +
                '<div class="pcs-works-top">' +
                '<section>' +
                secrow('我的收藏', '<button class="pcs-seclink" type="button" data-manage>管理</button>') +
                '<div class="pcs-fav-grid">' +
                favCards +
                '<a class="pcs-more-tile" href="/works" data-suite-link><span>更多</span>' + icon('arrow') + '</a>' +
                '</div>' +
                '</section>' +
                '<section>' +
                secrow('根据你常玩的 “' + (state.type || '全部类型') + '” 推荐',
                    '<button class="pcs-seclink" type="button" data-refresh title="换一批">' + icon('refresh') + '</button>') +
                '<div class="pcs-reco">' + recoBig + recoSmall + '</div>' +
                '</section>' +
                '</div>' +
                '<div class="pcs-works-bottom">' +
                '<section>' +
                secrow('作品分类') +
                '<div class="pcs-cat-grid">' + catCards + '</div>' +
                '</section>' +
                '<section>' +
                secrow('创作活动推荐', '<a class="pcs-seclink" href="/forum" data-suite-link>中秋赏月</a>') +
                '<div class="pcs-reco">' + actBig + actSmall + '</div>' +
                '</section>' +
                '</div>' +
                '</div>';
        }

        function render() {
            node.innerHTML = shellHtml();
        }

        async function load() {
            node.innerHTML = '<div class="pcs-works"><div class="pcs-works-top">' +
                '<section><div class="pcs-fav-grid">' +
                '<div class="pcs-work pcs-skeleton" style="height:170px"></div>' +
                '<div class="pcs-work pcs-skeleton" style="height:170px"></div>' +
                '<div class="pcs-work pcs-skeleton" style="height:170px"></div>' +
                '<div class="pcs-work pcs-skeleton" style="height:170px"></div>' +
                '</div></section></div></div>';
            try {
                const res = await Promise.all([
                    NS.api('/api/v1/featured-works'),
                    NS.api('/api/v1/work-recommendations?sort=recommended&scope=all&limit=12')
                ]);
                if (!node.isConnected) return;
                state.featured = res[0].items || [];
                state.recommended = res[1].items || [];
                state.cursor = (res[1].pageInfo && res[1].pageInfo.nextCursor) || null;
                render();
            } catch (e) {
                node.innerHTML = '<div class="pcs-works"><div class="pcs-empty">' +
                    '<div class="pcs-empty-title">作品没有加载出来</div>' +
                    '<div class="pcs-empty-desc">' + NS.esc(e.message) + '</div>' +
                    '<button class="pcs-btn" type="button" data-retry>重新加载</button></div></div>';
            }
        }

        node.addEventListener('click', function (e) {
            const link = e.target.closest('a[data-suite-link]');
            if (link) {
                const href = link.getAttribute('href');
                if (href && href.charAt(0) === '/') {
                    e.preventDefault();
                    NS.navigate(href);
                }
                return;
            }

            const refresh = e.target.closest('[data-refresh]');
            if (refresh) {
                refresh.classList.add('is-spinning');
                NS.api('/api/v1/work-recommendations?sort=recommended&scope=all&limit=12')
                    .then(function (res) {
                        state.recommended = res.items || state.recommended;
                        render();
                    })
                    .catch(function () {});
                setTimeout(function () { refresh.classList.remove('is-spinning'); }, 700);
                return;
            }

            if (e.target.closest('[data-manage]')) {
                NS.toast('收藏管理需要登录态，暂未接入');
                return;
            }

            if (e.target.closest('[data-retry]')) load();
        });

        load();
        return node;
    }

    NS.pages.register(function (path) {
        return path === '/works' || path === '/works/';
    }, {
        mount: mount,
        unmount: function () { /* 节点由页面管理器移除 */ }
    });
})();
