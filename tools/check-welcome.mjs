// 离线检查安装入口、重看和齿轮提示。无需浏览器或用户数据。
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
const page = read('welcome.html');
assert.ok(!manifest.content_scripts.some(({ js }) => js?.includes('onboarding.js')));
assert.match(page, /<script\b[^>]*\bsrc="onboarding\.js"/);
assert.match(page, /connect-src 'none'/);
assert.ok(page.includes('href="https://shequ.pickcat.com/"'));
for (const [, path] of page.matchAll(/<(?:script|img|link|image)\b[^>]*?\b(?:src|href)="([^"]+)"/g)) {
  assert.doesNotMatch(path, /^(?:[a-z]+:|\/)/i);
  assert.ok(statSync(new URL('../' + path, import.meta.url)).size, path);
}
for (const [, path] of read('ui/welcome.css').matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) {
  assert.match(path, /^\.\.\/cursors\//);
  assert.ok(statSync(new URL('../ui/' + path, import.meta.url)).size, path);
}

const id = 'test';
const url = 'chrome-extension://test/welcome.html';
const opened = [];
const state = { pickcat_onboard_v1: { step: 2 } };
const local = {
  async get(key) { return { [key]: state[key] }; },
  async set(values) { Object.assign(state, values); },
  async remove(key) { delete state[key]; }
};

function startWorker(storage = local) {
  let installed;
  const listeners = [];
  const chrome = {
    storage: { local: storage },
    tabs: { async create(tab) { opened.push(tab.url); } },
    runtime: {
      id, getURL: path => 'chrome-extension://' + id + '/' + path,
      onInstalled: { addListener(fn) { installed = fn; } },
      onMessage: { addListener(fn) { listeners.push(fn); } }
    }
  };
  runInNewContext(read(manifest.background.service_worker), { chrome, importScripts() {} });
  return {
    installed,
    send(type, sender = id) {
      return new Promise(resolve => {
        const handled = listeners.some(fn => fn({ type }, { id: sender }, resolve));
        if (!handled) resolve(undefined);
      });
    }
  };
}

const worker = startWorker();
for (const reason of ['update', 'chrome_update']) await worker.installed({ reason });
assert.equal(opened.length, 0);
assert.equal(await worker.send('pickcat-gear-hint'), false);
assert.equal(await worker.send('pickcat-welcome', 'other'), undefined);
await worker.installed({ reason: 'install' });
assert.deepEqual(opened, [url]);
assert.equal(await worker.send('pickcat-gear-hint', 'other'), undefined);
const claims = await Promise.all([worker.send('pickcat-gear-hint'), worker.send('pickcat-gear-hint')]);
assert.equal(claims.filter(Boolean).length, 1);

const restarted = startWorker();
assert.equal(await restarted.send('pickcat-gear-hint'), false);
assert.equal(await restarted.send('pickcat-welcome'), true);
assert.deepEqual(opened, [url, url]);
assert.equal(await restarted.send('pickcat-gear-hint'), false);
assert.deepEqual(state, { pickcat_onboard_v1: { step: 2 } });

// 即使一次性提示存不下来，安装页仍然可用。
await startWorker({ async set() { throw new Error('storage unavailable'); } }).installed({ reason: 'install' });
assert.deepEqual(opened, [url, url, url]);
console.log('欢迎页本地资源、安装与升级、重看、多标签页提示检查通过');
