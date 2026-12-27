// 离线测试。使用内存存储和模拟模型，不需要浏览器、账号或网络。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const listeners = [];
const storage = {};
let failWrite = false;
const local = {
    async get(key) {
        return { [key]: structuredClone(storage[key]) };
    },
    async set(items) {
        if (failWrite) throw Error('模拟存储空间不足');
        Object.assign(storage, structuredClone(items));
    }
};
const env = createContext({
    URL, AbortController, setTimeout, clearTimeout,
    chrome: {
        runtime: { id: 'test', onInstalled: { addListener() {} }, onMessage: { addListener: fn => listeners.push(fn) } },
        storage: { local }
    },
    importScripts: load,
    async fetch(url, { signal, body }) {
        assert.equal(url, 'https://example.invalid/chat');
        const { model } = JSON.parse(body);
        if (model === 'slow') await new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, 20);
            signal.addEventListener('abort', () => {
                clearTimeout(timer);
                reject(signal.reason);
            });
        });
        const usage = model === 'missing' ? null : model === 'total' ? { total_tokens: 14 }
            : { prompt_tokens: 7, completion_tokens: 3 };
        const choice = { message: { content: '测试回复' }, finish_reason: model === 'total' ? 'length' : 'stop' };
        return {
            ok: model !== 'failed', status: model === 'failed' ? 429 : 200,
            text: async () => JSON.stringify({ usage, choices: [choice] })
        };
    }
});
function load(file) {
    runInContext(readFileSync(new URL('../' + file, import.meta.url), 'utf8'), env, { filename: file });
}
load('background.js');
const usage = runInContext('PickcatUsage', env);
assert.equal(usage.normalize({ input_tokens: 4, output_tokens: 8 }).total, 12);
assert.equal(usage.normalize({ total_tokens: 0 }).total, 0);
assert.equal(usage.normalize({ prompt_tokens: 5 }), null);
assert.equal(usage.normalize({ total_tokens: -2 }), null);

// 本地日跨月、跨年，30 天窗口包含当天，不混入上个月的同日。
const first = new Date(2025, 11, 15, 23, 59);
let history = {};
for (let i = 0; i <= 30; i++) {
    const date = new Date(first);
    date.setDate(date.getDate() + i);
    history = usage.record(history, date, 'chat', 'test', { total: 1, in: 1, out: 0 });
}
assert.equal(Object.keys(history).length, 30);
assert(!history['2025-12-15']);
const today = new Date(2026, 0, 14, 23, 59);
for (const days of [1, 7, 30]) assert.equal(usage.summarize(history, days, today).totals.total, days);
assert.equal(usage.summarize(history, 1, new Date(2026, 0, 15)).totals.calls, 0);

function send(documentId, model, feature = 'chat', cancel = false) {
    const payload = { id: 'same-request-id', key: 'test-key', model, feature,
        base: 'https://example.invalid/chat', messages: [{ role: 'user', content: '模拟正文' }] };
    const type = cancel ? 'pickcat-ai-cancel' : 'pickcat-ai';
    return new Promise(resolve => {
        assert(listeners.some(fn => fn({ type, payload }, { id: 'test', documentId }, resolve)));
    });
}
// 不同标签页使用相同请求 ID，停止操作只影响目标页。
const jobs = [send('A', 'slow'), send('B', 'slow')];
assert.equal((await send('A', '', '', true)).aborted, true);
const [cancelled, finished] = await Promise.all(jobs);
assert.equal(cancelled.ok, false);
assert.equal(finished.ok, true);
const jobsByTab = Array.from({ length: 20 }, (_, i) => send('tab' + i, 'test', i % 2 ? 'chat' : 'auto'));
assert((await Promise.all(jobsByTab)).every(r => r.recorded));
assert.equal((await send('C', 'total', 'polish')).finish_reason, 'length');
assert.equal((await send('D', 'missing', 'summary')).usage, null);
assert.equal((await send('E', 'failed')).ok, false);
const snapshot = () => usage.summarize(storage[usage.key], 7);
const { totals, byType, byModel } = snapshot();
assert.deepEqual({ ...totals }, { calls: 23, total: 224, in: 147, out: 63, missing: 1, unsplit: 1 });
assert.equal(byModel[0].total, 200);
assert.equal(byType[0].total, 110);
assert.doesNotMatch(JSON.stringify(storage), /模拟正文|测试回复|test-key|example\.invalid/);

// 写入失败仍然交付回复，后续写入能恢复。
failWrite = true;
const result = await send('F', 'test');
assert(result.ok && !result.recorded);
failWrite = false;
assert((await send('G', 'test')).recorded);
assert.equal(snapshot().totals.calls, 24);
console.log('AI 用量、跨日、并发、取消和存储异常检查通过');
