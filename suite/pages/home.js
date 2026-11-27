/* ============================================================
 * PICKCAT Plus · 主题套装 / 设计稿复刻版
 * pages/home.js —— 首页（frame 0）
 * 开始创作 Banner + 创作入口行（原稿素材）+ 点猫精选 + 悬浮预览卡
 * ============================================================ */
(function () {
    'use strict';

    const NS = window.__PICKCAT_SUITE__;
    if (!NS) return;

    const BANNER_IMG = NS.extURL('suite/assets/home-banner.png');
    const CREATE_ROW_IMG = NS.extURL('suite/assets/home-create-row.png');

    const ICONS = {
        eye: '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.8"/>',
        heart: '<path d="M20.8 5.8a5 5 0 0 0-7.1 0L12 7.5l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.1a5 5 0 0 0 0-7.1Z"/>',
        star: '<path d="m12 3 2.2 4.8 5.2.7-3.8 3.6.9 5.2-4.5-2.5-4.5 2.5.9-5.2L2.6 8.5l5.2-.7Z"/>'
    };

    function icon(name, cls) {
        return '<svg class="' + (cls || 'pcs-ico') + '" viewBox="0 0 24 24" fill="none" ' +
            'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            (ICONS[name] || '') + '</svg>';
    }

    function cleanTitle(text) {
        return String(text == null ? '' : text).replace(/^#{1,6}\s*/, '').replace(/\s+/g, ' ').trim();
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

    function coverOf(work) {
        return work.screenshotCoverUrl || work.preview || NS.extURL('icons/icon128.png');
    }

    /* 创作入口行：原稿整行素材 + 5 个热区 */
    const CREATE_LINKS = [
        { href: 'https://kn.codemao.cn/', external: true, label: 'Kitten - N' },
        { href: 'https://kitten4.codemao.cn/', external: true, label: 'Kitten 4.0' },
        { href: 'https://boxplay.dao3.fun/', external: true, label: 'BOX 3' },
        { href: '/works', external: false, label: '作品广场' },
        { href: '/forum', external: false, label: '创作论坛' }
    ];

    function createRowHtml() {
        const spots = CREATE_LINKS.map(function (c) {
            return c.external
                ? '<a href="' + NS.esc(c.href) + '" target="_blank" rel="noopener" title="' + NS.esc(c.label) + '" aria-label="' + NS.esc(c.label) + '"></a>'
                : '<a href="' + NS.esc(c.href) + '" data-suite-link title="' + NS.esc(c.label) + '" aria-label="' + NS.esc(c.label) + '"></a>';
        }).join('');
        return '<div class="pcs-create-row">' +
            '<img src="' + CREATE_ROW_IMG + '" alt="开始创作：Kitten - N、Kitten 4.0、BOX 3、作品广场、创作论坛">' +
            spots + '</div>';
    }

    function bannerSlideHtml(topic, index) {
        const bg = topic && topic.__bannerImage ? topic.__bannerImage : BANNER_IMG;
        return '<a class="pcs-hero-slide' + (index === 0 ? ' is-active' : '') + '" data-banner-slide="' + index + '" ' +
            (topic ? 'href="/forum/post/' + NS.esc(topic.id) + '" data-suite-link' : '') + '>' +
            '<img class="pcs-hero-img" src="' + NS.esc(bg) + '" alt="">' +
            '</a>';
    }

    function bannerInnerHtml(topics) {
        const list = (topics && topics.length) ? topics : [null];
        const dots = list.length > 1
            ? '<div class="pcs-hero-dots">' + list.map(function (_, i) {
                return '<button type="button" class="pcs-hero-dot' + (i === 0 ? ' is-active' : '') +
                    '" data-banner-dot="' + i + '" aria-label="第 ' + (i + 1) + ' 张"></button>';
            }).join('') + '</div>'
            : '';
        return list.map(bannerSlideHtml).join('') + dots;
    }

    function workCardHtml(work, index) {
        const desc = cleanText(work.description) || ((work.author && work.author.username) ? '来自 ' + work.author.username : '');
        return '<a class="pcs-work" data-featured-index="' + index + '" href="/works/' + NS.esc(work.id) + '" data-suite-link>' +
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

    function previewHtml(work) {
        if (!work) return '';
        const author = work.author || {};
        const updated = new Date(work.updatedAt || work.createdAt || Date.now());
        const updatedText = (updated.getMonth() + 1) + '/' + updated.getDate() + ' ' +
            String(updated.getHours()).padStart(2, '0') + ':' + String(updated.getMinutes()).padStart(2, '0') + ' 更新';
        return '<a class="pcs-preview" href="/works/' + NS.esc(work.id) + '" data-suite-link data-preview>' +
            '<span class="pcs-preview-cover">' +
            '<img src="' + NS.esc(coverOf(work)) + '" alt="">' +
            '<span class="pcs-preview-pill">' + NS.esc(work.type || 'PICKCAT') + '</span>' +
            '<span class="pcs-preview-hint">点击查看详情</span>' +
            '</span>' +
            '<span class="pcs-preview-info">' +
            '<span class="pcs-preview-user">' +
            '<img src="' + NS.esc(NS.avatarOf(author)) + '" alt="">' +
            '<span class="pcs-preview-name">' + NS.esc(author.username || '') + '</span>' +
            '<span class="pcs-preview-stats">' +
            '<span class="pcs-stat">' + icon('eye') + NS.fmtNum(work.viewCount) + '</span>' +
            '<span class="pcs-stat">' + icon('heart') + NS.fmtNum(work.likeCount) + '</span>' +
            '</span></span>' +
            '<span class="pcs-preview-title">' + NS.esc(work.workName || '未命名作品') + '</span>' +
            '<span class="pcs-preview-desc">' + NS.esc(cleanText(work.description) || '　') + '</span>' +
            '</span>' +
            '<span class="pcs-preview-foot">' +
            '<span class="pcs-preview-star">' + icon('star', 'pcs-ico pcs-ico-12') + NS.esc(work.type || '点猫特辑') + '</span>' +
            '<span>' + NS.esc(updatedText) + '</span>' +
            '</span>' +
            '</a>';
    }

    async function enrichPinned(topics) {
        return Promise.all(topics.slice(0, 3).map(async function (topic) {
            try {
                const detail = await NS.api('/api/v1/topics/' + encodeURIComponent(topic.id));
                const html = (detail && detail.firstPost && detail.firstPost.cookedHtml) || '';
                const m = html.match(/<img[^>]+src=["']([^"']+)["']/i);
                if (m && m[1]) topic.__bannerImage = m[1];
            } catch (e) { /* 保持默认 Banner 素材 */ }
            return topic;
        }));
    }

    function mount(main) {
        const node = NS.pageMount(main, 'home');
        node.innerHTML = '<div class="pcs-home">' +
            '<div class="pcs-home-main">' +
            '<div class="pcs-secrow"><span class="pcs-seclabel">开始创作</span></div>' +
            '<div class="pcs-hero pcs-skeleton" style="height:448px"></div>' +
            '</div>' +
            '<aside class="pcs-featured">' +
            '<div class="pcs-secrow"><span class="pcs-seclabel">点猫精选</span></div>' +
            '<div class="pcs-featured-grid"></div>' +
            '</aside>' +
            '</div>';

        const grid = node.querySelector('.pcs-featured-grid');
        const state = { works: [] };

        async function load() {
            try {
                const results = await Promise.all([
                    NS.api('/api/v1/topic-recommendations?sort=recommended&limit=20').catch(function () { return null; }),
                    NS.api('/api/v1/featured-works').catch(function () { return null; }),
                    NS.api('/api/v1/topics?limit=8').catch(function () { return null; }),
                    NS.api('/api/v1/work-recommendations?sort=recommended&scope=all&limit=12').catch(function () { return null; })
                ]);
                if (!node.isConnected) return;

                /* Banner：置顶帖轮播（无置顶时用设计稿素材） */
                const recommended = (results[0] && results[0].items) || [];
                const latest = (results[2] && results[2].items) || [];
                const pool = [];
                const seen = {};
                latest.concat(recommended).forEach(function (t) {
                    if (!t || seen[t.id]) return;
                    if (!(t.pinnedGlobally || t.pinned)) return;
                    seen[t.id] = true;
                    pool.push(t);
                });
                const pinned = pool.length ? await enrichPinned(pool) : [];
                const heroBox = node.querySelector('[data-banner]');
                if (heroBox) {
                    heroBox.classList.remove('pcs-skeleton');
                    heroBox.innerHTML = bannerInnerHtml(pinned);
                }

                /* 点猫精选 */
                const featuredOnly = (results[1] && results[1].items) || [];
                const workPool = (results[3] && results[3].items) || [];
                const dedup = {};
                state.works = featuredOnly.concat(workPool).filter(function (w) {
                    if (!w || dedup[w.id]) return false;
                    dedup[w.id] = true;
                    return true;
                }).slice(0, 15);

                grid.innerHTML = state.works.length
                    ? state.works.map(workCardHtml).join('') + previewHtml(state.works[0])
                    : '<div class="pcs-empty pcs-empty-small">暂时没有精选作品</div>';
            } catch (e) {
                if (node.isConnected) {
                    grid.innerHTML = '<div class="pcs-empty"><div class="pcs-empty-title">内容没有加载出来</div>' +
                        '<div class="pcs-empty-desc">' + NS.esc(e.message || '请检查网络后重试') + '</div></div>';
                }
            }
        }

        node.addEventListener('click', function (e) {
            const banner = e.target.closest('[data-banner]');
            if (banner) {
                const dot = e.target.closest('[data-banner-dot]');
                if (dot) {
                    e.preventDefault();
                    const index = Number(dot.getAttribute('data-banner-dot')) || 0;
                    banner.querySelectorAll('[data-banner-slide]').forEach(function (slide, i) {
                        slide.classList.toggle('is-active', i === index);
                    });
                    banner.querySelectorAll('.pcs-hero-dot').forEach(function (d, i) {
                        d.classList.toggle('is-active', i === index);
                    });
                    return;
                }
            }
            const internal = e.target.closest('a[data-suite-link]');
            if (internal) {
                const href = internal.getAttribute('href');
                if (href && href.charAt(0) === '/') {
                    e.preventDefault();
                    NS.navigate(href);
                }
            }
        });

        /* 悬浮预览卡：hover 精选卡时切换内容（默认第一张，对齐 frame 0） */
        node.addEventListener('mouseover', function (e) {
            const card = e.target.closest('[data-featured-index]');
            const preview = node.querySelector('[data-preview]');
            if (!card || !preview) return;
            const work = state.works[Number(card.getAttribute('data-featured-index')) || 0];
            if (!work) return;
            const tmp = document.createElement('template');
            tmp.innerHTML = previewHtml(work);
            const next = tmp.content.firstElementChild;
            if (next) preview.replaceWith(next);
        });

        load();
        return node;
    }

    NS.pages.register(function (path) {
        return path === '/' && NS.state.home !== false;
    }, {
        mount: mount,
        unmount: function () { /* 节点由页面管理器移除 */ }
    });
})();
