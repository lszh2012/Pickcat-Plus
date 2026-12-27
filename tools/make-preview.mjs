/**
 * 把预览页打成「双击就能开」的单文件：把 ui/panel.js 内联进 HTML。
 * 输出 preview-panel.html（不进发行包）。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(base, 'src/dev/index.html'), 'utf8');
const js = readFileSync(join(base, 'ui/panel.js'), 'utf8');

const out = html.replace(
    /<script src="\/ui\/panel\.js"><\/script>/,
    '<script>\n' + js + '\n</script>'
);

if (out === html) {
    console.error('[preview] 没找到 <script src="/ui/panel.js">，检查 src/dev/index.html');
    process.exit(1);
}

writeFileSync(join(base, 'preview-panel.html'), out, 'utf8');
console.log('[preview] preview-panel.html ' + (out.length / 1024).toFixed(1) + ' KB（双击打开）');
