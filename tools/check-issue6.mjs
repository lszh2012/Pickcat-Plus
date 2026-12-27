// issue #6 的离线回归用例。直接运行扩展使用的函数和后台监听器。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { checkRequiredFiles } from './required-files.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const source = read('content.js');
const begin = source.indexOf('function suffixOffsets(');
const end = source.indexOf('function initSuffixModule(');
assert.ok(begin >= 0 && end > begin);
const offsets = runInNewContext(source.slice(begin, end) + '\nsuffixOffsets');

function apply(text, mode, word, caret) {
  const positions = offsets(text, [word], mode, caret);
  for (const i of positions.reverse()) text = text.slice(0, i) + word + text.slice(i);
  return text;
}

for (const fence of ['\x60\x60\x60', '~~~~']) {
  const body = fence + 'js\nconst text = "不改。";\n' + fence;
  assert.equal(apply('介绍\n' + body + '\n结尾', 'line', '喵'), '介绍喵\n' + body + '\n结尾喵');
  assert.equal(apply(body, 'line', '喵', body.indexOf(';')), body);
  assert.equal(apply(body, 'sentence', '喵'), body);
  assert.equal(apply('- ' + body, 'line', '喵'), '- ' + body);
  assert.equal(apply(fence + '\n未结束', 'line', '喵'), fence + '\n未结束');
}
for (const word of ['喵！', '喵。喵。喵。', '嗷？！', '喵']) {
  let draft = '出发。';
  for (let i = 0; i < 10; i++) draft = apply(draft, 'sentence', word);
  assert.equal(draft, '出发' + word + '。');
}
assert.equal(apply('**你好喵**。真的吗？！等等……', 'sentence', '喵'), '**你好喵**。真的吗喵？！等等喵……');
assert.equal(apply('**你好喵**\n下一行  ', 'line', '喵'), '**你好喵**\n下一行喵  ');
assert.equal(apply('甲\n乙\n丙', 'line', '喵', 3), '甲\n乙喵\n丙');

// PP-080 两个页面几乎同时提交不同字段，保留之前存储中的 CSS 和未知字段。
let theme = { colors: { primary: '#123456' }, css: 'article{}', custom: true };
let fail = false;
const listeners = [];
const local = {
  async get() { return { pickcatSiteTheme: structuredClone(theme) }; },
  async set(patch) {
    if (fail) throw Error('模拟存储故障');
    theme = structuredClone(patch.pickcatSiteTheme);
  }
};
const runtime = {
  id: 'test',
  onInstalled: { addListener() {} },
  onMessage: { addListener(fn) { listeners.push(fn); } }
};
runInNewContext(read('background.js'), { chrome: { runtime, storage: { local } }, importScripts() {} });
function patch(delta) {
  return new Promise(resolve => {
    const handled = listeners.some(fn => fn({ type: 'pickcat-theme-patch', delta }, { id: runtime.id }, resolve));
    assert.ok(handled);
  });
}
assert.deepEqual(await Promise.all([
  patch({ colors: { radius: '10px' } }), patch({ colors: { primary: '#ffaa00' } }), patch({ header: { height: '71px' } })
]), [true, true, true]);
assert.deepEqual(theme, {
  colors: { primary: '#ffaa00', radius: '10px' }, css: 'article{}', header: { height: '71px' }, custom: true
});
fail = true;
assert.equal(await patch({ css: 'failed' }), false);
fail = false;
assert.equal(await patch({ css: '' }), true);
assert.equal(theme.css, '');

// 站点在首页和分区页会重设卡片颜色。页面底色和卡片都不能修改菜单、代码块用的共用变量。
const paletteSource = source.slice(source.indexOf('const SITE_THEME_STYLE_ID'), source.indexOf('function applySiteTheme('));
const render = runInNewContext(paletteSource + '\nsiteThemeCss');
assert.equal(render({ colors: {} }), '');
const page = render({ colors: { bg: '#123456' } });
assert.match(page, /\.bg-muted[^{}]*\{background-color:#123456;/);
assert.doesNotMatch(page, /--ui-bg|--ui-card/);
const cards = render({ colors: { card: '#edcba9' } });
assert.match(cards, /class\*="--ui-card-translucent:/);
assert.ok(cards.includes('--ui-card-translucent:#edcba9;'));
assert.doesNotMatch(cards, /--ui-bg|\.bg-muted/);
const shell = render({ colors: { shell: 'blue' }, header: { bg: 'green' } });
assert.match(shell, /header[^{}]*\{background:green;/);
assert.match(shell, /footer[^{}]*\{background-color:blue;/);
assert.doesNotMatch(shell, /--ui-bg-shell/);
const colors = render({ colors: { primary: 'red', text: 'black', muted: 'gray', border: 'silver' } });
for (const rule of ['--ui-primary:red', '--ui-primary-hover:color-mix', '--ui-text:black', '--ui-text-muted:gray',
  '--ui-text-dimmed:gray', '--ui-border:silver', '--ui-border-muted:silver', '--ui-border-accented:silver']) {
  assert.ok(colors.includes(rule), rule);
}

// PP-100 旧主题请求在 Nuxt 挂载前已超时，后来挂载不能把新主题覆盖回去。
let now = 0, onMessage, poll, colorMode;
const win = { addEventListener(_, fn) { onMessage = fn; }, postMessage() {} };
runInNewContext(read('page/theme-main.js'), {
  window: win, Date: { now: () => now },
  document: { getElementById: () => ({ __vue_app__: { config: { globalProperties: { $colorMode: colorMode } } } }) },
  setTimeout(fn) { poll = fn; }, clearTimeout() {}
});
const request = want => onMessage({ data: { __pickcatTheme: 1, id: want, want } });
request('dark');
now = 1300;
colorMode = { preference: 'light' };
poll();
assert.equal(colorMode.preference, 'light');
request('dark');
assert.equal(colorMode.preference, 'dark');

// N-B1 用包含空格与中文的模块路径验证三个开发入口的路径计算，不启动服务器。
for (const name of ['build-panel', 'make-preview', 'serve']) {
  const file = 'tools/' + name + '.mjs';
  const prefix = read(file).split('\n').filter(line => /^(import |const (root|base) =)/.test(line)).join('\n');
  const fixture = new URL('../开发 副本/' + file, import.meta.url);
  const probe = prefix.replaceAll('import.meta.url', JSON.stringify(fixture.href)) + '\nexport default base;';
  const { default: base } = await import('data:text/javascript,' + encodeURIComponent(probe));
  assert.ok(base.endsWith('开发 副本'), file);
}

const manifest = JSON.parse(read('manifest.json'));
for (const missing of ['ui/panel.js', 'icons/icon32.png', 'background.js']) {
  assert.throws(() => checkRequiredFiles(manifest, file => file !== missing), /缺少扩展文件/);
}
console.log('代码围栏、重复处理、主题并发保存、站点配色、过期切换和缺失文件检查通过');
