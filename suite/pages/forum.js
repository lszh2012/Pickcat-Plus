/* ============================================================
 * PICKCAT Plus · 主题套装 / 设计稿复刻版
 * pages/forum.js —— 创作论坛（frame 3）与分类页（frame 4）
 * ============================================================ */
(function () {
    'use strict';

    const NS = window.__PICKCAT_SUITE__;
    if (!NS) return;

    const BOARDS = [
        { slug: 'creative-works', name: '创作与作品', desc: '作品发布、试玩、反馈、开发日志', icon: 'gamepad' },
        { slug: 'learning-technology', name: '学习与技术', desc: '教程、知识分享、技术讨论', icon: 'book' },
        { slug: 'q-and-a', name: '你问我答', desc: '技术求助与问题交流', icon: 'chat' },
        { slug: 'events-competitions', name: '赛事与活动', desc: '官方活动、社区赛事、赛后复盘', icon: 'flag' },
        { slug: 'interest-plaza', name: '兴趣广场', desc: '绘画、音乐、动画、生活交流与资源分享', icon: 'chat' }
    ];

    const ICONS = {
        gamepad: '<path d="M7.2 8h9.6a4.6 4.6 0 0 1 4.5 5.6l-.5 2.7a2.5 2.5 0 0 1-4.3 1.2L14.6 15h-5.2l-1.9 2.5a2.5 2.5 0 0 1-4.3-1.2l-.5-2.7A4.6 4.6 0 0 1 7.2 8Z"/><path d="M8.7 10.7v3M7.2 12.2h3"/><path d="M15.5 10.6h.01M17.7 12.8h.01"/>',
        book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
        chat: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-4.2 3.4L5 17H4.5A2.5 2.5 0 0 1 4 15.5Z" transform="translate(0 0) scale(0.9) translate(1.3 1.3)"/>',
        flag: '<path d="M5 21V4"/><path d="M5 5c2.2-1.6 4.8-1.6 7 0s4.8 1.6 7 0v9c-2.2 1.6-4.8 1.6-7 0s-4.8-1.6-7 0"/>',
        pen: '<path d="m4 20 4.2-1L18.6 8.6a2 2 0 0 0 0-2.8l-.4-.4a2 2 0 0 0-2.8 0L5 15.8 4 20Z"/><path d="m13.5 6.5 4 4"/>',
        chatstat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.6 9.6 0 0 1-4-.9L3 20l1-4a8.2 8.2 0 0 1-1-4 8.4 8.4 0 0 1 9-8.4 8.4 8.4 0 0 1 9 8.3Z"/>',
        share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 16V3M7 8l5-5 5 5"/>',
        arrow: '<path d="M9 5l7 7-7 7"/>',
        back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
        pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1z"/>'
    };

    function icon(name, cls) {
        return '<svg class="' + (cls || 'pcs-ico') + '" viewBox="0 0 24 24" fill="none" ' +
            'stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            (ICONS[name] || '') + '</svg>';
    }

    function parse(path) {
        if (path === '/forum' || path === '/forum/') return { slug: '', board: null };
        const match = path.match(/^\/forum\/category\/([^/]+)\/?$/);
        if (!match) return { slug: '', board: null };
        const slug = decodeURIComponent(match[1]);
        return {
            slug: slug,
            board: BOARDS.find(function (b) { return b.slug === slug; }) || {
                slug: slug, name: slug, desc: '', icon: 'chat'
            }
        };
    }

    function clean(text) {
        return String(text == null ? '' : text)
            .replace(/\[emoji:[^\]]*$/, '')
            .replace(/\[emoji:[^\]]+\]/g, '')
            .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
            .replace(/https?:\/\/\S+/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function cleanTitle(text) {
        return String(text == null ? '' : text).replace(/^#{1,6}\s*/, '').replace(/\s+/g, ' ').trim();
    }

    function topicHtml(topic) {
        const tags = (topic.tags || []).slice(0, 3).map(function (tag) {
            return '<span class="pcs-tag">#' + NS.esc(tag.name || tag.slug) + '</span>';
        }).join('');
        const pinned = topic.pinned || topic.pinnedGlobally;
        return '<article class="pcs-topic">' +
            '<a class="pcs-topic-link" href="/forum/post/' + NS.esc(topic.id) + '" data-suite-link>' +
            '<div class="pcs-topic-head">' +
            (pinned ? '<span class="pcs-topic-pin">' + icon('pin') + '</span>' : '') +
            '<h2 class="pcs-topic-title">' + NS.esc(cleanTitle(topic.title)) + '</h2>' +
            '</div>' +
            (tags ? '<div class="pcs-topic-tags">' + tags + '</div>' : '') +
            '<p class="pcs-topic-excerpt">' + NS.esc(clean(topic.excerpt)) + '</p>' +
            '<div class="pcs-topic-foot">' +
            '<img class="pcs-avatar pcs-avatar-32" src="' + NS.esc(NS.avatarOf(topic.author)) + '" alt="" loading="lazy">' +
            '<span class="pcs-topic-author">' + NS.esc((topic.author && topic.author.username) || '匿名') + '</span>' +
            '<span class="pcs-topic-date">' + NS.esc(NS.timeAgo(topic.lastActivityAt || topic.createdAt)) + '</span>' +
            '<span class="pcs-topic-stats">' +
            '<span>' + icon('chatstat') + NS.fmtNum(topic.replyCount) + '</span>' +
            '<span>' + icon('share') + NS.fmtNum(topic.viewCount) + '</span>' +
            '</span>' +
            '</div></a></article>';
    }

    function boardCardsHtml(selectedSlugs, filterMode) {
        return BOARDS.map(function (board) {
            const on = selectedSlugs.indexOf(board.slug) !== -1;
            const cls = 'pcs-board' + (filterMode && on ? ' is-selected' : '') + (!filterMode && on ? ' is-active' : '');
            const href = filterMode ? 'javascript:;' : '/forum/category/' + NS.esc(board.slug);
            return '<a class="' + cls + '" ' + (filterMode ? 'data-board-slug="' + NS.esc(board.slug) + '"' : 'href="' + href + '" data-suite-link') + '>' +
                '<span class="pcs-board-title">' + NS.esc(board.name) + '</span>' +
                '<span class="pcs-board-desc">' + NS.esc(board.desc) + '</span>' +
                '<span class="pcs-board-icon">' + icon(board.icon) + '</span>' +
                '</a>';
        }).join('');
    }

    function mount(main, path) {
        const node = NS.pageMount(main, 'forum');
        let state = {
            board: parse(path).board,
            slug: parse(path).slug,
            tab: 'recommended',
            items: [],
            cursor: null,
            loading: false,
            seq: 0,
            selected: []
        };

        function shellHtml() {
            const isCategory = !!state.board;
            NS.setHeadTitle(isCategory ? state.board.name : '创作论坛');
            const crumbs = isCategory
                ? '<span class="pcs-forum-crumbs"><span class="pcs-crumbs-label">同时包含</span>' +
                  '<a class="pcs-tag" href="/forum/category/' + NS.esc(state.slug) + '">#' + NS.esc(state.board.name) + '</a></span>'
                : '';
            return '<div class="pcs-forum">' +
                (isCategory ? '<button class="pcs-forum-back" type="button" data-back aria-label="返回论坛">' + icon('back') + '</button>' : '') +
                '<section class="pcs-forum-listcol">' +
                '<div class="pcs-forum-listhead">' + crumbs +
                '<div class="pcs-tabs" role="tablist">' +
                '<button class="pcs-tab' + (state.tab === 'recommended' ? ' is-active' : '') + '" type="button" data-tab="recommended">' + (isCategory ? '热门' : '推荐') + '</button>' +
                '<button class="pcs-tab' + (state.tab === 'latest' ? ' is-active' : '') + '" type="button" data-tab="latest">最新发布</button>' +
                '</div></div>' +
                '<div class="pcs-topic-list" aria-live="polite"></div>' +
                '</section>' +
                '<aside class="pcs-forum-side">' +
                '<a class="pcs-compose" href="/forum/editor?type=create" data-suite-link>' +
                '<span class="pcs-compose-icon">' + icon('pen') + '</span>' +
                '<span class="pcs-compose-text"><strong>分享你的想法</strong><small>发言须知 ' + icon('arrow') + '</small></span>' +
                '</a>' +
                '<h3 class="pcs-side-title">' + (isCategory ? '进一步筛选…' : '板块') + '</h3>' +
                '<div class="pcs-boards">' + boardCardsHtml(state.selected, isCategory) + '</div>' +
                '</aside>' +
                '</div>';
        }

        function renderShell() {
            node.innerHTML = shellHtml();
        }

        function renderItems() {
            const list = node.querySelector('.pcs-topic-list');
            if (!list) return;
            if (!state.items.length) {
                list.innerHTML = '<div class="pcs-empty pcs-empty-small">' +
                    '<div class="pcs-empty-title">这里还没有内容</div>' +
                    '<div class="pcs-empty-desc">换个板块，或者来发第一帖。</div></div>';
                return;
            }
            list.innerHTML = state.items.map(topicHtml).join('');
            if (state.cursor) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'pcs-btn pcs-load-more';
                btn.textContent = '加载更多';
                btn.setAttribute('data-more', '');
                list.appendChild(btn);
            }
        }

        async function load(reset) {
            if (state.loading && !reset) return;
            const seq = ++state.seq;
            state.loading = true;
            const list = node.querySelector('.pcs-topic-list');
            if (reset && list) {
                state.items = [];
                state.cursor = null;
                list.innerHTML = '<div class="pcs-topic pcs-skeleton" style="height:220px"></div>' +
                    '<div class="pcs-topic pcs-skeleton" style="height:220px"></div>' +
                    '<div class="pcs-topic pcs-skeleton" style="height:220px"></div>';
            }
            try {
                let url;
                const params = new URLSearchParams();
                params.set('limit', '20');
                if (state.slug) {
                    params.set('tag', state.selected.length ? state.selected[0] : state.slug);
                    params.set('tagMode', 'all');
                    if (state.tab === 'recommended') params.set('sort', 'hot');
                } else if (state.tab === 'recommended') {
                    url = '/api/v1/topic-recommendations?sort=recommended&limit=20';
                } else {
                    params.set('sort', 'latest');
                }
                if (state.cursor) params.set('cursor', state.cursor);
                if (!url) url = '/api/v1/topics?' + params.toString();

                const data = await NS.api(url);
                if (!node.isConnected || seq !== state.seq) return;
                const items = (data && data.items) || [];
                state.items = reset ? items : state.items.concat(items);
                state.cursor = (!state.slug && state.tab === 'recommended')
                    ? null
                    : (data && data.pageInfo && data.pageInfo.nextCursor);
                renderItems();
            } catch (e) {
                if (!node.isConnected || seq !== state.seq) return;
                if (list) {
                    list.innerHTML = '<div class="pcs-empty pcs-empty-small">' +
                        '<div class="pcs-empty-title">内容没有加载出来</div>' +
                        '<div class="pcs-empty-desc">' + NS.esc(e.message) + '</div>' +
                        '<button class="pcs-btn" type="button" data-retry>重新加载</button></div>';
                }
            } finally {
                if (seq === state.seq) state.loading = false;
            }
        }

        function refreshShell(listReset) {
            renderShell();
            renderItems();
            if (listReset) load(true);
        }

        node.addEventListener('click', function (e) {
            const back = e.target.closest('[data-back]');
            if (back) { NS.navigate('/forum'); return; }

            const tab = e.target.closest('[data-tab]');
            if (tab) {
                const value = tab.getAttribute('data-tab');
                if (value && value !== state.tab) {
                    state.tab = value;
                    node.querySelectorAll('.pcs-tab').forEach(function (b) {
                        b.classList.toggle('is-active', b.getAttribute('data-tab') === state.tab);
                    });
                    load(true);
                }
                return;
            }

            /* 分类页：板块多选筛选（frame 4 的选中态） */
            const board = e.target.closest('[data-board-slug]');
            if (board) {
                e.preventDefault();
                const slug = board.getAttribute('data-board-slug');
                const i = state.selected.indexOf(slug);
                if (i === -1) state.selected.push(slug);
                else state.selected.splice(i, 1);
                node.querySelectorAll('[data-board-slug]').forEach(function (n) {
                    n.classList.toggle('is-selected', state.selected.indexOf(n.getAttribute('data-board-slug')) !== -1);
                });
                state.slug = state.selected.length ? state.selected[0] : (state.board && state.board.slug);
                load(true);
                return;
            }

            if (e.target.closest('[data-more]')) { load(false); return; }
            if (e.target.closest('[data-retry]')) { load(true); return; }

            const internal = e.target.closest('a[data-suite-link]');
            if (internal) {
                const href = internal.getAttribute('href');
                if (href && href.charAt(0) === '/') {
                    e.preventDefault();
                    NS.navigate(href);
                }
            }
        });

        renderShell();
        load(true);

        node._suiteForum = {
            update: function (nextPath) {
                const next = parse(nextPath);
                if (next.slug === state.slug) return;
                state.slug = next.slug;
                state.board = next.board;
                state.items = [];
                state.cursor = null;
                state.tab = 'recommended';
                state.loading = false;
                state.selected = [];
                state.seq++;
                refreshShell(true);
            }
        };

        return node;
    }

    function update(path, node) {
        if (node && node._suiteForum) node._suiteForum.update(path);
    }

    NS.pages.register(function (path) {
        return path === '/forum' || path === '/forum/' || /^\/forum\/category\/[^/]+\/?$/.test(path);
    }, {
        mount: mount,
        update: update
    });
})();
