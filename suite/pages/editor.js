/* 发布页：保留站点真实表单，只加 WinUI 外观标记，不接管编辑器与发布逻辑。 */
(function () {
    'use strict';

    const NS = window.__PICKCAT_SUITE__;
    if (!NS) return;

    function isEditor(path) {
        return path === '/forum/editor' || path === '/forum/editor/';
    }

    function mount(main) {
        main.setAttribute('data-pickcat-suite-editor', '');
        document.documentElement.setAttribute('data-pcs-page', 'editor');
        NS.setHeadTitle('发布帖子');
        const flag = NS.el('div', 'pcs-editor-flag');
        flag.setAttribute('data-pickcat-suite', '');
        flag.style.display = 'none';
        main.appendChild(flag);

        /* 设计稿左上角的返回箭头（frame 5/6） */
        if (!document.querySelector('.pcs-editor-back')) {
            const back = NS.el('button', 'pcs-editor-back');
            back.type = 'button';
            back.setAttribute('aria-label', '返回论坛');
            back.setAttribute('data-pickcat-suite', '');
            back.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
                'stroke-linecap="round" stroke-linejoin="round" style="width:26px;height:26px">' +
                '<path d="M19 12H5M11 18l-6-6 6-6"/></svg>';
            back.addEventListener('click', function () { NS.navigate('/forum'); });
            document.body.appendChild(back);
            flag.__backBtn = back;
        }

        function addDraft() {
            if (!main.isConnected || main.querySelector('.pcs-draft-btn')) return;
            const aside = main.querySelector('aside');
            if (!aside) return;
            const btn = NS.el('button', 'pcs-draft-btn');
            btn.type = 'button';
            btn.textContent = '保存草稿';
            btn.addEventListener('click', function () {
                NS.toast('草稿箱还在开发中，先手动保存到本地吧');
            });
            const first = aside.firstElementChild;
            if (first) first.insertAdjacentElement('afterend', btn);
            else aside.appendChild(btn);
            flag.__draftBtn = btn;
        }

        addDraft();
        setTimeout(addDraft, 400);
        return flag;
    }

    function unmount(node, main) {
        if (main) main.removeAttribute('data-pickcat-suite-editor');
        document.documentElement.removeAttribute('data-pcs-page');
        if (node && node.__backBtn && node.__backBtn.parentNode) node.__backBtn.remove();
        if (node && node.__draftBtn && node.__draftBtn.parentNode) node.__draftBtn.remove();
        if (node && node.parentNode) node.remove();
    }

    NS.pages.register(isEditor, { mount: mount, unmount: unmount });
})();
