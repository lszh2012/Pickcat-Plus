// 清单直接引用的资源和离线入口。新增 content script 时无需另改一份语法检查列表。
export function requiredFiles(manifest) {
  const files = new Set([
    'manifest.json', manifest.background.service_worker, ...Object.values(manifest.icons),
    'welcome.html', 'ui/welcome.css', 'onboarding.js'
  ]);
  for (const entry of manifest.content_scripts) {
    for (const file of [...(entry.js || []), ...(entry.css || [])]) files.add(file);
  }
  for (const group of manifest.web_accessible_resources || []) {
    for (const pattern of group.resources) if (!pattern.includes('*')) files.add(pattern);
  }
  return files;
}

export function checkRequiredFiles(manifest, exists) {
  const missing = [...requiredFiles(manifest)].filter(file => !exists(file));
  if (missing.length) throw new Error('缺少扩展文件 ' + missing.join('、'));
}
