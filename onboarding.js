/* welcome.html 专用。演示用静态样本和页面内状态，不调用扩展接口。 */
(() => {
    'use strict';
    const root = document.documentElement;
    if (!root) return;
    const byId = id => document.getElementById(id);
    const theme = byId('theme');
    function setTheme(mode) {
        root.dataset.theme = mode;
        const label = mode === 'dark' ? '切换到浅色欢迎页' : '切换到深色欢迎页';
        theme.setAttribute('aria-label', label);
        theme.title = label;
    }
    setTheme(getComputedStyle(root).colorScheme === 'dark' ? 'dark' : 'light');
    theme.onclick = () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');

    // 只有焦点在演示标签上时才处理方向键。输入框、站点页面不受影响。
    const tablist = document.querySelector('[role="tablist"]');
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    function selectTab(active) {
        for (const tab of tabs) {
            const selected = tab === active;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
            byId(tab.getAttribute('aria-controls')).hidden = !selected;
        }
    }
    function orient() {
        const vertical = tabs[0].offsetTop !== tabs[1].offsetTop;
        tablist.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
    }
    orient();
    window.addEventListener('resize', orient);
    tabs.forEach(tab => { tab.onclick = () => selectTab(tab); });
    tablist.addEventListener('keydown', event => {
        const index = tabs.indexOf(event.target);
        if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
        const vertical = tablist.getAttribute('aria-orientation') === 'vertical';
        let next;
        if (event.key === 'Home') next = tabs[0];
        else if (event.key === 'End') next = tabs.at(-1);
        else if (event.key === (vertical ? 'ArrowDown' : 'ArrowRight')) next = tabs[(index + 1) % tabs.length];
        else if (event.key === (vertical ? 'ArrowUp' : 'ArrowLeft')) next = tabs.at(index - 1);
        else return;
        event.preventDefault();
        selectTab(next);
        next.focus();
    });

    function choices(panel, update) {
        const group = Array.from(byId(panel).querySelectorAll('.choices button'));
        for (const option of group) {
            option.onclick = () => {
                for (const btn of group) btn.setAttribute('aria-pressed', String(btn === option));
                update(option);
            };
        }
    }

    const input = byId('sentence');
    const result = byId('result');
    let suffix = '喵';
    function preview() {
        const text = input.value;
        result.replaceChildren();
        if (!text.trim()) {
            result.textContent = '输入一句话，看看会加上什么后缀。';
            return;
        }
        // 只把演示自动补上的字标红。所有输入都作为纯文本展示。
        const parts = text.split(/([。！？；]+)/);
        parts.forEach((part, index) => {
            if (index % 2 || !part.trim() || /[喵嗷啦]\s*$/.test(part)) {
                result.append(part);
                return;
            }
            const word = document.createElement('strong');
            word.textContent = suffix;
            const line = part.trimEnd();
            result.append(line, word, part.slice(line.length));
        });
    }
    input.addEventListener('input', preview);
    choices('suffix', option => { suffix = option.textContent; preview(); });
    preview();

    const cursors = { lake: 'style1', sunset: 'style6', night: 'style3' };
    choices('style', option => {
        const scene = document.querySelector('.scene');
        scene.dataset.view = option.dataset.scene;
        scene.querySelector('.pointer').src = 'cursors/' + cursors[scene.dataset.view] + '.png';
    });

    // 布局演示由本页 CSS 响应两个开关，AI 抽屉只显示随页提供的摘要。
    const toggle = byId('summarize');
    const summary = byId('summary');
    function reveal(show) {
        summary.hidden = !show;
        toggle.setAttribute('aria-expanded', String(show));
        toggle.querySelector('span').textContent = show ? '收起总结' : '总结本帖';
        if (show) byId('hide-summary').focus({ preventScroll: true });
        else toggle.focus({ preventScroll: true });
    }
    toggle.onclick = () => reveal(summary.hidden);
    byId('hide-summary').onclick = () => reveal(false);
    byId('assistant').addEventListener('keydown', event => {
        if (event.key === 'Escape' && !summary.hidden) reveal(false);
    });
})();
