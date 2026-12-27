/**
 * 面板构建：tokens.css + ui.css 内联成 __PC_CSS，再用 tsc --outFile 拼成单文件。
 * 不用打包器：沙箱里 esbuild 起子进程会 EPERM。
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const base = join(root, '..');
const outDir = join(base, 'dist');
const bodyFile = join(outDir, '.panel.body.js');
const uiDir = join(base, 'ui');
const outFile = join(uiDir, 'panel.js');

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
if (!existsSync(uiDir)) mkdirSync(uiDir, { recursive: true });

/* 1. CSS */
const css = [
    readFileSync(join(base, 'src/ui/tokens.css'), 'utf8'),
    readFileSync(join(base, 'src/ui/ui.css'), 'utf8')
].join('\n');

const banner =
    '/* PICKCAT Plus 设置面板 · 由 src/ 构建，不要直接改这个文件 */\n' +
    'const __PC_CSS = ' + JSON.stringify(css) + ';\n';

/* 2. tsc */
execFileSync(
    process.execPath,
    [join(base, 'node_modules/typescript/lib/tsc.js'), '-p', join(base, 'tsconfig.build.json')],
    { stdio: 'inherit', cwd: base }
);

/* 3. 合并 */
const body = readFileSync(bodyFile, 'utf8');
writeFileSync(outFile, banner + body, 'utf8');
unlinkSync(bodyFile);

const bytes = readFileSync(outFile).length;
console.log('[build-panel] ui/panel.js ' + (bytes / 1024).toFixed(1) + ' KB');
