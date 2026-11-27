/* ============================================================
 * PICKCAT Plus · 主题套装 / WinUI
 * pages/post.js —— 帖子详情：正文、目录、回复
 * ============================================================ */
(function () {
    'use strict';

    const NS = window.__PICKCAT_SUITE__;
    if (!NS) return;
    if (!NS.pages) return;

    const ICONS = {
        back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
        eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
        chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.6 9.6 0 0 1-4-.9L3 20l1-4a8.2 8.2 0 0 1-1-4 8.4 8.4 0 0 1 9-8.4 8.4 8.4 0 0 1 9 8.3Z"/>',
        heart: '<path d="M20.8 5.8a5 5 0 0 0-7.1 0L12 7.5l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.1a5 5 0 0 0 0-7.1Z"/>',
        reply: '<path d="M9 17 3 12l6-5"/><path d="M3 12h9a7 7 0 0 1 7 7v1"/>',
        send: '<path d="m3 11 18-8-8 18-2.5-7.5Z"/>',
        hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>'
    };

    const ALLOWED = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'A', 'IMG', 'STRONG', 'B', 'EM', 'I',
        'DEL', 'S', 'CODE', 'PRE', 'BLOCKQUOTE', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR',
        'TH', 'TD', 'BR', 'HR', 'SPAN', 'DIV', 'SUP', 'SUB']);

    function icon(name, cls) {
        return '<svg class="' + (cls || 'pcs-ico') + '" viewBox="0 0 24 24" fill="none" ' +
            'stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            (ICONS[name] || '') + '</svg>';
    }

    function parse(path) {
        const m = path.match(/^\/forum\/post\/([^/]+)\/?$/);
        return m ? decodeURIComponent(m[1]) : '';
    }

    function sanitize(html) {
        const tpl = document.createElement('template');
        tpl.innerHTML = String(html || '');
        const root = tpl.content;
        const all = root.querySelectorAll('*');
        all.forEach(function (el) {
            if (!ALLOWED.has(el.tagName)) {
                const parent = el.parentNode;
                while (el.firstChild) parent.insertBefore(el.firstChild, el);
                parent.removeChild(el);
                return;
            }
            [...el.attributes].forEach(function (attr) {
                const name = attr.name.toLowerCase();
                if (name.indexOf('on') === 0 || name === 'style' || name === 'srcdoc' || name === 'formaction') {
                    el.removeAttribute(attr.name);
                    return;
                }
                if ((name === 'href' || name === 'src') && /^\s*javascript:/i.test(attr.value)) {
                    el.removeAttribute(attr.name);
                }
                if (name === 'href' && attr.value.charAt(0) === '/') {
                    el.setAttribute('data-suite-link', '');
                }
                if (name === 'href' && attr.value.charAt(0) !== '/' && attr.value.charAt(0) !== '#') {
                    el.setAttribute('target', '_blank');
                    el.setAttribute('rel', 'noopener noreferrer');
                }
            });
            if (el.tagName === 'IMG') {
                el.setAttribute('loading', 'lazy');
                el.setAttribute('decoding', 'async');
            }
        });
        return tpl.innerHTML;
    }

    function plain(html) {
        const tpl = document.createElement('template');
        tpl.innerHTML = String(html || '');
        return (tpl.content.textContent || '').replace(/\s+/g, ' ').trim();
    }

    function cleanTitle(value) {
        return String(value == null ? '' : value)
            .replace(/^#{1,6}\s*/, '')
            .replace(/^["“]|["”]$/g, '')
            .trim();
    }

    function mount(main, path) {
        const node = NS.pageMount(main, 'post');
        let topicId = parse(path);
        const state = {
            topic: null,
            replies: [],
            sort: 'hot'
        };

        function replaceUrl(html) {
            return String(html || '').replace(/https?:\/\/pickcat\.dao3\.fun/gi, '');
        }

        function bodyHtml(topic) {
            return sanitize(replaceUrl(topic.firstPost && topic.firstPost.cookedHtml));
        }

        function replyContext(post) {
            const n = post.replyToPostNumber;
            if (!n) return '';
            let name = '';
            const target = (state.replies || []).filter(function (r) { return r.postNumber === n; })[0];
            if (target && target.author) name = target.author.username;
            else if (Number(n) === 1 && state.topic && state.topic.author) name = state.topic.author.username;
            return '<span class="pcs-reply-to">回复 ' +
                (name ? '@' + NS.esc(name) : '#' + NS.esc(n)) + '</span>';
        }

        function postCard(post, depth) {
            depth = depth || 0;
            const author = post.author || {};
            const children = Array.isArray(post.children) ? post.children : [];
            return '<article class="pcs-reply' + (depth ? ' is-reply' : '') + '">' +
                '<img class="pcs-avatar pcs-avatar-30" src="' + NS.esc(NS.avatarOf(author)) + '" alt="" loading="lazy">' +
                '<div class="pcs-reply-main">' +
                '<div class="pcs-reply-head"><span class="pcs-reply-author">' + NS.esc(author.username || '匿名') +
                (author.displayedBadge ? '<span class="pcs-badge">' + NS.esc(author.displayedBadge.name) + '</span>' : '') +
                '</span>' + replyContext(post) +
                '<span class="pcs-meta-dot"></span><span>' + NS.esc(NS.timeAgo(post.createdAt)) + '</span>' +
                '<span class="pcs-reply-floor">#' + NS.esc(post.postNumber) + '</span></div>' +
                '<div class="pcs-reply-body pcs-post-body">' + sanitize(replaceUrl(post.cookedHtml)) + '</div>' +
                '<div class="pcs-reply-actions">' +
                '<button type="button" class="pcs-comment-btn">' + icon('heart', 'pcs-ico pcs-ico-13') + NS.fmtNum(post.likeCount) + '</button>' +
                '<button type="button" class="pcs-comment-btn">' + icon('reply', 'pcs-ico pcs-ico-13') + '回复</button>' +
                '</div></div>' +
                (children.length ? '<div class="pcs-reply-children">' +
                    children.map(function (c) { return postCard(c, depth + 1); }).join('') + '</div>' : '') +
                '</article>';
        }

        function tocHtml() {
            return '<aside class="pcs-post-side">' +
                '<section class="pcs-post-toc-card">' +
                '<h3>文章目录</h3>' +
                '<nav class="pcs-post-toc" data-toc><span class="pcs-toc-empty">暂无小标题</span></nav>' +
                '</section>' +
                '<section class="pcs-post-tags-card">' +
                '<h3>标签</h3><div class="pcs-post-tags">' +
                ((state.topic && state.topic.tags) || []).map(function (t) {
                    return '<a class="pcs-tag" href="/forum/category/' + NS.esc(t.slug) + '" data-suite-link>#' + NS.esc(t.name) + '</a>';
                }).join('') +
                '</div></section>' +
                '<section class="pcs-post-side-links">' +
                '<a href="/forum" data-suite-link>' + icon('back', 'pcs-ico pcs-ico-14') + '返回创作论坛</a>' +
                '</section>' +
                '</aside>';
        }

        function render() {
            const topic = state.topic;
            const author = topic.author || {};
            NS.setHeadTitle(cleanTitle(topic.title) || '帖子');
            node.innerHTML = '<div class="pcs-postd">' +
                '<div class="pcs-postd-head">' +
                '<a class="pcs-workd-back" href="/forum" data-suite-link title="返回论坛">' + icon('back', 'pcs-ico pcs-ico-20') + '</a>' +
                '<div class="pcs-postd-title"><div class="pcs-postd-title-row"><h1>' + NS.esc(cleanTitle(topic.title) || '帖子') + '</h1>' +
                (topic.pinnedGlobally ? '<span class="pcs-postd-pin">置顶</span>' : '') +
                '</div>' +
                '<div class="pcs-postd-meta">' +
                '<img class="pcs-avatar pcs-avatar-18" src="' + NS.esc(NS.avatarOf(author)) + '" alt="">' +
                '<span>' + NS.esc(author.username || '匿名') + '</span><span class="pcs-meta-dot"></span>' +
                '<span>' + NS.esc(NS.timeAgo(topic.createdAt)) + '</span>' +
                '<span class="pcs-inline-stat">' + icon('eye', 'pcs-ico pcs-ico-13') + NS.fmtNum(topic.viewCount) + '</span>' +
                '<span class="pcs-inline-stat">' + icon('chat', 'pcs-ico pcs-ico-13') + NS.fmtNum(topic.replyCount) + '</span>' +
                '</div></div>' +
                '</div>' +
                '<div class="pcs-postd-grid">' +
                '<main class="pcs-post-main">' +
                '<article class="pcs-post-card"><div class="pcs-post-body" data-post-body>' + bodyHtml(topic) + '</div>' +
                '<div class="pcs-post-footer">' +
                '<button class="pcs-post-like" type="button" data-login>' + icon('heart', 'pcs-ico pcs-ico-15') + NS.fmtNum(topic.firstPost && topic.firstPost.likeCount) + '</button>' +
                '<span class="pcs-post-footer-note">登录后可点赞、收藏和回复</span>' +
                '</div></article>' +
                '<section class="pcs-post-replies">' +
                '<div class="pcs-comments-head"><h2>回复 <span>' + NS.fmtNum(topic.replyCount) + '</span></h2>' +
                '<div class="pcs-tabs pcs-tabs-small">' +
                '<button class="pcs-tab' + (state.sort === 'hot' ? ' is-active' : '') + '" type="button" data-sort="hot">最热</button>' +
                '<button class="pcs-tab' + (state.sort === 'latest' ? ' is-active' : '') + '" type="button" data-sort="latest">最新</button>' +
                '</div></div>' +
                '<form class="pcs-comment-form" data-reply-form>' +
                '<textarea rows="2" placeholder="写下你的回复…" data-reply-input></textarea>' +
                '<div class="pcs-comment-form-bar"><span>友善交流，尊重每一位创作者。</span>' +
                '<button class="pcs-btn pcs-btn-primary" type="submit">' + icon('send', 'pcs-ico pcs-ico-14') + '回复</button></div>' +
                '</form>' +
                '<div class="pcs-reply-list">' +
                (state.replies.length ? state.replies.map(postCard).join('') : '<div class="pcs-empty pcs-empty-small">还没有回复。</div>') +
                '</div></section>' +
                '</main>' + tocHtml() +
                '</div></div>';

            const body = node.querySelector('[data-post-body]');
            if (body) {
                const headings = body.querySelectorAll('h1,h2,h3,h4');
                const toc = node.querySelector('[data-toc]');
                if (toc) {
                    if (!headings.length) {
                        toc.innerHTML = '<span class="pcs-toc-empty">暂无小标题</span>';
                    } else {
                        toc.innerHTML = [...headings].map(function (h, i) {
                            const id = 'pcs-post-h-' + i;
                            h.id = id;
                            const level = Number(h.tagName.slice(1));
                            return '<a class="pcs-toc-item is-level-' + level + '" href="#' + id + '">' +
                                NS.esc((h.textContent || '').trim()) + '</a>';
                        }).join('');
                    }
                }
            }
        }

        async function loadReplies() {
            const res = await NS.api('/api/v1/topics/' + encodeURIComponent(topicId) +
                '/posts?limit=50&sort=' + state.sort);
            state.replies = (res && res.items) || [];
        }

        async function load() {
            node.innerHTML = '<div class="pcs-postd"><div class="pcs-skeleton" style="height:180px;border-radius:9px"></div></div>';
            try {
                const res = await NS.api('/api/v1/topics/' + encodeURIComponent(topicId));
                state.topic = res;
                await loadReplies();
                render();
            } catch (e) {
                node.innerHTML = '<div class="pcs-empty"><div class="pcs-empty-title">帖子加载失败</div>' +
                    '<div class="pcs-empty-desc">' + NS.esc(e.message) + '</div>' +
                    '<button class="pcs-btn" type="button" data-retry>重新加载</button></div>';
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
            const sort = e.target.closest('[data-sort]');
            if (sort) {
                state.sort = sort.getAttribute('data-sort');
                loadReplies().then(render).catch(function () { NS.toast('回复加载失败'); });
                return;
            }
            if (e.target.closest('[data-login]')) {
                NS.toast('请先登录 PICKCAT');
                return;
            }
            if (e.target.closest('[data-retry]')) load();
        });

        node.addEventListener('submit', function (e) {
            if (!e.target.closest('[data-reply-form]')) return;
            e.preventDefault();
            const input = e.target.querySelector('[data-reply-input]');
            if (!input || !input.value.trim()) return;
            NS.toast('请先登录 PICKCAT 后再回复');
        });

        node.__suitePostOpen = function (nextPath) {
            const nextId = parse(nextPath);
            if (!nextId || nextId === topicId) return;
            topicId = nextId;
            state.topic = null;
            state.replies = [];
            state.sort = 'hot';
            load();
        };

        load();
        return node;
    }

    NS.pages.register(function (path) {
        return /^\/forum\/post\/[^/]+\/?$/.test(path);
    }, {
        mount: mount,
        update: function (path, node) {
            if (node && typeof node.__suitePostOpen === 'function') node.__suitePostOpen(path);
        }
    });
})();
