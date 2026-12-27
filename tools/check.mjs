#!/usr/bin/env node
/**
 * 一条命令跑完全部检查（等同于 CI 里做的事）。
 *
 *   node tools/check.mjs
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { checkRequiredFiles, requiredFiles } from './required-files.mjs';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0;

const syntax = new Set(['dock.js', 'tools/pack.mjs', 'tools/build-panel.mjs', 'tools/make-preview.mjs', 'tools/serve.mjs']);

// 1. manifest 必须是合法 JSON，版本号必须是纯数字
process.stdout.write('\n===== manifest.json =====\n');
try {
  const m = JSON.parse(readFileSync(resolve(ROOT, 'manifest.json'), 'utf8'));
  checkRequiredFiles(m, file => existsSync(resolve(ROOT, file)));
  for (const file of requiredFiles(m)) if (file.endsWith('.js')) syntax.add(file);
  if (!/^\d+\.\d+\.\d+$/.test(String(m.version || ''))) throw new Error('version 必须是 x.y.z：' + m.version);
  console.log('✅ manifest v' + m.version + (m.version_name ? '（' + m.version_name + '）' : ''));
} catch (e) {
  bad++;
  console.log('❌ ' + e.message);
}

// 2. 语法检查
for (const f of syntax) {
  if (!existsSync(resolve(ROOT, f))) {
    bad++;
    console.log('\n缺少脚本 ' + f);
    continue;
  }
  process.stdout.write(`\n===== 语法检查 ${f} =====\n`);
  const r = spawnSync(process.execPath, ['--check', f], { cwd: ROOT, stdio: 'inherit' });
  if (r.status !== 0) bad++;
  else console.log('✅ ' + f);
}

// 3. 旧工坊的残留：整页工坊和社区清单已经删了，代码里不该再指过去
process.stdout.write('\n===== 旧工坊残留 =====\n');
const forbidden = [
  [/workshop\.html/, 'workshop.html 已被删除'],
  [/pickcat-ws["']/, '整页工坊的 pickcat-ws 消息通道已经移除'],
  [/pickcat-open/, '打开扩展内部页面的通道已经移除']
];
let leftover = 0;
for (const f of ['content.js', 'background.js', 'manifest.json']) {
  const p = resolve(ROOT, f);
  if (!existsSync(p)) continue;
  const src = readFileSync(p, 'utf8');
  src.split(/\r?\n/).forEach((line, i) => {
    for (const [re, why] of forbidden) {
      if (re.test(line)) {
        leftover++;
        console.log('❌ ' + f + ':' + (i + 1) + ' ' + why + ' → ' + line.trim().slice(0, 120));
      }
    }
  });
}
if (!leftover) console.log('✅ 没有残留');
bad += leftover;

// 4. 在隔离环境中运行后台行为测试
for (const [label, file] of [['AI 助手', 'tools/check-ai.mjs'], ['安装欢迎页', 'tools/check-welcome.mjs'], ['输入和站点设置', 'tools/check-issue6.mjs']]) {
  process.stdout.write('\n===== ' + label + ' =====\n');
  const result = spawnSync(process.execPath, [file], { cwd: ROOT, stdio: 'inherit' });
  if (result.status !== 0) bad++;
}

if (bad) {
  console.log(`\n❌ 有 ${bad} 项没通过，先修再提交。\n`);
  process.exit(1);
}
console.log('\n🎉 全绿，可以提交了。\n');
