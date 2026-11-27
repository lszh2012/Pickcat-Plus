/* ============================================================
 * PICKCAT Plus · 主题套装 / 设计稿复刻版
 * pages/work.js —— 作品详情（frame 7 / 9）
 * 播放器 1090×613 + 操作条 + 作者信息卡 430×613 + 评论区
 * ============================================================ */
(function () {
    'use strict';

    const NS = window.__PICKCAT_SUITE__;
    if (!NS) return;
    if (!NS.pages) return;

    const ICONS = {
        eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
        heart: '<path d="M20.8 5.8a5 5 0 0 0-7.1 0L12 7.5l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.1a5 5 0 0 0 0-7.1Z"/>',
        thumb: '<path d="M7 10v11M7 11l3.5-6.5a2 2 0 0 1 3.8 1L13.6 9H18a2 2 0 0 1 2 2.4l-1.2 6A2 2 0 0 1 16.8 19H7"/>',
        share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 16V3M7 8l5-5 5 5"/>',
        back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
        play: '<path d="M8 5.5v13l11-6.5Z"/>',
        full: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
        refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/>',
        send: '<path d="m4 11.5 16.5-7.5-7.5 16.5-2.6-6.4Z"/>',
        reply: '<path d="M9 17 3 12l6-5"/><path d="M3 12h9a7 7 0 0 1 7 7v1"/>',
        smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.2 4.2 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>'
    };

    function icon(name, cls) {
        return '<svg class="' + (cls || 'pcs-ico') + '" viewBox="0 0 24 24" fill="none" ' +
            'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            (ICONS[name] || '') + '</svg>';
    }

    function parse(path) {
        const m = path.match(/^\/works\/([^/]+)\/?$/);
        return m ? decodeURIComponent(m[1]) : '';
    }

    function text(value) {
        return String(value == null ? '' : value)
            .replace(/\[emoji:[^\]]*$/, '')
            .replace(/\[emoji:[^\]]+\]/g, '')
            .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
            .replace(/https?:\/\/\S+/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function coverOf(work) {
        return work.screenshotCoverUrl || work.preview || NS.extURL('icons/icon128.png');
    }

    function playerUrlOf(work) {
        if (work.player && work.player.entryUrl) return work.player.entryUrl;
        const id = work.sourceWorkId;
        if (!id) return '';
        const map = {
            KITTEN3: 'https://player.codemao.cn/old/' + id,
            KITTEN4: 'https://player.codemao.cn/new/' + id,
            NEKO: 'https://kn.codemao.cn/player?type=2&workId=' + id,
            NEMO: 'https://nemo.codemao.cn/w/' + id,
            COCO: 'https://coco.codemao.cn/editor/player/' + id + '?channel=h5',
            WOOD: 'https://turtle.codemao.cn/player/h5/' + id
        };
        return map[work.type] || '';
    }

    function cardHtml(work) {
        const desc = text(work.description) || ((work.author && work.author.username) ? '来自 ' + work.author.username : '');
        return '<a class="pcs-work" href="/works/' + NS.esc(work.id) + '" data-suite-link>' +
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
            '<span class="pcs-work-desc">' + NS.esc(desc) + '</span>' +
            '</a>';
    }

    function commentHtml(comment, depth, byNumber) {
        const replies = (comment.children || []).map(function (child) {
            return commentHtml(child, depth + 1, byNumber);
        }).join('');
        const author = comment.author || {};
        const replyTo = comment.replyToCommentNumber;
        const target = replyTo && byNumber ? byNumber[replyTo] : null;
        const replyLabel = replyTo
            ? '<span class="pcs-reply-to">回复 ' +
                (target && target.author ? '@' + NS.esc(target.author.username) : '#' + NS.esc(replyTo)) + '</span>'
            : '';
        return '<article class="pcs-comment' + (depth ? ' is-reply' : '') + '">' +
            '<img class="pcs-avatar pcs-avatar-50" src="' + NS.esc(NS.avatarOf(author)) + '" alt="" loading="lazy">' +
            '<div class="pcs-comment-main">' +
            '<div class="pcs-comment-head"><span class="pcs-comment-author">' + NS.esc(author.username || '匿名') + '</span>' +
            replyLabel + '</div>' +
            '<p class="pcs-comment-text">' + NS.esc(text(comment.plainText)) + '</p>' +
            '<div class="pcs-comment-actions">' +
            '<span class="pcs-comment-time">' + NS.esc(NS.timeAgo(comment.createdAt)) + '</span>' +
            '<button type="button" class="pcs-comment-btn">' + icon('thumb') + NS.fmtNum(comment.likeCount) + '</button>' +
            '<button type="button" class="pcs-comment-btn">' + icon('reply') + '回复</button>' +
            '</div>' +
            (replies ? '<div class="pcs-comment-children">' + replies + '</div>' : '') +
            '</div></article>';
    }

    function mount(main, path) {
        const node = NS.pageMount(main, 'work');
        let workId = parse(path);
        const state = { work: null, comments: [], related: [], sort: 'hot' };

        function sidebarHtml() {
            const work = state.work;
            const author = work.author || {};
            const updated = new Date(work.updatedAt || work.createdAt || Date.now());
            const updatedText = (updated.getMonth() + 1) + '/' + updated.getDate() + ' ' +
                String(updated.getHours()).padStart(2, '0') + ':' + String(updated.getMinutes()).padStart(2, '0') + ' 更新';
            const related = state.related.length
                ? state.related.slice(0, 8).map(cardHtml).join('')
                : '<div class="pcs-empty pcs-empty-small">暂无推荐</div>';
            return '<aside class="pcs-workd-side">' +
                '<section class="pcs-info-card">' +
                '<div class="pcs-info-user">' +
                '<a href="/profile/' + NS.esc(author.id || '') + '" data-suite-link>' +
                '<img src="' + NS.esc(NS.avatarOf(author)) + '" alt="">' +
                '</a>' +
                '<span class="pcs-info-name">' + NS.esc(author.username || '匿名') + '</span>' +
                '</div>' +
                '<div class="pcs-info-block"><h3>作品简介</h3><p>' +
                NS.esc(text(work.description) || '在这里填入你的简介') + '</p></div>' +
                '<div class="pcs-info-block"><h3>操作说明</h3><p>' +
                NS.esc(text(work.operation) || '在这里填入你的说明') + '</p></div>' +
                '<div class="pcs-info-foot">' + NS.esc(updatedText) + '</div>' +
                '</section>' +
                '<section class="pcs-related">' +
                '<h3 class="pcs-side-title">更多推荐</h3>' +
                '<div class="pcs-related-grid">' + related + '</div>' +
                '</section>' +
                '</aside>';
        }

        function commentsHtml() {
            const byNumber = {};
            (function index(list) {
                (list || []).forEach(function (c) {
                    byNumber[c.commentNumber] = c;
                    if (c.children && c.children.length) index(c.children);
                });
            })(state.comments);
            return '<section class="pcs-workd-comments">' +
                '<div class="pcs-comments-head"><h2>评论 <span>' +
                (state.work ? NS.fmtNum(state.work.commentCount) : '') + '</span></h2></div>' +
                '<form class="pcs-comment-form" data-comment-form>' +
                '<textarea rows="1" placeholder="说点什么…" data-comment-input></textarea>' +
                '<span class="pcs-form-icons">' + icon('smile') + icon('full') +
                '<button class="pcs-form-icons-send is-send" type="submit" style="border:0;background:none;padding:0;display:flex">' +
                icon('send') + '</button>' +
                '</span></form>' +
                '<div class="pcs-comment-list">' +
                (state.comments.length
                    ? state.comments.map(function (c) { return commentHtml(c, 0, byNumber); }).join('')
                    : '<div class="pcs-empty pcs-empty-small">还没有评论，来抢沙发。</div>') +
                '</div></section>';
        }

        function render() {
            const work = state.work;
            NS.setHeadTitle(work.workName || '作品');
            node.innerHTML = '<div class="pcs-workd">' +
                '<div class="pcs-workd-head">' +
                '<a class="pcs-workd-back" href="/works" data-suite-link title="返回作品">' + icon('back') + '</a>' +
                '<h1>' + NS.esc(work.workName || '未命名作品') + '</h1>' +
                '</div>' +
                '<div class="pcs-workd-grid">' +
                '<div class="pcs-workd-main">' +
                '<div class="pcs-player">' +
                '<img class="pcs-player-cover" src="' + NS.esc(coverOf(work)) + '" alt="">' +
                '<button class="pcs-player-play" type="button" data-play>' + icon('play') + '<span>开始试玩</span></button>' +
                '</div>' +
                '<div class="pcs-action-bar">' +
                '<span class="pcs-action-item">' + icon('eye') + NS.fmtNum(work.viewCount) + '</span>' +
                '<button class="pcs-action-item is-accent" type="button" data-login>' + icon('thumb') + NS.fmtNum(work.likeCount) + '</button>' +
                '<button class="pcs-action-item is-accent" type="button" data-login>' + icon('heart') + NS.fmtNum(work.favoriteCount) + '</button>' +
                '<button class="pcs-action-item" type="button" data-share>' + icon('share') + '分享</button>' +
                '<span class="pcs-action-spacer"></span>' +
                '<button class="pcs-action-btn" type="button" data-full>' + icon('full') + '</button>' +
                '<button class="pcs-action-btn" type="button" data-play>' + icon('refresh') + '</button>' +
                '</div>' +
                commentsHtml() +
                '</div>' +
                sidebarHtml() +
                '</div></div>';
        }

        async function loadComments() {
            if (!state.work) return;
            try {
                const res = await NS.api('/api/v1/works/' + encodeURIComponent(workId) +
                    '/comments?sort=' + state.sort + '&limit=30');
                state.comments = res.items || [];
                render();
            } catch (e) {
                NS.toast('评论加载失败');
            }
        }

        async function load() {
            node.innerHTML = '<div class="pcs-workd"><div class="pcs-workd-grid">' +
                '<div class="pcs-player pcs-skeleton"></div>' +
                '<div class="pcs-info-card pcs-skeleton"></div></div></div>';
            try {
                const res = await Promise.all([
                    NS.api('/api/v1/works/' + encodeURIComponent(workId)),
                    NS.api('/api/v1/works/' + encodeURIComponent(workId) + '/comments?sort=' + state.sort + '&limit=30'),
                    NS.api('/api/v1/work-recommendations?sort=recommended&scope=all&limit=10')
                ]);
                if (!node.isConnected) return;
                state.work = res[0];
                state.comments = (res[1] && res[1].items) || [];
                state.related = ((res[2] && res[2].items) || []).filter(function (w) { return w.id !== workId; });
                render();
            } catch (e) {
                node.innerHTML = '<div class="pcs-workd"><div class="pcs-empty">' +
                    '<div class="pcs-empty-title">作品加载失败</div>' +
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

            const full = e.target.closest('[data-full]');
            if (full) {
                const player = node.querySelector('.pcs-player');
                if (player && document.fullscreenEnabled && player.requestFullscreen) {
                    player.requestFullscreen().catch(function () { NS.toast('当前浏览器不支持全屏'); });
                } else {
                    NS.toast('当前浏览器不支持全屏');
                }
                return;
            }

            const play = e.target.closest('[data-play]');
            if (play && play.classList.contains('pcs-player-play')) {
                const player = node.querySelector('.pcs-player');
                const work = state.work;
                const url = work ? playerUrlOf(work) : '';
                if (player && url) {
                    player.innerHTML = '<iframe class="pcs-player-frame" src="' + NS.esc(url) +
                        '" allow="fullscreen; autoplay; gamepad" allowfullscreen referrerpolicy="no-referrer"></iframe>';
                    player.setAttribute('data-playing', '');
                } else {
                    NS.toast('这个作品暂时无法在这里试玩');
                }
                return;
            }

            if (e.target.closest('[data-share]')) {
                try {
                    navigator.clipboard.writeText(location.href);
                    NS.toast('链接已复制');
                } catch (err) { NS.toast('复制失败'); }
                return;
            }

            if (e.target.closest('[data-login]')) { NS.toast('请先登录 PICKCAT'); return; }
            if (e.target.closest('[data-retry]')) load();
        });

        node.addEventListener('submit', function (e) {
            const form = e.target.closest('[data-comment-form]');
            if (!form) return;
            e.preventDefault();
            NS.toast('请先登录 PICKCAT 后再评论');
        });

        node.__suiteWorkOpen = function (nextPath) {
            const nextId = parse(nextPath);
            if (!nextId || nextId === workId) return;
            workId = nextId;
            state.work = null;
            state.comments = [];
            state.related = [];
            state.sort = 'hot';
            load();
        };

        load();
        return node;
    }

    NS.pages.register(function (path) {
        return /^\/works\/[^/]+\/?$/.test(path);
    }, {
        mount: mount,
        update: function (path, node) {
            if (node && typeof node.__suiteWorkOpen === 'function') node.__suiteWorkOpen(path);
        },
        unmount: function () { /* 节点由页面管理器移除 */ }
    });
})();
