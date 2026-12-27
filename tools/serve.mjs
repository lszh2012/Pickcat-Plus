/** 本地预览服务：只服务项目根目录，禁用缓存。 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || 8805);

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml'
};

createServer(async (req, res) => {
    const url = (req.url || '/').split('?')[0];
    const rel = url === '/' ? '/src/dev/index.html' : url;
    const file = resolve(join(base, rel));
    if (!file.startsWith(base)) {
        res.writeHead(403).end('forbidden');
        return;
    }
    try {
        const data = await readFile(file);
        res.writeHead(200, {
            'content-type': TYPES[extname(file)] || 'application/octet-stream',
            'cache-control': 'no-store, no-cache, must-revalidate'
        });
        res.end(data);
    } catch {
        res.writeHead(404).end('not found');
    }
}).listen(port, '127.0.0.1', () => {
    console.log('[serve] http://127.0.0.1:' + port + '/');
});
