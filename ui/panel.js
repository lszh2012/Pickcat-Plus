/* PICKCAT Plus 设置面板 · 由 src/ 构建，不要直接改这个文件 */
const __PC_CSS = "/* PICKCAT Plus 设置面板 · 设计令牌\n * 视觉基线参考 BewlyBewly（MIT）：单一灰相、inset 边光、玻璃、四档阴影。\n * 所有组件只允许使用这里的变量；新增颜色请先加变量再加用法。\n */\n\n:host {\n  /* 主题色（由 theme.ts 注入，默认品牌红） */\n  --pc-accent: #fa322d;\n  --pc-accent-10: color-mix(in oklab, var(--pc-accent), transparent 90%);\n  --pc-accent-20: color-mix(in oklab, var(--pc-accent), transparent 80%);\n  --pc-accent-30: color-mix(in oklab, var(--pc-accent), transparent 70%);\n  --pc-accent-40: color-mix(in oklab, var(--pc-accent), transparent 60%);\n  --pc-accent-50: color-mix(in oklab, var(--pc-accent), transparent 50%);\n  --pc-accent-60: color-mix(in oklab, var(--pc-accent), transparent 40%);\n  --pc-accent-80: color-mix(in oklab, var(--pc-accent), transparent 20%);\n\n  /* 语义色 */\n  --pc-info: hsl(198 93% 60%);\n  --pc-success: hsl(164 60% 40%);\n  --pc-warning: hsl(48 90% 53%);\n  --pc-error: hsl(358 75% 59%);\n\n  /* 关于页链接品牌色（GitHub / Gitee / MOSS / Pickcat adds Union；pickcat 用主题色） */\n  --pc-brand-github: hsl(217 19% 18%);\n  --pc-brand-gitee: hsl(358 75% 45%);\n  --pc-brand-moss: hsl(42 81% 38%);\n  --pc-brand-union: hsl(243 75% 59%);\n\n  /* 尺寸与圆角（由「外观」里的圆角档位覆盖） */\n  --pc-radius: 12px;\n  --pc-radius-half: 6px;\n  --pc-radius-full: 999px;\n  --pc-font: 14.8px;\n  --pc-gap: 16px;\n\n  /* 亚克力（模糊/饱和度由「外观」滑杆覆盖；噪声由「亚克力噪声」滑杆覆盖）\n   * 参考 Windows 亚克力四层：背景模糊 → 亮度 → 中性色 tint → 细噪声。\n   * 模糊基准 30px 是 WinUI AcrylicBrush 的量级，别随意改小，否则不像亚克力。 */\n  --pc-blur: 30px;\n  --pc-sat: 125%;\n  --pc-bright: 1.04;\n  --pc-akr: blur(var(--pc-blur)) saturate(var(--pc-sat)) brightness(var(--pc-bright));\n  --pc-noise: 0.035;\n  --pc-noise-img: url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='160' height='160' filter='url(%23n)' opacity='0.6'/></svg>\");\n\n  /* 中性灰：单一色相，四档透明度 */\n  --pc-fill-1: rgb(131 131 145 / 15%);\n  --pc-fill-2: rgb(131 131 145 / 30%);\n  --pc-fill-3: rgb(131 131 145 / 45%);\n  --pc-fill-4: rgb(131 131 145 / 60%);\n  --pc-fill-alt: rgb(255 255 255 / 58%);\n  --pc-border: rgb(131 131 145 / 18%);\n\n  /* 文字四级 */\n  --pc-text-1: hsl(217 19% 10%);\n  --pc-text-2: hsl(215 19% 24% / 80%);\n  --pc-text-3: hsl(215 19% 28% / 60%);\n  --pc-text-4: hsl(215 19% 36% / 40%);\n\n  /* 底色：中性灰 tint（不跟着主题色走），靠 blur 与噪声做出亚克力质感 */\n  --pc-bg: hsl(240 31% 96%);\n  --pc-content: hsl(0 0% 96% / 0.55);\n  --pc-content-solid: hsl(0 0% 100%);\n  --pc-elevated: hsl(0 0% 100% / 0.84);\n  --pc-elevated-solid: hsl(0 0% 100%);\n\n  /* 遮罩：亮色下别把页面压得太黑，不然玻璃看起来发灰 */\n  --pc-mask: rgb(18 20 26 / 0.3);\n\n  /* 阴影四档 + 边光 */\n  --pc-shadow-1: 0 4px 6px -1px rgb(0 0 0 / 0.08), 0 2px 4px -2px rgb(0 0 0 / 0.04);\n  --pc-shadow-2: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.06);\n  --pc-shadow-3: 0 20px 25px -5px rgb(0 0 0 / 0.12), 0 8px 10px -6px rgb(0 0 0 / 0.08);\n  --pc-shadow-4: 0 34px 50px -20px rgb(0 0 0 / 0.14), 0 32px 45px -12px rgb(0 0 0 / 0.1),\n    0 30px 40px -8px rgb(0 0 0 / 0.12);\n  --pc-edge: inset 1.5px 1.5px 1px -0.5px rgb(255 255 255 / 0.78),\n    inset -1.5px -1.5px 1px -0.5px rgb(255 255 255 / 0.42), inset 0 0 16px rgb(255 255 255 / 0.42);\n\n  /* 动效 */\n  --pc-ease: cubic-bezier(0.25, 0.15, 0.29, 1.51);\n  --pc-dur: 300ms;\n\n  /* 密度（1 = 标准，0.85 = 紧凑，1.15 = 宽松） */\n  --pc-density: 1;\n}\n\n:host(.pc-dark) {\n  --pc-text-1: hsl(215 19% 98%);\n  --pc-text-2: hsl(215 19% 90% / 80%);\n  --pc-text-3: hsl(215 19% 82% / 60%);\n  --pc-text-4: hsl(215 19% 74% / 40%);\n\n  --pc-brand-github: hsl(217 19% 92%);\n  --pc-brand-gitee: hsl(4 85% 66%);\n  --pc-brand-moss: hsl(42 85% 64%);\n  --pc-brand-union: hsl(243 85% 78%);\n\n  --pc-bg: hsl(230 12% 4%);\n  /* 暗色亚克力：中性深灰 tint，透明度略低于亮色，避免整块糊成黑 */\n  --pc-content: hsl(0 0% 12% / 0.62);\n  --pc-content-solid: hsl(230 14% 19%);\n  --pc-elevated: hsl(230 14% 24% / 0.92);\n  --pc-elevated-solid: hsl(230 14% 24%);\n\n  --pc-border: rgb(131 131 145 / 28%);\n  --pc-fill-alt: rgb(255 255 255 / 8%);\n  --pc-mask: rgb(0 0 0 / 0.55);\n\n  --pc-shadow-1: 0 4px 6px -1px rgb(0 0 0 / 0.18), 0 2px 4px -2px rgb(0 0 0 / 0.14);\n  --pc-shadow-2: 0 10px 15px -3px rgb(0 0 0 / 0.2), 0 4px 6px -4px rgb(0 0 0 / 0.16);\n  --pc-shadow-3: 0 20px 25px -5px rgb(0 0 0 / 0.22), 0 8px 10px -6px rgb(0 0 0 / 0.18);\n  --pc-shadow-4: 0 34px 50px -20px rgb(0 0 0 / 0.24), 0 32px 45px -12px rgb(0 0 0 / 0.2),\n    0 30px 40px -8px rgb(0 0 0 / 0.22);\n  --pc-edge: inset 1px 1px 1px -0.5px rgb(255 255 255 / 0.14),\n    inset -1px -1px 1px -0.5px rgb(255 255 255 / 0.05), inset 0 0 14px rgb(255 255 255 / 0.03);\n\n}\n\n/* 阴影强度档：由 theme.ts 写 .pc-shadow-none / .pc-shadow-strong */\n:host(.pc-shadow-none) {\n  --pc-shadow-1: 0 0 0 transparent;\n  --pc-shadow-2: 0 0 0 transparent;\n  --pc-shadow-3: 0 0 0 transparent;\n  --pc-shadow-4: 0 0 0 transparent;\n  --pc-edge: 0 0 0 transparent;\n}\n\n:host(.pc-shadow-strong) {\n  --pc-shadow-1: 0 6px 10px -2px rgb(0 0 0 / 0.14), 0 3px 6px -3px rgb(0 0 0 / 0.1);\n  --pc-shadow-2: 0 16px 24px -6px rgb(0 0 0 / 0.2), 0 6px 10px -6px rgb(0 0 0 / 0.14);\n}\n\n:host(.pc-shadow-soft) {\n  --pc-shadow-3: 0 10px 18px -8px rgb(0 0 0 / 0.08);\n  --pc-shadow-4: 0 18px 28px -14px rgb(0 0 0 / 0.1), 0 10px 18px -10px rgb(0 0 0 / 0.06);\n  --pc-edge: 0 0 0 transparent;\n}\n\n* {\n  box-sizing: border-box;\n}\n\n.pc-root {\n  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans SC', 'PingFang SC',\n    'Microsoft YaHei', sans-serif;\n  font-size: var(--pc-font);\n  color: var(--pc-text-1);\n  -webkit-font-smoothing: antialiased;\n}\n\n/* 组件样式：全部基于 tokens.css 的变量，不写死颜色。 */\n\n/* ---------- 外壳 ---------- */\n.pc-mask {\n  position: fixed;\n  inset: 0;\n  z-index: 2147483100;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  background: var(--pc-mask);\n  opacity: 0;\n  pointer-events: none;\n  transition: opacity var(--pc-dur) ease;\n}\n.pc-mask.pc-open {\n  opacity: 1;\n  pointer-events: auto;\n}\n\n/* 窗口 + 左侧悬浮导航的整体 */\n.pc-wrap {\n  position: relative;\n  display: flex;\n  margin-left: 44px;\n}\n\n.pc-win {\n  position: relative;\n  z-index: 1;\n  display: flex;\n  flex-direction: column;\n  /* 跟随视口，不写死像素：页面缩放/大屏时会自动变宽变高 */\n  width: min(1320px, calc(100vw - 120px));\n  height: min(920px, calc(100vh - 64px));\n  border-radius: var(--pc-radius);\n  background: var(--pc-content);\n  border: 1px solid var(--pc-border);\n  backdrop-filter: var(--pc-akr);\n  /* 亚克力只保留外投影：不要内阴影，也不要窗外柔光 */\n  box-shadow: var(--pc-shadow-4);\n  overflow: hidden;\n  transform: scale(0.98);\n  opacity: 0;\n  transition: transform var(--pc-dur) var(--pc-ease), opacity var(--pc-dur) ease;\n}\n\n/* 窗口内的顶部高光与内侧亮边都去掉（用户要求：不要白色内阴影） */\n\n/* 亚克力噪声层：盖在窗口底色上、内容之下；pointer-events 关掉，不影响点击 */\n.pc-win::after {\n  content: '';\n  position: absolute;\n  inset: 0;\n  z-index: 3;\n  pointer-events: none;\n  border-radius: inherit;\n  background-image: var(--pc-noise-img);\n  background-size: 160px 160px;\n  opacity: var(--pc-noise);\n  mix-blend-mode: overlay;\n}\n\n.pc-mask.pc-open .pc-win {\n  transform: scale(1);\n  opacity: 1;\n}\n\n.pc-head {\n  position: relative;\n  z-index: 4;\n  flex: 0 0 auto;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 20px 24px 14px;\n  font-size: 1.25rem;\n  font-weight: 700;\n}\n\n.pc-head-actions {\n  display: flex;\n  align-items: center;\n  gap: 2px;\n}\n\n.pc-close,\n.pc-head-btn {\n  position: relative;\n  z-index: 1;\n  width: 32px;\n  height: 32px;\n  display: grid;\n  place-items: center;\n  border: 0;\n  border-radius: var(--pc-radius-half);\n  background: transparent;\n  color: var(--pc-text-1);\n  opacity: .72;\n  cursor: pointer;\n  /* 只过渡底色：color 挂 transition 时，明暗切换会让它停在旧值（浅色面板上出现白叉） */\n  transition: background var(--pc-dur) ease;\n}\n.pc-close:hover,\n.pc-head-btn:hover {\n  background: var(--pc-fill-2);\n  color: var(--pc-text-1);\n}\n\n.pc-head-btn svg {\n  pointer-events: none;\n}\n\n.pc-body {\n  position: relative;\n  z-index: 4;\n  flex: 1 1 auto;\n  overflow-y: auto;\n  overflow-x: hidden;\n  padding: 4px 24px calc(24px * var(--pc-density));\n  scrollbar-width: thin;\n  scrollbar-color: var(--pc-fill-3) transparent;\n  /* 滚动时内容在上/下边缘淡出，替代硬边 */\n  -webkit-mask-image: linear-gradient(\n    to bottom,\n    transparent 0,\n    #000 20px,\n    #000 calc(100% - 26px),\n    transparent 100%\n  );\n  mask-image: linear-gradient(\n    to bottom,\n    transparent 0,\n    #000 20px,\n    #000 calc(100% - 26px),\n    transparent 100%\n  );\n}\n.pc-body::-webkit-scrollbar {\n  width: 8px;\n}\n.pc-body::-webkit-scrollbar-thumb {\n  background: var(--pc-fill-3);\n  border-radius: 4px;\n}\n.pc-body::-webkit-scrollbar-track {\n  background: transparent;\n}\n\n/* 内容底部不再需要额外渐变：滚动边界已由 .pc-body 的 mask 处理 */\n\n/* ---------- 左侧悬浮胶囊导航 ---------- */\n.pc-rail {\n  position: absolute;\n  left: -44px;\n  top: 50%;\n  transform: translateY(-50%);\n  /* 必须在窗口之上：窗口有 backdrop-filter，会自己开一个层叠上下文 */\n  z-index: 2;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding: 8px;\n  border: 1px solid var(--pc-border);\n  border-radius: 30px;\n  /* 常态就有玻璃底，不然只有一圈图标浮在页面上 */\n  background: var(--pc-elevated);\n  backdrop-filter: var(--pc-akr);\n  box-shadow: var(--pc-edge), var(--pc-shadow-4);\n  overflow: hidden;\n  transition: transform var(--pc-dur) var(--pc-ease), background var(--pc-dur) ease;\n}\n.pc-rail:hover {\n  transform: translateY(-50%) scale(1.04);\n}\n\n.pc-rail-item {\n  position: relative;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  width: 40px;\n  height: 40px;\n  padding: 0 10px;\n  border: 0;\n  border-radius: 30px;\n  background: transparent;\n  color: var(--pc-text-2);\n  cursor: pointer;\n  overflow: hidden;\n  white-space: nowrap;\n  transition: width var(--pc-dur) ease, background var(--pc-dur) ease, color var(--pc-dur) ease;\n}\n.pc-rail:hover .pc-rail-item {\n  width: 186px;\n}\n.pc-rail-item svg {\n  flex: 0 0 20px;\n  width: 20px;\n  height: 20px;\n}\n/* 实心图标只在选中时出现 */\n.pc-rail-item .pc-ico-solid {\n  display: none;\n}\n.pc-rail-item.pc-on .pc-ico-line {\n  display: none;\n}\n.pc-rail-item.pc-on .pc-ico-solid {\n  display: block;\n}\n.pc-rail-item .pc-rail-text {\n  font-size: 0.9375rem;\n  opacity: 0;\n  transition: opacity var(--pc-dur) ease;\n}\n.pc-rail:hover .pc-rail-item .pc-rail-text {\n  opacity: 1;\n}\n.pc-rail-item:hover {\n  background: var(--pc-fill-2);\n  color: var(--pc-text-1);\n}\n/* 选中项：实心主题色 + 白字（照 Bewly 的做法，不做左侧小竖条） */\n.pc-rail-item.pc-on {\n  background: var(--pc-accent);\n  color: #fff;\n}\n.pc-rail-item.pc-on:hover {\n  background: var(--pc-accent);\n  color: #fff;\n}\n\n/* 右侧有胶囊时，窗口两侧各让出 100px，免得胶囊探出屏幕 */\n.pc-wrap.pc-has-right .pc-win {\n  width: min(1320px, calc(100vw - 220px));\n}\n\n/* 右侧胶囊：跟左边镜像——贴窗口右边缘，悬停时向左展开 */\n.pc-rail-right {\n  left: auto;\n  right: -44px;\n}\n.pc-rail-right .pc-rail-item {\n  flex-direction: row-reverse;\n}\n.pc-rail-right .pc-rail-item .pc-rail-text {\n  text-align: right;\n}\n/* 右侧是「动作」不是「分区」，不做常亮选中态 */\n.pc-rail-right .pc-rail-item.pc-on {\n  background: transparent;\n  color: var(--pc-text-2);\n}\n.pc-rail-right .pc-rail-item.pc-on .pc-ico-line {\n  display: block;\n}\n.pc-rail-right .pc-rail-item.pc-on .pc-ico-solid {\n  display: none;\n}\n\n/* ---------- 分组与行 ---------- */\n.pc-group + .pc-group {\n  margin-top: calc(24px * var(--pc-density));\n}\n.pc-group-title {\n  margin: 0;\n  font-size: 1rem;\n  font-weight: 700;\n}\n.pc-group-desc {\n  margin: 4px 0 0;\n  font-size: 0.875rem;\n  color: var(--pc-text-2);\n}\n.pc-card {\n  margin: 8px -16px 0;\n  padding: 0 16px;\n  border-radius: var(--pc-radius);\n  background: var(--pc-fill-alt);\n  border: 1px solid var(--pc-border);\n  /* 卡片自己也糊一层，避免背后的文字在卡片里看得清 */\n  backdrop-filter: blur(calc(var(--pc-blur) * 0.6)) saturate(var(--pc-sat));\n  box-shadow: var(--pc-edge), var(--pc-shadow-1);\n}\n\n.pc-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  padding: calc(16px * var(--pc-density)) 0;\n  font-size: 1rem;\n}\n.pc-row + .pc-row {\n  border-top: 1px solid var(--pc-border);\n}\n.pc-row-l {\n  width: 71.4%;\n  min-width: 0;\n}\n.pc-row-title {\n  color: var(--pc-text-1);\n}\n.pc-desc {\n  margin-top: 4px;\n  font-size: 0.875rem;\n  line-height: 1.55;\n  color: var(--pc-text-2);\n}\n.pc-desc.pc-danger {\n  color: var(--pc-error);\n}\n.pc-row-r {\n  width: 28.6%;\n  display: flex;\n  justify-content: flex-end;\n  align-items: center;\n  gap: 8px;\n  flex: 0 0 auto;\n}\n.pc-row-bottom {\n  margin-top: 12px;\n}\n\n/* ---------- 开关 ---------- */\n.pc-switch {\n  --w: 50px;\n  --hgt: 25px;\n  --bw: 2px;\n  position: relative;\n  display: inline-block;\n  width: var(--w);\n  height: var(--hgt);\n  cursor: pointer;\n  flex: 0 0 auto;\n}\n.pc-switch input {\n  position: absolute;\n  opacity: 0;\n  pointer-events: none;\n}\n.pc-switch .pc-track {\n  position: relative;\n  display: block;\n  width: var(--w);\n  height: var(--hgt);\n  border: var(--bw) solid var(--pc-border);\n  border-radius: var(--pc-radius-full);\n  background: var(--pc-fill-1);\n  transition: background var(--pc-dur) ease, border-color var(--pc-dur) ease;\n}\n.pc-switch .pc-thumb {\n  position: absolute;\n  top: calc(-1 * var(--bw));\n  left: calc(-1 * var(--bw));\n  width: calc(var(--hgt) - var(--bw));\n  height: calc(var(--hgt) - var(--bw));\n  border: var(--bw) solid var(--pc-border);\n  border-radius: var(--pc-radius-full);\n  background: #fff;\n  transition: transform 0.3s var(--pc-ease), border-color var(--pc-dur) ease;\n}\n.pc-switch:hover .pc-track {\n  background: var(--pc-fill-2);\n}\n.pc-switch input:checked + .pc-track {\n  background: var(--pc-accent-60);\n  border-color: var(--pc-accent);\n}\n.pc-switch:hover input:checked + .pc-track {\n  background: var(--pc-accent-80);\n  box-shadow: 0 0 6px 2px var(--pc-accent-40), inset 0 0 6px var(--pc-accent-30);\n}\n.pc-switch input:checked + .pc-track .pc-thumb {\n  transform: translateX(calc(var(--w) - var(--hgt)));\n  border-color: var(--pc-accent);\n}\n.pc-switch input:active + .pc-track .pc-thumb {\n  transform: scale(0.92);\n}\n.pc-switch input:disabled + .pc-track {\n  opacity: 0.4;\n  cursor: not-allowed;\n}\n\n/* ---------- 下拉 ---------- */\n.pc-select {\n  position: relative;\n  width: 100%;\n}\n.pc-select-btn {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  width: 100%;\n  padding: 8px 14px;\n  border: 0;\n  border-radius: var(--pc-radius);\n  background: var(--pc-fill-1);\n  color: var(--pc-text-1);\n  font: inherit;\n  cursor: pointer;\n  transition: box-shadow var(--pc-dur) ease, background var(--pc-dur) ease;\n}\n.pc-select-btn:hover {\n  background: var(--pc-fill-2);\n}\n.pc-select.pc-open .pc-select-btn {\n  box-shadow: 0 0 0 2px var(--pc-accent);\n}\n.pc-select-label {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.pc-select-arrow {\n  width: 7px;\n  height: 7px;\n  border: solid var(--pc-fill-4);\n  border-width: 0 2px 2px 0;\n  transform: rotate(45deg) translateY(-2px);\n  transition: transform var(--pc-dur) ease, border-color var(--pc-dur) ease;\n}\n.pc-select.pc-open .pc-select-arrow {\n  border-color: var(--pc-accent);\n  transform: rotate(-135deg) translateY(-2px);\n}\n.pc-select-menu {\n  font-size: var(--pc-font);\n  line-height: 1.5;\n  /* 位置由 controls.ts 按按钮的 rect 以 fixed 写死（挂在 shadow root 上），\n     这样不会被 .pc-body 的裁剪和后面的行盖住 */\n  position: fixed;\n  z-index: 2147483400;\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  padding: 8px;\n  max-height: 300px;\n  overflow-y: auto;\n  border-radius: var(--pc-radius);\n  background: var(--pc-elevated);\n  backdrop-filter: var(--pc-akr);\n  box-shadow: var(--pc-edge), var(--pc-shadow-3);\n  transform-origin: top center;\n  animation: pc-dropdown var(--pc-dur) ease;\n}\n.pc-select-item {\n  padding: 8px 10px;\n  border-radius: var(--pc-radius-half);\n  color: var(--pc-text-1);\n  cursor: pointer;\n  transition: background var(--pc-dur) ease;\n}\n.pc-select-item:hover {\n  background: var(--pc-fill-2);\n}\n.pc-select-item.pc-on {\n  color: var(--pc-accent);\n}\n\n/* ---------- 输入 ---------- */\n.pc-input {\n  width: 100%;\n  padding: 8px 12px;\n  border: 0;\n  border-radius: var(--pc-radius);\n  background: var(--pc-fill-1);\n  color: var(--pc-text-1);\n  font: inherit;\n  outline: none;\n  transition: box-shadow var(--pc-dur) ease;\n}\n.pc-input::placeholder {\n  color: var(--pc-text-4);\n}\n.pc-input:focus {\n  box-shadow: 0 0 0 2px var(--pc-accent);\n}\n\n/* ---------- 滑杆 ---------- */\n.pc-slider {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  width: 100%;\n}\n.pc-slider input[type='range'] {\n  flex: 1 1 auto;\n  height: 4px;\n  appearance: none;\n  border-radius: 2px;\n  background: var(--pc-fill-2);\n  outline: none;\n}\n.pc-slider input[type='range']::-webkit-slider-thumb {\n  appearance: none;\n  width: 14px;\n  height: 14px;\n  border-radius: 50%;\n  background: #fff;\n  border: 2px solid var(--pc-accent);\n  cursor: pointer;\n  transition: transform var(--pc-dur) var(--pc-ease);\n}\n.pc-slider input[type='range']::-webkit-slider-thumb:hover {\n  transform: scale(1.15);\n}\n.pc-slider-value {\n  min-width: 44px;\n  text-align: right;\n  font-size: 0.8125rem;\n  color: var(--pc-text-2);\n  font-variant-numeric: tabular-nums;\n}\n\n/* ---------- 按钮 ---------- */\n.pc-btn {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  padding: 8px 16px;\n  border: 0;\n  border-radius: var(--pc-radius);\n  background: var(--pc-fill-1);\n  color: var(--pc-text-1);\n  font: inherit;\n  cursor: pointer;\n  transition: background var(--pc-dur) ease, transform 0.15s ease, box-shadow var(--pc-dur) ease;\n}\n.pc-btn:hover {\n  background: var(--pc-fill-2);\n}\n.pc-btn:active {\n  transform: scale(0.97);\n}\n.pc-btn.pc-primary {\n  background: var(--pc-accent);\n  color: #fff;\n  box-shadow: var(--pc-edge);\n}\n.pc-btn.pc-primary:hover {\n  background: var(--pc-accent-80);\n}\n.pc-btn.pc-ghost {\n  background: transparent;\n  color: var(--pc-text-2);\n}\n.pc-btn.pc-ghost:hover {\n  background: var(--pc-fill-1);\n  color: var(--pc-text-1);\n}\n.pc-btn.pc-block {\n  width: 100%;\n}\n.pc-btn:disabled {\n  opacity: 0.4;\n  cursor: not-allowed;\n}\n\n/* ---------- 提示 ---------- */\n.pc-tip {\n  position: relative;\n  display: inline-flex;\n}\n.pc-tip[data-tip]:hover::after {\n  content: attr(data-tip);\n  position: absolute;\n  left: 50%;\n  bottom: calc(100% + 8px);\n  transform: translateX(-50%);\n  padding: 6px 10px;\n  border-radius: var(--pc-radius-half);\n  background: var(--pc-elevated-solid);\n  color: var(--pc-text-1);\n  font-size: 0.8125rem;\n  white-space: nowrap;\n  box-shadow: var(--pc-edge), var(--pc-shadow-2);\n  pointer-events: none;\n  z-index: 6;\n}\n\n/* ---------- 弹窗 ---------- */\n.pc-dialog-mask {\n  position: absolute;\n  inset: 0;\n  z-index: 10;\n  display: grid;\n  place-items: center;\n  background: rgb(0 0 0 / 0.45);\n  animation: pc-fade var(--pc-dur) ease;\n}\n.pc-dialog {\n  width: min(560px, 86%);\n  max-height: 70%;\n  display: flex;\n  flex-direction: column;\n  border-radius: var(--pc-radius);\n  background: var(--pc-elevated);\n  backdrop-filter: var(--pc-akr);\n  box-shadow: var(--pc-edge), var(--pc-shadow-4);\n  animation: pc-pop var(--pc-dur) var(--pc-ease);\n}\n.pc-dialog-head {\n  padding: 18px 20px 10px;\n  font-size: 1.0625rem;\n  font-weight: 700;\n}\n.pc-dialog-body {\n  padding: 0 20px 8px;\n  overflow-y: auto;\n  color: var(--pc-text-2);\n  line-height: 1.6;\n}\n.pc-dialog-foot {\n  display: flex;\n  justify-content: flex-end;\n  gap: 8px;\n  padding: 12px 20px 18px;\n}\n\n/* ---------- 动效 ---------- */\n@keyframes pc-fade {\n  from {\n    opacity: 0;\n  }\n}\n@keyframes pc-pop {\n  from {\n    opacity: 0;\n    transform: scale(1.05);\n  }\n}\n@keyframes pc-dropdown {\n  from {\n    opacity: 0;\n    transform: scale(0.95) translateY(-8px);\n    filter: blur(4px);\n  }\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .pc-rail,\n  .pc-rail-item,\n  .pc-win,\n  .pc-select-menu,\n  .pc-dialog,\n  .pc-switch .pc-track,\n  .pc-switch .pc-thumb {\n    transition-duration: 1ms !important;\n    animation-duration: 1ms !important;\n  }\n}\n\n/* 窄屏：窗口铺满，侧栏回到窗口内部 */\n@media (max-width: 1100px) {\n  .pc-wrap {\n    margin-left: 0;\n  }\n  .pc-win, .pc-wrap.pc-has-right .pc-win {\n    width: 100vw;\n    height: 100dvh;\n    border-radius: 0;\n  }\n  .pc-head { padding: 12px 16px 8px; }\n  .pc-body { margin-top: 64px; }\n  .pc-rail, .pc-rail:hover {\n    top: 56px;\n    left: 12px;\n    right: auto;\n    max-width: calc(100vw - 192px);\n    transform: none;\n    flex-direction: row;\n    overflow-x: auto;\n    scrollbar-width: none;\n  }\n  .pc-rail-right, .pc-rail-right:hover {\n    left: auto;\n    right: 12px;\n    max-width: none;\n  }\n  .pc-rail-item { flex: none; }\n  .pc-rail:hover .pc-rail-item {\n    width: 40px;\n  }\n  .pc-rail-item .pc-rail-text {\n    display: none;\n  }\n}\n@media (max-width: 640px) {\n  .pc-rail-right { display: none; }\n  .pc-rail:not(.pc-rail-right) { max-width: calc(100vw - 24px); }\n  .pc-body { padding-inline: 12px; }\n  .pc-row { flex-wrap: wrap; gap: 8px; }\n  .pc-row-l { flex: 1 1 160px; }\n  .pc-row-r { width: auto; max-width: 100%; flex-wrap: wrap; }\n  .pc-btn-row, .pc-field { flex-wrap: wrap; }\n}\n\n/* ---------- 颜色行 / 滑杆 / 文本域 / 列表 ---------- */\n.pc-row:has(.pc-color-box) .pc-row-r {\n  width: min(240px, 100%);\n}\n@media (max-width: 640px) {\n  .pc-row:has(.pc-color-box) .pc-row-r {\n    width: 100%;\n  }\n}\n.pc-color-box {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n  min-width: 0;\n}\n.pc-color-box .pc-input {\n  flex: 1;\n  min-width: 0;\n  height: 40px;\n  border-radius: 8px;\n}\n.pc-color-eye {\n  position: relative;\n  display: grid;\n  place-items: center;\n  flex: 0 0 40px;\n  height: 40px;\n  border: 1px solid var(--pc-border);\n  border-radius: 8px;\n  background: var(--pc-fill-1);\n  color: var(--pc-text-1);\n}\n.pc-color-eye::before {\n  content: '';\n  position: absolute;\n  inset: auto 8px 4px;\n  height: 4px;\n  border-radius: 8px;\n  background: var(--pc-picked, transparent);\n}\n.pc-color-eye:hover {\n  background: var(--pc-fill-2);\n}\n.pc-color-eye:has(:focus-visible) {\n  outline: 2px solid var(--pc-accent);\n  outline-offset: 2px;\n}\n.pc-color {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  padding: 0;\n  margin: 0;\n  opacity: 0;\n  cursor: pointer;\n}\n.pc-range {\n  flex: 1;\n  min-width: 80px;\n  height: 22px;\n  margin: 0;\n  accent-color: var(--pc-accent);\n  background: transparent;\n  cursor: pointer;\n}\n.pc-hint {\n  font-size: 0.8125rem;\n  color: var(--pc-text-2);\n  white-space: nowrap;\n}\n.pc-textarea {\n  width: 100%;\n  box-sizing: border-box;\n  padding: 10px 12px;\n  border: 1px solid var(--pc-border);\n  border-radius: var(--pc-radius-half);\n  background: var(--pc-fill-1);\n  color: var(--pc-text-1);\n  font: 12px/1.6 ui-monospace, SFMono-Regular, Consolas, monospace;\n  resize: vertical;\n}\n.pc-file {\n  font-size: 0.8125rem;\n  color: var(--pc-text-2);\n}\n.pc-editors {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n}\n.pc-editor-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 8px 0;\n}\n.pc-editor-row + .pc-editor-row {\n  border-top: 1px solid var(--pc-border);\n}\n.pc-editor-name {\n  flex: 1;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-size: 0.9375rem;\n  color: var(--pc-text-1);\n}\n.pc-editor-ops {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n.pc-editor-drag {\n  flex: none;\n  width: 16px;\n  color: var(--pc-text-4);\n  cursor: grab;\n  user-select: none;\n  letter-spacing: -1px;\n}\n.pc-editor-row {\n  cursor: default;\n}\n.pc-editor-row.pc-dragging {\n  opacity: 0.45;\n}\n.pc-editor-row.pc-dropping {\n  box-shadow: inset 0 2px 0 var(--pc-accent);\n}\n.pc-editor-edit {\n  padding: 8px 0 12px 24px;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n\n/* ---------- 只读信息表 ---------- */\n.pc-kv {\n  width: 100%;\n}\n.pc-kv-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  padding: 6px 0;\n  font-size: 0.9375rem;\n}\n.pc-kv-row + .pc-kv-row {\n  border-top: 1px solid var(--pc-border);\n}\n.pc-kv-k {\n  color: var(--pc-text-2);\n}\n.pc-kv-v {\n  color: var(--pc-text-1);\n  font-weight: 600;\n}\n.pc-btn-row {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 10px;\n}\n.pc-row-bottom {\n  margin-top: 6px;\n  font-size: 0.8125rem;\n  color: var(--pc-text-2);\n}\n\n/* ---------- 整行字段（输入框 + 按钮） ---------- */.pc-field {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n}\n.pc-field .pc-input {\n  flex: 1;\n  min-width: 0;\n}\n.pc-notice {\n  margin-bottom: 12px;\n  padding: 10px 12px;\n  border: 1px solid var(--pc-border);\n  border-radius: var(--pc-radius-half);\n  background: var(--pc-fill-1);\n  font-size: 0.875rem;\n  color: var(--pc-text-2);\n}\n\n/* ---------- 后缀词表 ---------- */.pc-suffix-list {\n  display: flex;\n  flex-direction: column;\n  width: 100%;\n}\n.pc-suffix-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  padding: 10px 0;\n}\n.pc-suffix-row + .pc-suffix-row {\n  border-top: 1px solid var(--pc-border);\n}\n.pc-suffix-text {\n  min-width: 0;\n  overflow-wrap: anywhere;\n  font-size: 0.9375rem;\n  color: var(--pc-text-1);\n}\n.pc-suffix-ops {\n  flex-shrink: 0;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n}\n.pc-suffix-empty {\n  padding: 12px 0;\n  font-size: 0.875rem;\n  color: var(--pc-text-2);\n}\n.pc-suffix-add {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  width: 100%;\n}\n.pc-suffix-add .pc-input {\n  flex: 1;\n}\n\n/* ---------- 色块选择 ---------- */.pc-swatches {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 10px;\n  padding: 4px 0 2px;\n}\n\n.pc-swatch {\n  width: 28px;\n  height: 28px;\n  padding: 0;\n  border: 0;\n  border-radius: 8px;\n  cursor: pointer;\n  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);\n  transition: transform 160ms ease, box-shadow 160ms ease;\n  position: relative;\n}\n\n.pc-swatch:hover {\n  transform: translateY(-1px);\n}\n\n.pc-swatch.pc-on {\n  transform: scale(1.12);\n  box-shadow: 0 0 0 2px var(--pc-content-solid), 0 0 0 4px var(--pc-accent);\n}\n\n.pc-swatch-pick {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  background: var(--pc-fill-1);\n  color: var(--pc-text-2);\n  overflow: hidden;\n}\n\n.pc-swatch-pick input {\n  position: absolute;\n  inset: 0;\n  opacity: 0;\n  cursor: pointer;\n  border: 0;\n  padding: 0;\n}\n\n.pc-color-chip {\n  display: inline-block;\n  width: 56px;\n  height: 28px;\n  border-radius: 8px;\n  box-shadow: inset 0 0 0 1px var(--pc-border);\n}\n\n/* ---------- 关于页：链接与贡献者 ---------- */\n.pc-about {\n  width: 100%;\n}\n.pc-link-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));\n  gap: 8px;\n  width: 100%;\n}\n.pc-link-card {\n  --lc: var(--pc-accent);\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n  height: 40px;\n  padding: 0 10px;\n  border-radius: var(--pc-radius);\n  background: color-mix(in oklab, var(--lc) 12%, transparent);\n  color: var(--lc);\n  text-decoration: none;\n  font-size: 0.8125rem;\n  font-weight: 600;\n  white-space: nowrap;\n  transition: background 160ms ease;\n}\n.pc-link-card:not(.is-off):hover {\n  background: color-mix(in oklab, var(--lc) 22%, transparent);\n}\n.pc-link-card.is-off {\n  cursor: default;\n}\n.pc-link-card.is-github { --lc: var(--pc-brand-github); }\n.pc-link-card.is-pickcat { --lc: var(--pc-accent); }\n.pc-link-card.is-gitee { --lc: var(--pc-brand-gitee); }\n.pc-link-card.is-moss { --lc: var(--pc-brand-moss); }\n.pc-link-card.is-union { --lc: var(--pc-brand-union); }\n.pc-link-ico {\n  flex: 0 0 18px;\n  width: 18px;\n  height: 18px;\n  object-fit: contain;\n  border-radius: 4px;\n}\n.pc-link-card span {\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n/* ---------- 分段按钮（胶囊，选中实心） ---------- */\n.seg {\n  display: inline-flex;\n  align-items: center;\n  gap: 2px;\n  padding: 3px;\n  border: 1px solid var(--pc-border);\n  border-radius: var(--pc-radius-full);\n  background: var(--pc-fill-1);\n}\n.seg-btn {\n  border: 0;\n  padding: 6px 14px;\n  border-radius: var(--pc-radius-full);\n  background: transparent;\n  color: var(--pc-text-2);\n  font: inherit;\n  font-size: 0.8125rem;\n  font-weight: 600;\n  cursor: pointer;\n  white-space: nowrap;\n  transition: background 160ms ease, color 160ms ease, box-shadow 160ms ease;\n}\n.seg-btn:hover {\n  color: var(--pc-text-1);\n}\n.seg-btn.on {\n  background: var(--pc-accent);\n  color: #fff;\n  box-shadow: 0 2px 10px var(--pc-accent-30);\n}\n\n/* 原生 file input 藏起来，用按钮触发 */\n.pc-file {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  opacity: 0;\n  pointer-events: none;\n}\n\n/* ---------- 关于页顶部品牌区 ---------- */\n.pc-about-hero {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n  padding: 10px 0 20px;\n}\n.pc-about-logo img {\n  display: block;\n  width: min(280px, 56%);\n  height: auto;\n  margin: 0 auto;\n}\n.pc-about-logo .lg-dark {\n  display: none;\n}\n:host(.pc-dark) .pc-about-logo .lg-light {\n  display: none;\n}\n:host(.pc-dark) .pc-about-logo .lg-dark {\n  display: block;\n}\n.pc-about-name {\n  margin-top: 2px;\n  font-size: 1.125rem;\n  font-weight: 700;\n  line-height: 1.3;\n  color: var(--pc-text-1);\n}\n.pc-about-ver {\n  font-size: 0.8125rem;\n  font-weight: 600;\n  color: var(--pc-text-2);\n}\n.pc-about-sub {\n  font-size: 0.75rem;\n  color: var(--pc-text-3);\n  text-align: center;\n  max-width: 34em;\n  line-height: 1.6;\n}\n\n/* 关于页卡片：三段（链接 / 数据与调试 / 贡献者） */\n.pc-about-card {\n  display: flex;\n  flex-direction: column;\n  gap: 24px;\n  padding: 20px 16px;\n  border-radius: var(--pc-radius);\n  background: var(--pc-fill-alt);\n  border: 1px solid var(--pc-border);\n  backdrop-filter: blur(calc(var(--pc-blur) * 0.6)) saturate(var(--pc-sat));\n  box-shadow: var(--pc-edge), var(--pc-shadow-1);\n}\n.pc-about-sec {\n  width: 100%;\n}\n.pc-about-h {\n  margin: 0 0 10px;\n  font-size: 1rem;\n  font-weight: 700;\n  color: var(--pc-text-1);\n}\n.pc-about-btns {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n.pc-about-btn {\n  height: 38px;\n  padding: 0 14px;\n  gap: 6px;\n  border-radius: var(--pc-radius);\n  font-size: 0.8125rem;\n  font-weight: 600;\n}\n.pc-about-btn svg {\n  opacity: 0.8;\n}\n.pc-about-note {\n  margin-top: 8px;\n  white-space: normal;\n  line-height: 1.5;\n}\n.pc-about-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  margin-top: 16px;\n  padding-top: 16px;\n  border-top: 1px solid var(--pc-border);\n}\n.pc-about-row-l {\n  min-width: 0;\n}\n.pc-about-row-title {\n  font-size: 0.9375rem;\n  font-weight: 600;\n  color: var(--pc-text-1);\n}\n.pc-about-row-desc {\n  margin-top: 4px;\n  font-size: 0.8125rem;\n  line-height: 1.5;\n  color: var(--pc-text-2);\n}\n.pc-contrib-list {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n}\n.pc-contrib {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n}\n.pc-contrib-avatar {\n  flex: 0 0 42px;\n  width: 42px;\n  height: 42px;\n  border-radius: 50%;\n  object-fit: cover;\n  background: var(--pc-fill-1);\n  border: 1px solid var(--pc-border);\n}\n.pc-contrib-main {\n  min-width: 0;\n}\n.pc-contrib-name {\n  display: flex;\n  align-items: baseline;\n  flex-wrap: wrap;\n  gap: 6px;\n  font-size: 0.9375rem;\n  font-weight: 600;\n  color: var(--pc-text-1);\n  line-height: 1.4;\n}\n.pc-contrib-handle {\n  font-size: 0.75rem;\n  font-weight: 400;\n  color: var(--pc-text-3);\n}\n.pc-contrib-desc {\n  margin-top: 3px;\n  font-size: 0.8125rem;\n  line-height: 1.5;\n  color: var(--pc-text-2);\n}\n\n/* ---------- 已装列表 ---------- */\n.pc-list {\n  width: 100%;\n}\n.pc-list-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  padding: 12px 0;\n}\n.pc-list-row + .pc-list-row {\n  border-top: 1px solid var(--pc-border);\n}\n.pc-list-main {\n  min-width: 0;\n  flex: 1;\n}\n.pc-list-title {\n  font-size: 0.9375rem;\n  font-weight: 600;\n  color: var(--pc-text-1);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n.pc-list-meta {\n  margin-top: 4px;\n  font-size: 0.8125rem;\n  line-height: 1.5;\n  color: var(--pc-text-2);\n}\n.pc-list-ops {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex: none;\n}\n.pc-list-head {\n  display: flex;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 10px;\n  width: 100%;\n}\n.pc-list-head-label {\n  font-size: 0.875rem;\n  color: var(--pc-text-2);\n}\n.pc-empty {\n  padding: 18px 0;\n  text-align: center;\n  font-size: 0.875rem;\n  color: var(--pc-text-3);\n}\n\n/* ---------- 角色形象选择 ---------- */\n.pc-pets {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n  width: 100%;\n}\n.pc-pet {\n  width: 56px;\n  height: 56px;\n  padding: 4px;\n  border: 1px solid var(--pc-border);\n  border-radius: var(--pc-radius-half);\n  background: var(--pc-fill-1);\n  cursor: pointer;\n  transition: border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease;\n}\n.pc-pet img {\n  display: block;\n  width: 100%;\n  height: 100%;\n  object-fit: contain;\n  pointer-events: none;\n}\n.pc-pet:hover {\n  border-color: var(--pc-accent-40);\n}\n.pc-pet.pc-on {\n  border-color: var(--pc-accent);\n  box-shadow: 0 0 0 2px var(--pc-accent-20);\n  transform: translateY(-1px);\n}\n\n/* ---------- 页内二级分区（站点定制） ---------- */\n.pc-sub {\n  display: flex;\n  align-items: flex-start;\n  gap: 20px;\n  margin-top: 4px;\n}\n.pc-subnav {\n  flex: 0 0 148px;\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  padding-top: 4px;\n  position: sticky;\n  top: 0;\n}\n.pc-subnav-item {\n  height: 36px;\n  padding: 0 12px;\n  border: 0;\n  border-radius: 8px;\n  background: transparent;\n  color: var(--pc-text-2);\n  font-family: inherit;\n  font-size: 0.875rem;\n  text-align: left;\n  cursor: pointer;\n  transition: background var(--pc-dur) ease, color var(--pc-dur) ease;\n}\n.pc-subnav-item:hover {\n  background: var(--pc-fill-1);\n  color: var(--pc-text-1);\n}\n.pc-subnav-item.pc-on {\n  background: var(--pc-fill-2);\n  color: var(--pc-text-1);\n  font-weight: 600;\n}\n.pc-subcontent {\n  flex: 1 1 auto;\n  min-width: 0;\n}\n.pc-subpage {\n  display: none;\n}\n.pc-subpage.pc-on {\n  display: block;\n}\n.pc-subcontent .pc-card {\n  margin-left: 0;\n  margin-right: 0;\n}\n\n@media (max-width: 1100px) {\n  .pc-sub {\n    flex-direction: column;\n    gap: 12px;\n  }\n  .pc-subnav {\n    position: static;\n    flex: none;\n    flex-direction: row;\n    padding-top: 0;\n    overflow-x: auto;\n  }\n  .pc-subnav-item {\n    flex: 0 0 auto;\n  }\n}\n\n/* ---------- 图片选择（图片地址 / 本地文件二选一） ---------- */\n.pc-picker {\n  display: flex;\n  align-items: flex-start;\n  gap: 12px;\n  width: 100%;\n  min-width: 0;\n}\n.pc-pick-shot {\n  flex: none;\n  width: 96px;\n  height: 96px;\n  border: 1px solid var(--pc-border);\n  border-radius: 12px;\n  background: var(--pc-fill-1);\n  background-size: cover;\n  background-position: center;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  overflow: hidden;\n}\n.pc-pick-shot.pc-css {\n  background-color: var(--pc-fill-1);\n}\n.pc-pick-img {\n  max-width: 100%;\n  max-height: 100%;\n  object-fit: contain;\n  display: none;\n}\n.pc-pick-ph {\n  font-size: 0.75rem;\n  color: var(--pc-text-2);\n  text-align: center;\n  padding: 4px;\n}\n.pc-pick-side {\n  flex: 1;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n}\n.pc-pick-body {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  min-width: 0;\n}\n.pc-pick-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n.pc-pick-row .pc-input {\n  flex: 1;\n  min-width: 0;\n}\n.pc-pick-name {\n  flex: 1;\n  min-width: 0;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  font-size: 0.8125rem;\n  color: var(--pc-text-2);\n}\n.pc-pick-hint {\n  white-space: normal;\n}\n.pc-pick-field {\n  display: flex;\n  align-items: flex-start;\n  gap: 12px;\n  width: 100%;\n  min-width: 0;\n}\n.pc-pick-field .pc-picker {\n  flex: 1;\n  min-width: 0;\n}\n.pc-pick-field > .pc-btn {\n  flex: none;\n}\n\n@media (max-width: 720px) {\n  .pc-picker {\n    flex-direction: column;\n  }\n  .pc-pick-field {\n    flex-wrap: wrap;\n  }\n}\n\n.pc-local-pick {\n  display: inline-flex;\n  flex: none;\n}\n\n/* 图片选择里的二选一：按内容宽度收紧，不要撑满整行 */\n.pc-pick-side > .seg {\n  align-self: flex-start;\n}\n";
"use strict";
/** 极简 DOM 助手。不引入框架：面板是「静态行 + 少量状态」。 */
var PC;
(function (PC) {
    function h(tag, props = null, ...children) {
        const el = document.createElement(tag);
        if (props) {
            for (const key of Object.keys(props)) {
                const value = props[key];
                if (value == null)
                    continue;
                if (key === 'class')
                    el.className = String(value);
                else if (key === 'text')
                    el.textContent = String(value);
                else if (key === 'dataset') {
                    const map = value;
                    for (const k of Object.keys(map))
                        el.dataset[k] = map[k];
                }
                else if (key === 'attrs') {
                    const map = value;
                    for (const k of Object.keys(map)) {
                        const v = map[k];
                        if (v === false || v == null)
                            continue;
                        el.setAttribute(k, v === true ? '' : String(v));
                    }
                }
                else if (key === 'on') {
                    const map = value;
                    for (const k of Object.keys(map))
                        el.addEventListener(k, map[k]);
                }
                else if (key === 'style') {
                    if (typeof value === 'string')
                        el.setAttribute('style', value);
                    else
                        Object.assign(el.style, value);
                }
            }
        }
        append(el, children);
        return el;
    }
    PC.h = h;
    function append(el, children) {
        for (const c of children) {
            if (c == null || c === false)
                continue;
            el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
        }
    }
    PC.append = append;
    function clear(el) {
        while (el.firstChild)
            el.removeChild(el.firstChild);
    }
    PC.clear = clear;
})(PC || (PC = {}));
/** 外观配置 → CSS 变量。所有视觉可调项都在这里落到宿主元素上。 */
var PC;
(function (PC) {
    PC.UI_DEFAULT = {
        accent: '#fa322d',
        blur: 30,
        sat: 125,
        shadow: 'normal',
        radius: 12,
        font: 14.8,
        density: 'normal',
        noise: 3.5,
    };
    PC.ACCENT_PRESETS = [
        '#fa322d',
        '#f46d43',
        '#f59e0b',
        '#eab308',
        '#22c55e',
        '#14b8a6',
        '#06b6d4',
        '#00a1d6',
        '#3b82f6',
        '#6366f1',
        '#8b5cf6',
        '#d946ef',
        '#ec4899',
        '#fb7185',
    ];
    const clamp = (v, min, max, def) => {
        const n = typeof v === 'number' ? v : Number(v);
        return isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
    };
    function normalizeUiCfg(raw) {
        const r = (raw || {});
        const accent = typeof r.accent === 'string' && /^#[0-9a-f]{3,8}$/i.test(r.accent) ? r.accent : PC.UI_DEFAULT.accent;
        const shadow = r.shadow === 'none' || r.shadow === 'soft' || r.shadow === 'strong' ? r.shadow : 'normal';
        const density = r.density === 'compact' || r.density === 'comfy' ? r.density : 'normal';
        return {
            accent: accent,
            blur: clamp(r.blur, 0, 30, PC.UI_DEFAULT.blur),
            sat: clamp(r.sat, 100, 200, PC.UI_DEFAULT.sat),
            shadow: shadow,
            radius: clamp(r.radius, 8, 16, PC.UI_DEFAULT.radius),
            font: clamp(r.font, 13, 16, PC.UI_DEFAULT.font),
            density: density,
            noise: clamp(r.noise, 0, 10, PC.UI_DEFAULT.noise),
        };
    }
    PC.normalizeUiCfg = normalizeUiCfg;
    const DENSITY = { compact: 0.85, normal: 1, comfy: 1.15 };
    function applyTheme(host, cfg, dark) {
        const s = host.style;
        s.setProperty('--pc-accent', cfg.accent);
        s.setProperty('--pc-blur', cfg.blur + 'px');
        s.setProperty('--pc-sat', cfg.sat + '%');
        s.setProperty('--pc-noise', String(cfg.noise / 100));
        s.setProperty('--pc-radius', cfg.radius + 'px');
        s.setProperty('--pc-radius-half', Math.round(cfg.radius / 2) + 'px');
        s.setProperty('--pc-font', cfg.font + 'px');
        s.setProperty('--pc-density', String(DENSITY[cfg.density]));
        host.classList.toggle('pc-dark', dark);
        host.classList.toggle('pc-shadow-none', cfg.shadow === 'none');
        host.classList.toggle('pc-shadow-soft', cfg.shadow === 'soft');
        host.classList.toggle('pc-shadow-strong', cfg.shadow === 'strong');
    }
    PC.applyTheme = applyTheme;
})(PC || (PC = {}));
/**
 * 内联图标：24x24、currentColor，line/fill 成对。
 *
 * 图标来自 MingCute Icon（https://github.com/Richard9394/MingCute），MIT 许可，
 * 部分图标 Apache-2.0；版权归原作者。这里只内联了用到的 12 对，
 * 不引入运行时依赖。
 */
var PC;
(function (PC) {
    const NS = 'http://www.w3.org/2000/svg';
    /** 线性版（默认态） */
    const LINE = {
        appearance: "<path fill=\"currentColor\" d=\"M14.003 14.369c.38 2.297-.457 4.052-2.343 5.394a6.3 6.3 0 0 1-2.994 1.149c-1.151.12-2.307-.094-3.383-.504a9 9 0 0 1-1.903-.992c-.125-.087-.559-.38-.72-.591a1.01 1.01 0 0 1 .019-1.235c.089-.11.257-.237.362-.323c.439-.395.879-.822 1.1-1.384c.157-.4.163-.834.21-1.255c.143-1.291.621-2.339 1.66-3.163a5 5 0 0 1 2.01-.956c.711-.158 1.398-.129 2.11-.012c.801-1.41 1.702-2.841 2.887-3.964c1.476-1.399 3.429-2.36 5.283-3.153l1.589-.634c.585-.217 1.229-.534 1.787-.074c.671.554.323 1.275.077 1.938l-.634 1.589c-.793 1.854-1.754 3.807-3.153 5.283c-1.123 1.185-2.553 2.086-3.964 2.887m-8.95 3.729c1.272.661 2.716 1.103 4.141.68c.892-.265 1.771-.854 2.329-1.604a3.03 3.03 0 0 0 0-3.57a3.03 3.03 0 0 0-1.382-1.033a3.03 3.03 0 0 0-2.06 0q-.407.148-.755.407c-1.27.943-.821 2.12-1.242 3.41c-.212.648-.591 1.199-1.031 1.71m7.659-7.993l-.736 1.195c.482.339.885.742 1.224 1.224l1.195-.736a3.5 3.5 0 0 0-1.683-1.683m6.709-5.026c-1.896.795-4.129 1.823-5.494 3.398a5.77 5.77 0 0 1 2.096 2.096c1.575-1.365 2.603-3.598 3.398-5.494\"/>",
        typing: "<path fill=\"currentColor\" d=\"M6.741 15.966C5.643 15.672 5.796 14.079 7 14h10c.543.036 1 .428 1 1s-.457.964-1 1H7Zm9-3c-.73-.196-.983-1.139-.448-1.673c.196-.197.436-.275.707-.293h1c.271.018.511.096.707.293c.25.25.351.624.259.966c-.122.453-.515.711-.966.741h-1Zm-4.5 0c-.73-.196-.983-1.139-.448-1.673c.196-.197.436-.275.707-.293h1c.271.018.511.096.707.293c.25.25.351.624.259.966c-.122.453-.515.711-.966.741h-1Zm-4.5 0c-.73-.196-.983-1.139-.448-1.673c.196-.197.436-.275.707-.293h1c.271.018.511.096.707.293c.25.25.351.624.259.966c-.122.453-.515.711-.966.741H7Zm9-3c-.73-.196-.983-1.139-.448-1.673c.196-.197.436-.275.707-.293h1c.271.018.511.096.707.293c.25.25.351.624.259.966c-.122.453-.515.711-.966.741h-1Zm-4.5 0c-.73-.196-.983-1.139-.448-1.673c.196-.197.436-.275.707-.293h1c.271.018.511.096.707.293c.25.25.351.624.259.966c-.122.453-.515.711-.966.741h-1Zm-4.5 0c-.73-.196-.983-1.139-.448-1.673c.196-.197.436-.275.707-.293h1c.271.018.511.096.707.293c.25.25.351.624.259.966c-.122.453-.515.711-.966.741H7ZM3.886 19.993C2.798 19.894 2.04 19.092 2 18V6c.021-.569.239-1.103.667-1.487C3.039 4.18 3.506 4.018 4 4h16c.569.021 1.103.239 1.487.667c.333.372.495.839.513 1.333v12c-.042 1.135-.865 1.958-2 2H4Zm.12-13.987v11.988h15.988V6.006Z\"/>",
        site: "<path fill=\"currentColor\" d=\"M21 19.057c-.063 1.1-.843 1.88-1.943 1.943H4.943c-.445-.026-.846-.153-1.198-.435c-.47-.377-.711-.915-.745-1.508V4.943c.026-.445.153-.846.435-1.198c.377-.47.915-.711 1.508-.745h14.114c.593.034 1.131.275 1.508.745c.282.352.409.753.435 1.198ZM5 10l.006 8.994L11 19v-9Zm8 0v9l5.994-.006L19 10ZM5.006 5.006L5 8h14l-.006-2.994Z\"/>",
        workshop: "<path fill=\"currentColor\" d=\"M8.741 21.966c-.978-.262-.978-1.67 0-1.932L9 20h6c.451.03.844.288.966.741c.176.656-.327 1.217-.966 1.259H9ZM8 6V3c.05-.755.802-1.269 1.5-.866c.152.088.278.214.366.366c.101.175.121.302.134.5v3h4V3c.05-.755.802-1.269 1.5-.866c.152.088.278.214.366.366c.101.175.121.302.134.5v3h2.057c1.1.063 1.88.843 1.943 1.943v5.082c-.085 3.372-2.603 5.89-5.975 5.975h-4.05c-2.005-.051-3.818-.967-4.951-2.644c-.672-.995-.994-2.137-1.024-3.331V7.943c.063-1.1.843-1.88 1.943-1.943ZM6.006 8.006L6 8.057v4.918c.02.811.226 1.582.684 2.26c.76 1.126 2 1.731 3.341 1.765h3.95c1.341-.034 2.581-.639 3.341-1.765c.458-.678.664-1.449.684-2.26V8.057l-.006-.051Z\"/>",
        ai: "<path fill=\"currentColor\" d=\"M13.098 21.194c-.556-1.07-1.078-2.152-1.825-3.109a11.7 11.7 0 0 0-1.741-1.796l-.663-.513c-.282-.202-1.375-.823-1.634-1.133l-.148-.236a1.01 1.01 0 0 1 .148-1.051c.259-.308 1.353-.93 1.634-1.132a11.6 11.6 0 0 0 2.404-2.309q.516-.663.933-1.391c.258-.45.483-.928.722-1.39c.1-.192.192-.418.342-.578c.188-.2.455-.316.73-.316s.542.116.73.316c.15.16.243.387.342.579c.239.462.464.939.722 1.389a11.8 11.8 0 0 0 2.052 2.631q.604.58 1.285 1.069c.281.202 1.375.824 1.634 1.132a1 1 0 0 1 .001 1.287c-.26.309-1.354.931-1.635 1.133l-.663.513a11.7 11.7 0 0 0-2.231 2.474c-.388.577-.528.859-.847 1.48c-.179.349-.402.926-.66 1.201c-.253.27-.644.379-1 .279a1.02 1.02 0 0 1-.632-.529M14 9.41c-.994 1.815-2.465 3.444-4.19 4.59c1.725 1.146 3.196 2.775 4.19 4.59c.994-1.815 2.465-3.444 4.19-4.59c-1.725-1.146-3.196-2.775-4.19-4.59m-8.899 2.528c-.259-.499-.515-.991-.923-1.393c-.256-.254-.394-.339-.697-.544c-.161-.109-.337-.205-.465-.357a1 1 0 0 1-.225-.783l.077-.268c.181-.405.665-.601.994-.858q.332-.262.599-.593c.221-.275.302-.433.469-.748c.104-.195.187-.414.34-.577a1.006 1.006 0 0 1 1.46-.001c.153.164.236.383.34.577c.168.316.248.473.469.749q.266.331.6.593c.491.385 1.182.61 1.07 1.404a1 1 0 0 1-.225.505c-.128.152-.303.248-.465.357c-.303.205-.441.29-.697.544a3.7 3.7 0 0 0-.528.657C6.955 11.739 6.799 12.5 6 12.5l-.27-.037a1.02 1.02 0 0 1-.629-.525M6 8.419L5.451 9L6 9.581L6.55 9ZM11 5c-.03.227-.016.296-.134.5c-.378.655-1.354.655-1.732 0C9.016 5.296 9.03 5.227 9 5c-.227-.03-.296-.016-.5-.134c-.654-.378-.654-1.354 0-1.732c.204-.118.273-.104.5-.134c.03-.227.016-.296.134-.5c.378-.655 1.354-.655 1.732 0c.118.204.104.273.134.5c.227.03.296.016.5.134c.655.378.655 1.354 0 1.732c-.204.118-.273.104-.5.134\"/>",
        link: "<path fill=\"currentColor\" d=\"M21.634 16.467a5.5 5.5 0 0 1-1.145 3.049a5.5 5.5 0 0 1-2.124 1.66c-2.122.937-4.424.442-6.09-1.123l-2.143-2.143c-.179-.204-.293-.429-.293-.707c0-.927 1.052-1.281 1.707-.707c1.544 1.353 2.533 3.272 4.803 3.138a3.5 3.5 0 0 0 1.581-.484c1.5-.895 2.12-2.822 1.414-4.421c-.183-.413-.441-.756-.749-1.084l-2.099-2.099c-.423-.482-.381-1.234.207-1.573c.407-.235.867-.139 1.207.159l2.143 2.143c1.073 1.142 1.674 2.612 1.581 4.192M9.266 10.632c-.507-.878.488-1.873 1.366-1.366l.207.159l4.243 4.242c.297.34.393.801.158 1.207c-.339.589-1.091.63-1.573.208l-4.242-4.243Zm1.241-5.034c-2.205-1.715-5.471-.227-5.635 2.559c-.134 2.27 1.785 3.26 3.138 4.803l.159.207c.436.756-.282 1.692-1.125 1.466c-.194-.052-.299-.128-.448-.259l-2.143-2.143c-.349-.372-.555-.611-.818-1.053c-1.274-2.136-.919-4.947.839-6.704a5.5 5.5 0 0 1 2.92-1.526c1.804-.322 3.516.264 4.837 1.505l2.143 2.143l.159.207c.569.985-.665 2.003-1.573 1.207l-2.099-2.099Z\"/>",
        about: "<path fill=\"currentColor\" d=\"M11 12c-.466-.061-.834-.25-.966-.741a1 1 0 0 1 .1-.759c.186-.322.506-.476.866-.5h1c.571.037.963.429 1 1v5.134c.182.14.248.162.366.366A1.01 1.01 0 0 1 13 17.866c-.292.169-.679.155-1 .134c-.271-.018-.511-.096-.707-.293c-.197-.196-.275-.436-.293-.707Zm.741-3.034a1 1 0 0 1-.607-.466c-.439-.76.29-1.69 1.127-1.466c.254.068.475.238.607.466c.439.76-.29 1.69-1.127 1.466m-.483 13.006c-1.75-.119-3.446-.731-4.895-1.712C1.054 16.668.538 9.075 5.166 4.701a9.8 9.8 0 0 1 3.148-1.999a10.2 10.2 0 0 1 4.428-.674c1.75.119 3.446.731 4.895 1.712c5.309 3.592 5.825 11.185 1.197 15.559a9.8 9.8 0 0 1-3.148 1.999a10.2 10.2 0 0 1-4.428.674m.116-17.947a8 8 0 0 0-4.377 1.733C2.03 9.744 3.51 17.709 9.585 19.629a8 8 0 0 0 7.418-1.387c4.967-3.985 3.487-11.951-2.588-13.871a8.1 8.1 0 0 0-3.041-.346\"/>",
        close: "<path fill=\"currentColor\" d=\"M10.586 12.001L4.929 6.344c-.359-.41-.404-1.01 0-1.414c.404-.405 1.005-.359 1.414 0L12 10.586l5.657-5.656c.409-.359 1.01-.404 1.414 0s.359 1.005 0 1.414l-5.657 5.657l5.657 5.656c.359.41.404 1.011 0 1.415s-1.005.359-1.414 0L12 13.415l-5.657 5.657c-.409.359-1.01.404-1.414 0s-.359-1.005 0-1.414Z\"/>",
        upload: "<path fill=\"currentColor\" d=\"M6.006 10.006v9.988h11.988v-9.988c-.664-.025-1.331.037-1.994-.006c-.451-.03-.844-.288-.966-.741a1 1 0 0 1 0-.518c.122-.453.515-.711.966-.741h2c.799.029 1.524.474 1.84 1.224c.104.247.15.509.16.776v10c-.032.878-.575 1.662-1.434 1.915A2.3 2.3 0 0 1 18 22H6c-1.135-.042-1.958-.865-2-2V10c.018-.494.18-.961.513-1.333C4.897 8.239 5.431 8.021 6 8h2c.36.024.68.178.866.5c.177.307.177.693 0 1c-.186.322-.506.476-.866.5c-.663.043-1.33-.019-1.994.006M11 5.414l-.793.793c-.149.131-.254.207-.448.259c-.843.226-1.561-.711-1.125-1.466l.159-.207l2.5-2.5C11.497 2.114 11.722 2 12 2s.503.114.707.293l2.5 2.5l.159.207c.436.755-.282 1.692-1.125 1.466c-.194-.052-.299-.128-.448-.259L13 5.414V14c-.036.543-.428 1-1 1s-.964-.457-1-1Z\"/>",
        reset: "<path fill=\"currentColor\" d=\"M4.481 14.719c1.373 3.981 5.82 6.148 9.818 4.944a8.06 8.06 0 0 0 4.001-2.731a8 8 0 0 0 .692-1.042c.188-.339.304-.763.649-.99c.632-.414 1.503.025 1.546.78c.023.403-.252.823-.427 1.146a10 10 0 0 1-2.481 2.957c-4.022 3.275-10.078 2.857-13.595-.965a10.2 10.2 0 0 1-2.586-5.408a9 9 0 0 1-.099-1.299c0-.33.12-.636.371-.861c.386-.344.91-.339 1.341-.09l2.677 1.804c.145.113.267.232.356.393c.381.694-.137 1.595-.926 1.615c-.375.01-1.208-.224-1.337-.253m15.038-5.438c-1.373-3.981-5.82-6.147-9.818-4.944A8.06 8.06 0 0 0 5.7 7.068a8 8 0 0 0-.692 1.042c-.188.339-.304.764-.649.99c-.632.414-1.503-.025-1.546-.78c-.023-.402.252-.823.427-1.145a10 10 0 0 1 2.481-2.958c4.022-3.275 10.078-2.856 13.595.965a10.2 10.2 0 0 1 2.586 5.408c.063.418.1.875.099 1.299c0 .33-.12.637-.371.861c-.386.345-.91.339-1.34.09l-2.678-1.804a1.3 1.3 0 0 1-.356-.393c-.381-.694.137-1.594.926-1.615c.375-.01 1.208.225 1.337.253\"/>",
        check: "<path fill=\"currentColor\" d=\"M9.171 16.072L19.778 5.465c.409-.359 1.01-.404 1.414 0c.404.405.359 1.005 0 1.415L9.878 18.193c-.204.179-.429.293-.707.293s-.503-.114-.707-.293l-5.657-5.657c-.297-.339-.393-.8-.159-1.207c.34-.588 1.092-.629 1.574-.207Z\"/>",
        trash: "<path fill=\"currentColor\" d=\"m19.003 7l-.943 13.197c-.039.308-.082.495-.236.774c-.35.633-.99.99-1.7 1.029H7.876c-.565-.031-1.081-.25-1.458-.683c-.281-.324-.425-.699-.478-1.12L4.997 7H4c-.271-.018-.511-.096-.707-.293C2.638 6.052 3.131 5.057 4 5h16c.869.057 1.362 1.052.707 1.707c-.196.197-.436.275-.707.293Zm-12 0l.933 12.995h8.128L16.997 7Zm2.738-3.034C8.899 3.74 8.745 2.57 9.5 2.134c.175-.101.302-.121.5-.134h4c.451.03.844.288.966.741c.176.656-.327 1.217-.966 1.259h-4Z\"/>",
    };
    /** 实心版（选中态） */
    const FILL = {
        appearance: "<path fill=\"currentColor\" d=\"M14.006 14.368c.072.475.11.594.105 1.076c-.02 1.826-.995 3.283-2.451 4.319a6.3 6.3 0 0 1-2.994 1.149c-1.389.144-2.789-.194-4.042-.784a9 9 0 0 1-1.244-.713c-.125-.086-.559-.379-.72-.59a1 1 0 0 1-.204-.621c.015-.647.712-1.002 1.096-1.427c.239-.265.457-.56.589-.895c.158-.404.164-.843.211-1.268c.05-.441.13-.877.285-1.295c.597-1.612 2.203-2.695 3.88-2.895c.552-.065 1.068-.013 1.615.07c.82-1.406 1.696-2.833 2.886-3.961c1.474-1.399 3.429-2.36 5.283-3.153l1.589-.634c.585-.217 1.229-.534 1.787-.074c.671.554.323 1.275.077 1.938l-.634 1.589c-.793 1.853-1.754 3.809-3.153 5.283c-1.129 1.19-2.555 2.066-3.961 2.886m-2.027-3.075c.476.365.862.752 1.228 1.228l1.19-.732a3.57 3.57 0 0 0-1.686-1.686Zm1.946-2.818a5.9 5.9 0 0 1 2.1 2.099c1.613-1.474 2.554-3.517 3.397-5.496c-1.979.843-4.022 1.784-5.497 3.397\"/>",
        typing: "<path fill=\"currentColor\" d=\"M20.324 4.026C21.308 4.186 21.961 5.031 22 6v12c-.022.535-.202 1.03-.586 1.414s-.879.564-1.414.586H4c-.641-.026-1.229-.293-1.614-.819C2.129 18.83 2.017 18.43 2 18V6c.046-1.146.854-1.954 2-2h16ZM7 15c-1.32.076-1.32 1.924 0 2h10c.544-.031 1-.431 1-1s-.456-.969-1-1Zm0-4c-.923.053-1.385 1.171-.625 1.78c.184.149.392.207.625.22h1c.307-.018.583-.129.78-.375c.192-.238.263-.557.194-.854c-.109-.466-.514-.745-.974-.771Zm4.5 0c-.923.053-1.385 1.171-.625 1.78c.184.149.392.207.625.22h1a1.04 1.04 0 0 0 .625-.22a1 1 0 0 0 .155-1.405c-.197-.246-.473-.357-.78-.375Zm4.5 0c-.923.053-1.385 1.171-.625 1.78c.184.149.392.207.625.22h1a1.04 1.04 0 0 0 .625-.22a1 1 0 0 0 .155-1.405c-.197-.246-.473-.357-.78-.375ZM7 7c-.923.053-1.385 1.171-.625 1.78c.184.149.392.207.625.22h1a1.04 1.04 0 0 0 .625-.22a1 1 0 0 0 .155-1.405C8.583 7.129 8.307 7.018 8 7Zm4.5 0c-.923.053-1.385 1.171-.625 1.78c.184.149.392.207.625.22h1a1.04 1.04 0 0 0 .625-.22a1 1 0 0 0 .155-1.405c-.197-.246-.473-.357-.78-.375ZM16 7c-.923.053-1.385 1.171-.625 1.78c.184.149.392.207.625.22h1a1.04 1.04 0 0 0 .625-.22a1 1 0 0 0 .155-1.405c-.197-.246-.473-.357-.78-.375Z\"/>",
        site: "<path fill=\"currentColor\" d=\"M13 21V10h8v9c-.046 1.146-.854 1.954-2 2Zm-2 0H5c-1.146-.046-1.954-.854-2-2v-9h8ZM21 8H3V5c.046-1.146.854-1.954 2-2h14c1.146.046 1.954.854 2 2Z\"/>",
        workshop: "<path fill=\"currentColor\" d=\"M15.229 20.026c1.017.237 1.017 1.711 0 1.948L15 22H9c-.46-.026-.865-.305-.974-.771c-.15-.645.344-1.193.974-1.229h6ZM16 6h2c.641.026 1.229.293 1.614.819c.257.351.369.751.386 1.181v5c-.081 3.399-2.601 5.919-6 6h-4c-1.318-.031-2.574-.419-3.631-1.223a6 6 0 0 1-1.146-1.146C4.419 15.574 4.031 14.318 4 13V8c.022-.535.202-1.03.586-1.414S5.465 6.022 6 6h2V3a1 1 0 0 1 .102-.44C8.575 1.593 9.94 1.961 10 3v3h4V3a1 1 0 0 1 .102-.44c.473-.967 1.838-.599 1.898.44Z\"/>",
        ai: "<path fill=\"currentColor\" d=\"M14.236 6.265c.713.157.891.948 1.165 1.513l.392.746a11.7 11.7 0 0 0 3.337 3.7l.7.465c.594.372 1.346.697 1.142 1.562a1 1 0 0 1-.201.398c-.245.301-.619.461-.941.662a11.7 11.7 0 0 0-4.037 4.165a8 8 0 0 0-.501.991c-.252.588-.538 1.293-1.292 1.293c-.887 0-1.091-.897-1.401-1.538l-.392-.746q-.418-.728-.934-1.391a11.7 11.7 0 0 0-3.103-2.774c-.322-.202-.691-.368-.937-.67A1 1 0 0 1 7 13.998c0-.71.657-.987 1.17-1.309l.7-.465a11.7 11.7 0 0 0 3.337-3.699c.231-.405.342-.623.501-.992c.287-.668.632-1.466 1.528-1.268m-7.893-.687c.422.142.556.484.743.848a3.7 3.7 0 0 0 1.051 1.31l.615.439c.203.185.361.426.397.703c.094.73-.536 1.013-1.011 1.386a3.66 3.66 0 0 0-1.052 1.31c-.278.545-.493.979-1.208.906c-.581-.06-.73-.45-.964-.906a3.7 3.7 0 0 0-.452-.717a4 4 0 0 0-.947-.835c-.166-.109-.369-.208-.496-.367a1.08 1.08 0 0 1-.212-.792c.084-.642.613-.78 1.056-1.127a3.7 3.7 0 0 0 1.051-1.31c.235-.457.388-.835.97-.898c.154-.016.312 0 .459.05M11 3c1.343.155 1.343 1.845 0 2c-.155 1.343-1.845 1.343-2 0c-1.343-.155-1.343-1.845 0-2c.155-1.343 1.845-1.343 2 0\"/>",
        link: "<path fill=\"currentColor\" d=\"M22.134 16.496a6 6 0 0 1-1.249 3.327c-1.673 2.15-4.674 2.913-7.168 1.812c-.674-.298-1.25-.715-1.785-1.217l-2.154-2.155c-.231-.259-.39-.541-.43-.892c-.139-1.24 1.232-2.102 2.289-1.438l.262.209l2.089 2.089c.642.603 1.439.956 2.332.903c.476-.028.944-.17 1.354-.414a3.03 3.03 0 0 0 1.336-1.702c.335-1.101-.008-2.209-.779-3.03l-2.089-2.089c-.638-.714-.588-1.796.263-2.33c.61-.384 1.339-.255 1.858.209l2.155 2.154c1.167 1.242 1.817 2.847 1.716 4.564M8.862 10.93c-.749-1.191.437-2.679 1.765-2.214c.244.085.375.185.565.355l4.243 4.243c.464.519.593 1.248.209 1.858c-.534.851-1.616.901-2.33.263l-4.243-4.243Zm1.337-4.936c-2.017-1.57-4.977 0-4.827 2.547c.045.767.384 1.425.904 1.977l2.088 2.089c.17.19.27.321.355.565c.412 1.177-.734 2.323-1.911 1.911c-.244-.085-.375-.185-.565-.355l-2.155-2.154c-.502-.535-.919-1.111-1.217-1.785c-1.101-2.494-.338-5.495 1.812-7.167a6 6 0 0 1 3.327-1.25c1.717-.101 3.322.549 4.564 1.716l2.154 2.155c.17.19.27.321.355.565c.112.319.112.672 0 .991c-.38 1.085-1.663 1.292-2.476.565l-2.089-2.088Z\"/>",
        about: "<path fill=\"currentColor\" d=\"M12.746 2.027a10 10 0 0 1 4.699 1.584c5.563 3.618 6.124 11.579 1.116 15.936a10 10 0 0 1-2.998 1.8a10.1 10.1 0 0 1-4.309.626a10 10 0 0 1-4.699-1.584C.992 16.771.431 8.81 5.439 4.453a10 10 0 0 1 2.998-1.8a10.1 10.1 0 0 1 4.309-.626M11 12v5c.013.233.071.441.22.625c.197.246.473.357.78.375c.295.017.66.035.94-.102a1.01 1.01 0 0 0 .365-1.491c-.109-.147-.158-.166-.305-.272V11c-.033-.568-.432-.967-1-1h-1a1.04 1.04 0 0 0-.625.22c-.562.45-.462 1.362.185 1.678c.184.09.24.079.44.102m1-5c-1.432.163-1.225 2.001.002 2c1.049-.001 1.382-1.438.44-1.898c-.111-.055-.317-.116-.442-.102\"/>",
        close: "<path fill=\"currentColor\" d=\"m12 9.879l5.303-5.303c.606-.548 1.522-.6 2.122 0s.548 1.515 0 2.121l-5.304 5.304l5.304 5.303c.548.606.6 1.521 0 2.121s-1.516.548-2.122 0L12 14.122l-5.303 5.303c-.607.549-1.522.6-2.122 0s-.548-1.515 0-2.121l5.304-5.303l-5.304-5.304c-.548-.606-.6-1.521 0-2.121s1.515-.548 2.122 0Z\"/>",
        upload: "<path fill=\"currentColor\" d=\"M13 8h5c1.146.046 1.954.853 2 2v10c-.034.856-.535 1.621-1.368 1.898A2 2 0 0 1 18 22H6c-.43-.017-.83-.129-1.181-.386c-.526-.385-.793-.973-.819-1.614V10c.046-1.147.854-1.954 2-2h5v6c.031.544.431 1 1 1s.969-.456 1-1Zm0-2.586V8h-2V5.414l-.793.793c-.152.133-.256.208-.453.26c-.837.22-1.554-.708-1.124-1.461l.163-.213l2.5-2.5C11.498 2.114 11.722 2 12 2s.502.114.707.293l2.5 2.5l.163.213c.43.753-.287 1.681-1.124 1.461c-.197-.052-.301-.127-.453-.26Z\"/>",
        reset: "<path fill=\"currentColor\" d=\"M5.322 15.416c.409.724.856 1.388 1.457 1.971c2.467 2.395 6.294 2.791 9.204.969a7.5 7.5 0 0 0 1.814-1.593l.369-.489c.296-.426.483-.882.972-1.121c1.049-.512 2.292.371 2.148 1.531c-.057.454-.352.855-.598 1.217a10.5 10.5 0 0 1-3.269 3.093c-5.369 3.235-12.376 1.059-14.976-4.642a10.5 10.5 0 0 1-.918-3.586c-.016-.225-.051-.694-.004-.975c.119-.711.73-1.251 1.443-1.312c.373-.032.711.074 1.026.267l2.678 1.805c.232.17.426.36.556.621c.422.848-.055 1.962-.96 2.242c-.319.099-.621.065-.942.002m13.355-6.831c-.408-.724-.856-1.388-1.456-1.971c-2.467-2.395-6.294-2.791-9.204-.968a7.5 7.5 0 0 0-1.814 1.593l-.37.489c-.295.427-.483.882-.971 1.12c-1.049.512-2.292-.372-2.147-1.532c.056-.453.352-.854.598-1.216a10.5 10.5 0 0 1 3.269-3.093C11.951-.228 18.957 1.948 21.556 7.65c.515 1.129.828 2.348.918 3.586c.017.225.052.694.005.975a1.606 1.606 0 0 1-1.444 1.312c-.373.031-.71-.075-1.025-.268l-2.678-1.804c-.232-.17-.427-.36-.556-.621c-.422-.848.055-1.962.96-2.242c.319-.099.62-.064.941-.003\"/>",
        check: "<path fill=\"currentColor\" d=\"M9.171 15.365L19.424 5.112c.703-.635 1.769-.588 2.314.235c.403.609.281 1.363-.192 1.886L10.232 18.547c-.17.154-.283.243-.496.33c-.574.233-1.178.074-1.625-.33L2.454 12.89c-.474-.524-.595-1.277-.192-1.886c.544-.823 1.611-.87 2.313-.235Z\"/>",
        trash: "<path fill=\"currentColor\" d=\"m19.003 7l-.939 13.142c-.045.408-.174.783-.433 1.106c-.387.485-.951.729-1.562.752H7.931c-.816-.031-1.552-.486-1.859-1.262a2 2 0 0 1-.136-.596L4.997 7H4a1.04 1.04 0 0 1-.625-.22c-.637-.51-.401-1.568.396-1.754L4 5h16c.923.053 1.385 1.171.625 1.78A1.04 1.04 0 0 1 20 7Zm-4.774-4.974c.895.209 1.035 1.47.211 1.872A1 1 0 0 1 14 4h-4c-.46-.026-.865-.305-.974-.771C8.876 2.584 9.37 2.036 10 2h4Z\"/>",
    };
    /* 后补：右侧胶囊栏用的三个图标（同样来自 MingCute，line/fill 成对） */
    LINE.sun = "<path fill=\"currentColor\" d=\"M11.034 19.741c.196-.73 1.139-.983 1.673-.448c.197.196.275.436.293.707v1c-.018.271-.096.511-.293.707c-.25.25-.624.351-.966.259c-.453-.122-.711-.515-.741-.966v-1Zm5.757-1.584c-.378-.654.11-1.5.866-1.5c.278 0 .503.114.707.293l.707.707c.179.204.293.43.293.707c0 .354-.193.689-.5.866c-.407.235-.868.139-1.207-.159l-.707-.707ZM6.602 16.691c.255.068.475.237.607.466c.235.406.139.867-.159 1.207l-.707.707c-.339.298-.8.394-1.207.159a1 1 0 0 1-.466-.607c-.096-.36.021-.695.259-.966l.707-.707c.271-.238.607-.356.966-.259m4.786 1.279a6.02 6.02 0 0 1-5.119-4.186C4.997 9.691 8.354 5.598 12.612 6.03a6.02 6.02 0 0 1 5.119 4.186c1.272 4.093-2.085 8.186-6.343 7.754m.202-9.948a4 4 0 0 0-2.133.892c-3.04 2.508-.966 7.461 2.953 7.064a4 4 0 0 0 2.133-.892c3.04-2.508.966-7.461-2.953-7.064m-8.849 4.944c-.73-.196-.983-1.139-.448-1.673c.196-.197.436-.275.707-.293h1c.271.018.511.096.707.293c.25.25.351.624.259.966c-.122.453-.515.711-.966.741H3Zm17 0c-.73-.196-.983-1.139-.448-1.673c.196-.197.436-.275.707-.293h1c.271.018.511.096.707.293c.25.25.351.624.259.966c-.122.453-.515.711-.966.741h-1ZM4.77 6.136c-.378-.654.11-1.5.866-1.5c.278 0 .503.114.707.293l.707.707c.179.204.293.429.293.707c0 .354-.193.689-.5.866c-.406.235-.867.139-1.207-.159l-.707-.707ZM18.623 4.67c.254.068.475.237.607.466c.235.406.139.867-.159 1.207l-.707.707c-.34.298-.8.394-1.207.159a1 1 0 0 1-.466-.607c-.096-.36.021-.695.259-.966l.707-.707c.271-.238.606-.355.966-.259m-7.589-1.929c.196-.73 1.139-.983 1.673-.448c.197.196.275.436.293.707v1c-.018.271-.096.511-.293.707c-.25.25-.624.351-.966.259c-.453-.122-.711-.515-.741-.966V3Z\"/>";
    FILL.sun = "<path fill=\"currentColor\" d=\"M12.229 19.026c.466.109.745.514.771.974v1c-.036.63-.584 1.124-1.229.974c-.466-.109-.745-.514-.771-.974v-1c.036-.63.584-1.124 1.229-.974M6.596 16.69c.26.068.483.241.617.473c.231.406.132.864-.163 1.201l-.707.707c-.338.295-.795.395-1.201.163a1 1 0 0 1-.474-.616c-.094-.358.024-.69.261-.961l.707-.707c.27-.236.602-.354.96-.26m11.315 0c.197.052.301.127.453.26l.707.707c.237.271.355.603.261.961a1 1 0 0 1-.714.714c-.358.094-.69-.024-.961-.261l-.707-.707l-.163-.213c-.429-.753.288-1.681 1.124-1.461M12.578 6.027a6 6 0 0 1 3.469 1.543a6 6 0 0 1 1.713 2.746c1.184 4.058-2.135 8.057-6.338 7.657a6 6 0 0 1-3.469-1.543a6 6 0 0 1-1.713-2.746c-1.184-4.058 2.135-8.057 6.338-7.657m-8.349 4.999c.797.186 1.033 1.244.396 1.754A1.04 1.04 0 0 1 4 13H3c-.307-.018-.583-.129-.78-.375a1 1 0 0 1-.194-.854c.109-.466.514-.745.974-.771h1Zm17 0c.797.186 1.033 1.244.396 1.754A1.04 1.04 0 0 1 21 13h-1c-.307-.018-.583-.129-.78-.375a1 1 0 0 1-.194-.854c.109-.466.514-.745.974-.771h1ZM5.889 4.668c.198.052.302.128.454.261l.707.707c.236.27.354.602.26.96a.99.99 0 0 1-.714.714c-.358.094-.69-.024-.96-.26l-.707-.707l-.163-.213c-.43-.753.287-1.681 1.123-1.462m12.729 0c.259.069.483.241.616.474c.232.405.132.863-.163 1.201l-.707.707c-.337.295-.795.394-1.201.163a1 1 0 0 1-.473-.617c-.094-.358.024-.69.26-.96l.707-.707c.271-.237.603-.355.961-.261m-6.389-2.642c.466.109.745.514.771.974v1c-.036.63-.584 1.124-1.229.974c-.466-.109-.745-.514-.771-.974V3c.036-.63.584-1.124 1.229-.974\"/>";
    LINE.moon = "<path fill=\"currentColor\" d=\"M10.625 20.896a9 9 0 0 1-3.67-1.443a9.06 9.06 0 0 1-3.259-3.982a9 9 0 0 1-.42-1.26c-.164-.651-.327-1.384.419-1.736c.195-.092.419-.118.63-.074c.274.057.521.206.787.294l.607.167c.428.094.842.137 1.281.138a6.03 6.03 0 0 0 4.777-2.369a6.03 6.03 0 0 0 1.188-4.282a6 6 0 0 0-.269-1.237c-.188-.568-.537-1.046-.105-1.603a1 1 0 0 1 .331-.276c.198-.103.411-.127.63-.097c1.457.2 3.024.979 4.153 1.905c5.506 4.515 3.804 13.395-2.988 15.542a9.1 9.1 0 0 1-4.092.313m-5.001-6.015a7.1 7.1 0 0 0 1.849 2.457a7 7 0 0 0 3.887 1.633c4.849.439 8.686-4.14 7.387-8.84a7 7 0 0 0-1.409-2.658a7.1 7.1 0 0 0-2.457-1.849c.089.683.148 1.343.092 2.032c-.294 3.636-3.074 6.653-6.675 7.239c-.901.147-1.774.104-2.674-.014\"/>";
    FILL.moon = "<path fill=\"currentColor\" d=\"M13.574 3.137c1.471.211 3.002.972 4.142 1.911c5.493 4.52 3.788 13.389-2.999 15.534a9 9 0 0 1-10.064-3.383a9 9 0 0 1-1.374-2.968c-.032-.126-.164-.623-.157-.869c.018-.614.618-1.086 1.219-.953c.271.06.517.204.78.291l.604.164c.425.092.839.134 1.275.136a6.03 6.03 0 0 0 4.777-2.37a6.03 6.03 0 0 0 .923-5.509c-.173-.527-.495-1.003-.152-1.534q.105-.163.263-.277c.225-.162.491-.212.763-.173\"/>";
    LINE.up = "<path fill=\"currentColor\" d=\"m11 6.757l-3.95 3.95c-.481.423-1.233.381-1.573-.207c-.235-.407-.139-.867.159-1.207l5.657-5.657c.149-.131.254-.207.448-.259c.36-.096.695.021.966.259l5.657 5.657c.298.34.394.8.159 1.207c-.34.588-1.092.63-1.573.207L13 6.757V20c-.036.543-.428 1-1 1s-.964-.457-1-1Z\"/>";
    FILL.up = "<path fill=\"currentColor\" d=\"m10.5 7.965l-3.096 3.096c-.62.553-1.509.612-2.121 0a1.505 1.505 0 0 1-.21-1.859l.21-.263l5.656-5.656c.345-.308.76-.483 1.229-.43c.351.039.634.198.893.43l5.657 5.656l.209.263c.18.286.258.63.221.966a1.5 1.5 0 0 1-.43.893c-.613.612-1.502.553-2.122 0L13.5 7.965V20c-.046.83-.634 1.5-1.5 1.5s-1.453-.67-1.5-1.5Z\"/>";
    /* 后补：颜色选择器的吸管图标（MingCute color-picker-fill） */
    LINE.eyedrop = "<path fill=\"currentColor\" d=\"M18.942 9.289c.256.648.375 1.286.213 1.978c-.129.555-.414 1.023-.8 1.437c-.088.095-.705.745-.984.938a2.02 2.02 0 0 1-1.969.174c-.289-.133-.339-.202-.582-.405l-6.485 6.485a3.16 3.16 0 0 1-2.122.879h-2c-.382-.022-.725-.206-.898-.56a1 1 0 0 1-.102-.44v-2c.01-.3.025-.488.103-.779c.139-.517.413-.955.776-1.343l6.485-6.485c-.203-.243-.272-.292-.405-.582a2.02 2.02 0 0 1 .174-1.969c.193-.279.843-.896.938-.984c.414-.386.882-.67 1.437-.8c.692-.162 1.33-.043 1.978.213l1.535-1.535c.325-.302.672-.543 1.092-.697c2.2-.803 4.45 1.152 3.964 3.443c-.123.58-.414 1.067-.813 1.497Zm-13.729 9.486h1c.279-.014.501-.106.707-.293l6.486-6.485l-1.414-1.415l-6.486 6.486a1.08 1.08 0 0 0-.293.707Z\"/>";
    FILL.eyedrop = LINE.eyedrop;
    /* 后补：关于页链接用的品牌图标（GitHub / Gitee 来自 Simple Icons，CC0；群组来自 MingCute group-fill） */
    LINE.github = "<path fill=\"currentColor\" d=\"M12 .297c-6.63 0-12 5.373-12 12c0 5.303 3.438 9.8 8.205 11.385c.6.113.82-.258.82-.577c0-.285-.01-1.04-.015-2.04c-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729c1.205.084 1.838 1.236 1.838 1.236c1.07 1.835 2.809 1.305 3.495.998c.108-.776.417-1.305.76-1.605c-2.665-.3-5.466-1.332-5.466-5.93c0-1.31.465-2.38 1.235-3.22c-.135-.303-.54-1.523.105-3.176c0 0 1.005-.322 3.3 1.23c.96-.267 1.98-.399 3-.405c1.02.006 2.04.138 3 .405c2.28-1.552 3.285-1.23 3.285-1.23c.645 1.653.24 2.873.12 3.176c.765.84 1.23 1.91 1.23 3.22c0 4.61-2.805 5.625-5.475 5.92c.42.36.81 1.096.81 2.22c0 1.606-.015 2.896-.015 3.286c0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12\"/>";
    FILL.github = LINE.github;
    LINE.gitee = "<path fill=\"currentColor\" d=\"M11.984 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12a12 12 0 0 0 12-12A12 12 0 0 0 12 0zm6.09 5.333c.328 0 .593.266.592.593v1.482a.594.594 0 0 1-.593.592H9.777c-.982 0-1.778.796-1.778 1.778v5.63c0 .327.266.592.593.592h5.63c.982 0 1.778-.796 1.778-1.778v-.296a.593.593 0 0 0-.592-.593h-4.15a.59.59 0 0 1-.592-.592v-1.482a.593.593 0 0 1 .593-.592h6.815c.327 0 .593.265.593.592v3.408a4 4 0 0 1-4 4H5.926a.593.593 0 0 1-.593-.593V9.778a4.444 4.444 0 0 1 4.445-4.444h8.296Z\"/>";
    FILL.gitee = LINE.gitee;
    LINE.group = "<path fill=\"currentColor\" d=\"M13.466 13.027c2.059.238 3.476 1.944 3.534 3.973v1.5c-.024.535-.272 1.019-.743 1.295A1.6 1.6 0 0 1 15.5 20h-12c-.535-.024-1.019-.271-1.295-.743A1.6 1.6 0 0 1 2 18.5V17c.065-2.266 1.734-3.935 4-4h7ZM19 19v-2l-.029-.538C18.815 14.998 18.108 13.923 17 13h2c.538.018 1.046.136 1.514.41q.334.195.607.469c.573.573.852 1.32.879 2.121v1.5c-.024.535-.272 1.019-.743 1.295A1.6 1.6 0 0 1 20.5 19Zm-.593-12.973a3 3 0 0 1 1.714.852c2.018 2.017.295 5.475-2.528 5.094a3 3 0 0 1-1.714-.852c-2.018-2.017-.295-5.475 2.528-5.094M9.99 3.026a4.5 4.5 0 0 1 2.525 1.133c3.227 2.914.814 8.281-3.505 7.815a4.5 4.5 0 0 1-2.525-1.133C3.258 7.927 5.671 2.56 9.99 3.026\"/>";
    FILL.group = LINE.group;
    /* 后补：标题栏「热重载」按钮（MingCute refresh-1-line） */
    LINE.reload = "<path fill=\"currentColor\" d=\"M19.521 9.287c-.488-1.415-1.427-2.683-2.605-3.6a8.04 8.04 0 0 0-3.457-1.553c-5.27-.985-10.043 3.493-9.404 8.818c.53 4.412 4.622 7.581 9.031 6.975a8.07 8.07 0 0 0 4.802-2.509l.401-.47c.096-.123.372-.566.568-.725c.587-.476 1.498-.126 1.617.62c.083.521-.297.931-.59 1.311l-.5.591a9.94 9.94 0 0 1-4.555 2.847a10.034 10.034 0 0 1-12.242-6.216C.395 9.368 4.496 2.771 10.846 2.065a10 10 0 0 1 3.781.287a10.05 10.05 0 0 1 6.937 6.726c.219.701.351 1.429.409 2.161c.057.72.076 1.533-.799 1.752c-.319.08-.608.009-.885-.151l-2.673-1.802l-.246-.232c-.249-.3-.303-.73-.157-1.089c.42-1.037 1.502-.61 2.308-.43\"/>";
    FILL.reload = LINE.reload;
    function icon(name, size = 20, solid = false) {
        const body = (solid ? FILL : LINE)[name] || (solid ? FILL : LINE).about;
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', String(size));
        svg.setAttribute('height', String(size));
        svg.setAttribute('fill', 'currentColor');
        svg.setAttribute('aria-hidden', 'true');
        svg.innerHTML = body;
        return svg;
    }
    PC.icon = icon;
})(PC || (PC = {}));
/** 基础控件：Switch / Select / Input / Slider / Button / Tooltip / Dialog。 */
var PC;
(function (PC) {
    function Switch(o) {
        const input = PC.h('input', { attrs: { type: 'checkbox', disabled: !!o.disabled } });
        input.checked = !!o.checked;
        input.addEventListener('change', () => o.onChange(input.checked));
        return PC.h('label', { class: 'pc-switch' }, input, PC.h('span', { class: 'pc-track' }, PC.h('span', { class: 'pc-thumb' })));
    }
    PC.Switch = Switch;
    function Select(o) {
        let value = o.value;
        let open = false;
        const labelEl = PC.h('span', { class: 'pc-select-label', text: pickLabel() });
        const menu = PC.h('div', { class: 'pc-select-menu' });
        const root = PC.h('div', { class: 'pc-select' }, PC.h('button', { class: 'pc-select-btn', attrs: { type: 'button' } }, labelEl, PC.h('i', { class: 'pc-select-arrow' })));
        function pickLabel() {
            const hit = o.options.filter((x) => x.value === value)[0];
            return hit ? hit.label : '';
        }
        function close() {
            open = false;
            root.classList.remove('pc-open');
            if (menu.parentNode)
                menu.parentNode.removeChild(menu);
            document.removeEventListener('mousedown', onDocDown, true);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close, true);
        }
        function onDocDown(e) {
            /* 必须看 composedPath：事件跨出 Shadow DOM 时 e.target 会被重定向成宿主元素，
               直接拿 e.target 做 root.contains / menu.contains 永远是 false，
               结果就是「菜单一按就关、选项点不中、再点按钮关了又开」。 */
            const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
            if (path.includes(root) || path.includes(menu))
                return;
            if (e.target instanceof Node && (root.contains(e.target) || menu.contains(e.target)))
                return;
            close();
        }
        /** 菜单定位：fixed + 挂到 shadow root，避免被 .pc-body 裁剪或被下面的行盖住 */
        function place() {
            const btn = root.querySelector('.pc-select-btn');
            const r = btn.getBoundingClientRect();
            menu.style.position = 'fixed';
            menu.style.left = Math.round(r.left) + 'px';
            menu.style.width = Math.round(r.width) + 'px';
            menu.style.zIndex = '2147483400';
            const vh = window.innerHeight;
            const want = menu.offsetHeight;
            const below = r.bottom + 6;
            menu.style.top = (below + want > vh - 12 ? Math.max(12, r.top - want - 6) : below) + 'px';
        }
        function renderMenu() {
            PC.clear(menu);
            for (const opt of o.options) {
                menu.appendChild(PC.h('div', {
                    class: 'pc-select-item' + (opt.value === value ? ' pc-on' : ''),
                    text: opt.label,
                    on: {
                        click: (e) => {
                            e.stopPropagation();
                            value = opt.value;
                            labelEl.textContent = pickLabel();
                            close();
                            o.onChange(opt.value);
                        },
                    },
                }));
            }
        }
        root.querySelector('.pc-select-btn').addEventListener('click', function () {
            if (open)
                return close();
            open = true;
            root.classList.add('pc-open');
            renderMenu();
            const host = root.getRootNode().host ? root.getRootNode() : document.body;
            if (!host)
                return close();
            host.appendChild(menu);
            menu.style.visibility = 'hidden';
            place();
            menu.style.visibility = '';
            document.addEventListener('mousedown', onDocDown, true);
            window.addEventListener('scroll', close, true);
            window.addEventListener('resize', close, true);
            PC.onLeave(close);
        });
        return Object.assign(root, {
            setValue(next) {
                value = o.options.some(item => item.value === next) ? next : o.value;
                labelEl.textContent = pickLabel();
                if (open)
                    renderMenu();
            },
        });
    }
    PC.Select = Select;
    function Input(o) {
        const el = PC.h('input', { class: 'pc-input', attrs: { type: 'text', placeholder: o.placeholder || '' } });
        el.value = o.value || '';
        if (o.onInput)
            el.addEventListener('input', () => o.onInput(el.value));
        return el;
    }
    PC.Input = Input;
    function Slider(o) {
        const val = PC.h('span', { class: 'pc-slider-value', text: fmt(o.value) });
        const range = PC.h('input', {
            attrs: { type: 'range', min: o.min, max: o.max, step: o.step || 1 },
        });
        range.value = String(o.value);
        function fmt(v) {
            return v + (o.suffix || '');
        }
        range.addEventListener('input', function () {
            const n = Number(range.value);
            val.textContent = fmt(n);
            o.onInput(n);
        });
        return PC.h('div', { class: 'pc-slider' }, range, val);
    }
    PC.Slider = Slider;
    function Button(o) {
        const cls = [
            'pc-btn',
            o.variant === 'primary' ? 'pc-primary' : '',
            o.variant === 'ghost' ? 'pc-ghost' : '',
            o.block ? 'pc-block' : '',
        ]
            .filter(Boolean)
            .join(' ');
        return PC.h('button', {
            class: cls,
            attrs: { type: 'button', disabled: !!o.disabled },
            text: o.label,
            on: { click: () => o.onClick() },
        });
    }
    PC.Button = Button;
    /* ---------- 图片选择：使用网址 / 本地图片（二选一） ---------- */
    const IMG_ORIGIN = 'https://shequ.pickcat.com';
    /** 把用户输入的地址规整成可以放进 <img> 的 src；CSS 渐变/颜色返回空串。 */
    function imgPreviewSrc(raw) {
        let t = String(raw == null ? '' : raw).trim();
        if (!t)
            return '';
        t = t.replace(/^[<"'\s]+|[>"'\s]+$/g, '').trim();
        if (!t)
            return '';
        if (/^data:image\//i.test(t))
            return t;
        if (/^(repeating-)?(linear|radial|conic)-gradient\(/i.test(t))
            return '';
        if (/^url\(/i.test(t))
            return '';
        if (/^#[0-9a-fA-F]{3,8}$/.test(t))
            return '';
        if (/^(rgba?|hsla?|oklch|oklab|lab|lch|color)\(/i.test(t))
            return '';
        const md = t.match(/^!?\[([^\]\s]{6,})\]$/);
        if (md)
            t = md[1];
        const m = t.match(/^(?:https?:\/\/(?:www\.)?pickcat\.dao3\.fun)?\/?(?:api\/v1\/)?files\/([A-Za-z0-9_-]{6,})\/?$/i);
        if (m)
            return IMG_ORIGIN + '/api/v1/files/' + m[1];
        if (/^[A-Za-z0-9_-]{6,}$/.test(t) && t.indexOf('.') < 0)
            return IMG_ORIGIN + '/api/v1/files/' + t;
        if (/^\/\//.test(t))
            return 'https:' + t;
        if (/^\//.test(t))
            return IMG_ORIGIN + t;
        if (!/^https?:\/\//i.test(t))
            return 'https://' + t;
        return t;
    }
    PC.imgPreviewSrc = imgPreviewSrc;
    function ImagePicker(o) {
        let urlVal = o.url || '';
        let dataVal = o.data || '';
        let mode = dataVal ? 'file' : 'url';
        let actionBtns = [];
        const shot = PC.h('div', { class: 'pc-pick-shot' });
        const img = PC.h('img', { class: 'pc-pick-img', attrs: { alt: '' } });
        const ph = PC.h('span', { class: 'pc-pick-ph', text: '未设置' });
        shot.appendChild(img);
        shot.appendChild(ph);
        const segUrl = PC.h('button', { class: 'seg-btn', attrs: { type: 'button' }, text: '使用网址' });
        const segFile = PC.h('button', { class: 'seg-btn', attrs: { type: 'button' }, text: '本地图片' });
        const seg = PC.h('div', { class: 'seg' }, segUrl, segFile);
        const urlIn = Input({ value: urlVal, placeholder: o.placeholder || '图床直链 / 站内图片 ID / ![图片ID]' });
        const fileInput = PC.h('input', { class: 'pc-file', attrs: { type: 'file', accept: 'image/*' } });
        const fileName = PC.h('span', { class: 'pc-pick-name', text: dataVal ? '已选择本地图片' : '未选择图片' });
        const clearBtn = Button({
            label: '清除',
            variant: 'ghost',
            onClick: () => {
                mode = 'url';
                urlVal = '';
                dataVal = '';
                urlIn.value = '';
                fileInput.value = '';
                fileName.textContent = '未选择图片';
                paint();
                if (o.onChange)
                    o.onChange();
                if (o.onClear)
                    o.onClear();
            },
        });
        const fileBtn = Button({ label: '选择本地图片', onClick: () => fileInput.click() });
        const urlRow = PC.h('div', { class: 'pc-pick-row' }, urlIn, clearBtn);
        const fileRow = PC.h('div', { class: 'pc-pick-row' }, fileBtn, fileName, fileInput, clearBtn);
        const body = PC.h('div', { class: 'pc-pick-body' });
        const side = PC.h('div', { class: 'pc-pick-side' }, seg, body);
        const el = PC.h('div', { class: 'pc-picker' }, shot, side);
        if (o.hint)
            body.appendChild(PC.h('div', { class: 'pc-hint pc-pick-hint', text: o.hint }));
        function paint() {
            segUrl.classList.toggle('on', mode === 'url');
            segFile.classList.toggle('on', mode === 'file');
            // 网址预览刷新时保留输入框、光标和输入法组合状态。
            const row = mode === 'url' ? urlRow : fileRow;
            if (body.firstElementChild !== row) {
                body.replaceChildren(row);
                if (o.hint)
                    body.appendChild(PC.h('div', { class: 'pc-hint pc-pick-hint', text: o.hint }));
            }
            if (clearBtn.parentNode !== row)
                row.appendChild(clearBtn);
            for (const b of actionBtns)
                if (b.parentNode !== row)
                    row.appendChild(b);
            const raw = (mode === 'url' ? urlVal : dataVal).trim();
            seg.querySelectorAll('.seg-btn').forEach((x) => x.setAttribute('aria-pressed', x === (mode === 'url' ? segUrl : segFile) ? 'true' : 'false'));
            shot.classList.remove('pc-err');
            shot.style.background = '';
            shot.classList.remove('pc-css');
            img.onerror = () => {
                shot.classList.add('pc-err');
                img.style.display = 'none';
                ph.style.display = '';
                ph.textContent = '图片加载失败';
            };
            if (!raw) {
                img.removeAttribute('src');
                img.style.display = 'none';
                ph.style.display = '';
                ph.textContent = '未设置';
                return;
            }
            const src = imgPreviewSrc(raw);
            if (src) {
                ph.style.display = 'none';
                img.style.display = 'block';
                img.removeAttribute('src');
                img.src = src;
            }
            else if (/^url\(/i.test(raw) || /^(repeating-)?(linear|radial|conic)-gradient\(/i.test(raw) || /^#[0-9a-fA-F]{3,8}$/.test(raw) || /^(rgba?|hsla?|oklch|oklab|lab|lch|color)\(/i.test(raw)) {
                /* 背景框允许写 CSS 渐变 / 颜色，预览直接刷背景 */
                img.style.display = 'none';
                ph.style.display = 'none';
                shot.style.background = raw;
                shot.classList.add('pc-css');
            }
            else {
                img.style.display = 'none';
                ph.style.display = '';
                ph.textContent = '无法预览';
            }
        }
        let urlTimer = 0;
        urlIn.addEventListener('input', () => {
            urlVal = urlIn.value;
            if (urlVal.trim())
                dataVal = '';
            fileName.textContent = '未选择图片';
            clearTimeout(urlTimer);
            urlTimer = window.setTimeout(() => { urlTimer = 0; paint(); }, 300);
            if (o.onChange)
                o.onChange();
        });
        PC.onLeave(() => clearTimeout(urlTimer));
        segUrl.addEventListener('click', () => {
            if (mode === 'url')
                return;
            mode = 'url';
            dataVal = '';
            fileName.textContent = '未选择图片';
            paint();
        });
        segFile.addEventListener('click', () => {
            if (mode === 'file')
                return;
            mode = 'file';
            urlVal = '';
            urlIn.value = '';
            paint();
        });
        fileInput.addEventListener('change', () => {
            const file = fileInput.files && fileInput.files[0];
            if (!file)
                return;
            fileName.textContent = '处理中…';
            const reader = new FileReader();
            reader.onload = () => {
                const im = new Image();
                im.onload = () => {
                    try {
                        const cv = document.createElement('canvas');
                        let w;
                        let hgt;
                        if (o.square) {
                            w = o.square;
                            hgt = o.square;
                        }
                        else {
                            const maxW = o.maxWidth || 512;
                            const scale = Math.min(1, maxW / (im.width || maxW));
                            w = Math.max(1, Math.round(im.width * scale));
                            hgt = Math.max(1, Math.round(im.height * scale));
                        }
                        cv.width = w;
                        cv.height = hgt;
                        const g = cv.getContext('2d');
                        if (!g) {
                            fileName.textContent = '处理失败';
                            return;
                        }
                        g.drawImage(im, 0, 0, w, hgt);
                        const duri = o.format === 'jpeg' ? cv.toDataURL('image/jpeg', o.quality || 0.85) : cv.toDataURL('image/png');
                        dataVal = duri;
                        urlVal = '';
                        urlIn.value = '';
                        fileName.textContent = '已选择：' + (file.name || '本地图片');
                        paint();
                        if (o.onChange)
                            o.onChange();
                    }
                    catch (e) {
                        fileName.textContent = '处理失败';
                    }
                };
                im.onerror = () => { fileName.textContent = '图片读不出来'; };
                im.src = String(reader.result || '');
            };
            reader.onerror = () => { fileName.textContent = '读取失败'; };
            reader.readAsDataURL(file);
        });
        paint();
        const handle = {
            el,
            get mode() { return mode; },
            url() { return urlVal.trim(); },
            data() { return dataVal; },
            set(u, d) {
                const local = /^data:image\//i.test(u);
                urlVal = local ? '' : u || '';
                dataVal = d || (local ? u : '');
                urlIn.value = urlVal;
                if (!dataVal)
                    fileInput.value = '';
                fileName.textContent = dataVal ? '已选择本地图片' : '未选择图片';
                mode = dataVal ? 'file' : 'url';
                paint();
            },
            clear() {
                urlVal = '';
                dataVal = '';
                urlIn.value = '';
                fileInput.value = '';
                fileName.textContent = '未选择图片';
                mode = 'url';
                paint();
            },
            setActions(btns) {
                actionBtns = btns ? btns.slice() : [];
                paint();
            },
        };
        return handle;
    }
    PC.ImagePicker = ImagePicker;
    /* ---------- 提示 ---------- */
    function Tooltip(content, child) {
        return PC.h('span', { class: 'pc-tip', attrs: { 'data-tip': content } }, child);
    }
    PC.Tooltip = Tooltip;
    function Dialog(o) {
        const close = () => {
            if (mask.parentNode)
                mask.parentNode.removeChild(mask);
        };
        const mask = PC.h('div', { class: 'pc-dialog-mask' }, PC.h('div', { class: 'pc-dialog' }, PC.h('div', { class: 'pc-dialog-head', text: o.title }), PC.h('div', { class: 'pc-dialog-body' }, typeof o.body === 'string' ? document.createTextNode(o.body) : o.body), PC.h('div', { class: 'pc-dialog-foot' }, Button({
            label: o.cancelText || '取消',
            variant: 'ghost',
            onClick: () => {
                if (o.onCancel)
                    o.onCancel();
                close();
            },
        }), Button({
            label: o.okText || '确定',
            variant: 'primary',
            onClick: () => {
                if (o.onOk)
                    o.onOk();
                close();
            },
        }))));
        mask.addEventListener('click', (e) => {
            if (e.target === mask) {
                if (o.onCancel)
                    o.onCancel();
                close();
            }
        });
        return mask;
    }
    PC.Dialog = Dialog;
})(PC || (PC = {}));
/** 分组与行。视觉参考：组标题 + 一张卡片 + 行间细分割线 + 右侧 2/7 控件栏。 */
var PC;
(function (PC) {
    function SettingsGroup(title, desc, rows) {
        return PC.h('section', { class: 'pc-group' }, title ? PC.h('h3', { class: 'pc-group-title', text: title }) : null, desc ? PC.h('p', { class: 'pc-group-desc', text: desc }) : null, PC.h('div', { class: 'pc-card' }, ...rows));
    }
    PC.SettingsGroup = SettingsGroup;
    function SettingsRow(o) {
        const controls = o.control ? (Array.isArray(o.control) ? o.control : [o.control]) : [];
        return PC.h('div', { class: 'pc-row' }, PC.h('div', { class: 'pc-row-l' }, PC.h('div', { class: 'pc-row-title', text: o.title }), o.desc ? PC.h('div', { class: 'pc-desc' + (o.danger ? ' pc-danger' : ''), text: o.desc }) : null, o.bottom ? PC.h('div', { class: 'pc-row-bottom' }, o.bottom) : null), PC.h('div', { class: 'pc-row-r' }, ...controls));
    }
    PC.SettingsRow = SettingsRow;
    /** 整宽内容行（例如壁纸缩略图网格） */
    function FullRow(child) {
        return PC.h('div', { class: 'pc-row' }, PC.h('div', { class: 'pc-row-l', style: { width: '100%' } }, child));
    }
    PC.FullRow = FullRow;
})(PC || (PC = {}));
/** 悬浮胶囊导航：常态 40px 只露图标，hover 展开 186px 并出文字。
 *  选中项同时换实心图标（Bewly 的 line/fill 两套）。
 *  左右两侧共用同一套实现：左侧放分区导航，右侧放快捷动作（明暗 / 回顶 / 关闭）。 */
var PC;
(function (PC) {
    function Rail(tabs, activeId, onSelect, side = 'left') {
        const items = {};
        const el = PC.h('nav', {
            class: 'pc-rail' + (side === 'right' ? ' pc-rail-right' : ''),
            attrs: { 'aria-label': side === 'right' ? '快捷动作' : '设置分区' },
        });
        for (const tab of tabs) {
            const line = PC.icon(tab.icon, 20);
            line.classList.add('pc-ico-line');
            const solid = PC.icon(tab.icon, 20, true);
            solid.classList.add('pc-ico-solid');
            const btn = PC.h('button', {
                class: 'pc-rail-item' + (tab.id === activeId ? ' pc-on' : ''),
                attrs: { type: 'button', title: tab.label, 'data-tab': tab.id, 'aria-label': tab.label },
                on: { click: () => onSelect(tab.id) },
            }, line, solid, PC.h('span', { class: 'pc-rail-text', text: tab.label }));
            items[tab.id] = btn;
            el.appendChild(btn);
        }
        return {
            el: el,
            setActive: function (id) {
                for (const key of Object.keys(items))
                    items[key].classList.toggle('pc-on', key === id);
            },
        };
    }
    PC.Rail = Rail;
})(PC || (PC = {}));
/** 面板外壳：遮罩 + 居中玻璃窗口 + 悬浮导航 + 可滚动内容。 */
var PC;
(function (PC) {
    function Shell(o) {
        let current = o.initial || (o.tabs[0] && o.tabs[0].id) || '';
        const body = PC.h('div', { class: 'pc-body' });
        const mask = PC.h('div', { class: 'pc-mask' });
        const rail = PC.Rail(o.tabs, current, function (id) {
            go(id);
        });
        const win = PC.h('div', { class: 'pc-win', attrs: { role: 'dialog', 'aria-modal': 'true' } }, PC.h('div', { class: 'pc-head' }, PC.h('span', { text: o.title }), PC.h('div', { class: 'pc-head-actions' }, ...(o.headButtons || []), PC.h('button', {
            class: 'pc-close',
            attrs: { type: 'button', title: '关闭', 'aria-label': '关闭' },
            on: { click: () => close() },
        }, PC.icon('close', 18)))), body);
        // 导航放在窗口外面（窗口有 overflow:hidden，放里面会被裁掉）
        let actionRail = null;
        if (o.actions && o.actions.length) {
            actionRail = PC.Rail(o.actions, '', function (id) {
                if (o.onAction)
                    o.onAction(id);
            }, 'right');
        }
        const kids = [rail.el, win];
        if (actionRail)
            kids.push(actionRail.el);
        const wrap = PC.h('div', { class: 'pc-wrap' + (actionRail ? ' pc-has-right' : '') }, ...kids);
        mask.appendChild(wrap);
        function render() {
            PC.leavePage();
            PC.clear(body);
            const page = o.pages[current];
            if (page)
                body.appendChild(page());
            rail.setActive(current);
        }
        function go(id) {
            if (!o.pages[id])
                return;
            current = id;
            if (mask.classList.contains('pc-open'))
                render();
            body.scrollTop = 0;
        }
        function open() {
            mask.inert = false;
            mask.classList.add('pc-open');
            render();
        }
        function close() {
            PC.leavePage();
            mask.classList.remove('pc-open');
            mask.inert = true;
            if (o.onClose)
                o.onClose();
        }
        return {
            el: mask,
            open: open,
            close: close,
            isOpen: function () {
                return mask.classList.contains('pc-open');
            },
            go: go,
            body: body,
        };
    }
    PC.Shell = Shell;
})(PC || (PC = {}));
/** 存储读写：面板与 content.js 共用同一批键，面板只做「读写 + 订阅」，
 *  具体生效由 content.js 自己的 storage.onChanged 监听完成。 */
var PC;
(function (PC) {
    PC.hasChrome = () => typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local;
    // 分区重建/关闭时统一释放存储订阅、外部菜单和待提交编辑。
    const disposers = new Set();
    function onLeave(fn) { disposers.add(fn); }
    PC.onLeave = onLeave;
    function leavePage() {
        for (const dispose of disposers)
            dispose();
        disposers.clear();
    }
    PC.leavePage = leavePage;
    PC.Store = {
        get(keys, done) {
            if (!PC.hasChrome())
                return done({});
            try {
                chrome.storage.local.get(keys, (res) => done(res || {}));
            }
            catch (e) {
                done({});
            }
        },
        set(obj) {
            if (!PC.hasChrome())
                return;
            try {
                chrome.storage.local.set(obj);
            }
            catch (e) {
                /* 存不下就算了 */
            }
        },
        on(keys, cb) {
            if (!PC.hasChrome() || !chrome.storage.onChanged)
                return;
            const listener = (changes, area) => {
                if (area !== 'local')
                    return;
                const hit = {};
                for (const k of keys)
                    if (changes[k])
                        hit[k] = changes[k].newValue;
                if (Object.keys(hit).length)
                    cb(hit);
            };
            chrome.storage.onChanged.addListener(listener);
            onLeave(() => chrome.storage.onChanged.removeListener(listener));
        },
    };
    /** 宿主桥：content.js 提供的「写存储 + 立刻重新应用」。
     *  背景、指针、隐藏大猫这些必须调 applyXxx() 才会即时生效，光写存储要等刷新。
     *  桥不在（预览页、或 content.js 没起来）就退回纯写存储。 */
    PC.Host = {
        available() {
            return !!window.__pickcatHost;
        },
        apply(patch, done) {
            const h = window.__pickcatHost;
            if (h && typeof h.apply === 'function') {
                try {
                    h.apply(patch, done);
                    return;
                }
                catch (e) {
                    /* 落到下面的纯存储写入 */
                }
            }
            PC.Store.set(patch);
            if (done)
                done();
        },
        openAssistant(tab) {
            this.call('openAssistant', tab);
        },
        /** PickScribe 开放接口的连接状态（只读快照）。 */
        linkStatus() {
            const h = window.__pickcatHost;
            if (h && typeof h.linkStatus === 'function') {
                try {
                    return h.linkStatus();
                }
                catch (e) {
                    return null;
                }
            }
            return null;
        },
        /** 写 AI 配置并立刻应用（content.js 的 aiApplyCfg 会落盘 + 重挂角色）。 */
        setAiCfg(patch) {
            const h = window.__pickcatHost;
            if (h && typeof h.setAiCfg === 'function') {
                try {
                    h.setAiCfg(patch);
                    return;
                }
                catch (e) {
                    /* 落到纯存储写入 */
                }
            }
            PC.Store.set({ pickcat_ai_cfg: patch });
        },
        resetAll(done) {
            const h = window.__pickcatHost;
            if (h && typeof h.resetAll === 'function') {
                try {
                    h.resetAll(done);
                    return;
                }
                catch (e) {
                    /* 忽略 */
                }
            }
            if (done)
                done();
        },
        checkUpdate(done) {
            const h = window.__pickcatHost;
            if (h && typeof h.checkUpdate === 'function') {
                try {
                    const p = h.checkUpdate();
                    if (p && typeof p.then === 'function')
                        p.then(done, () => done(null));
                    else
                        done(null);
                    return;
                }
                catch (e) {
                    /* 忽略 */
                }
            }
            done(null);
        },
        linkAction(name) {
            this.call('linkAction', name);
        },
        /** 切换站点明暗（带扩散动画，走 content script 那边的实现）。 */
        toggleSiteTheme() {
            this.call('toggleSiteTheme');
        },
        /** 统一调桥上的无返回值方法。 */
        call(name, arg) {
            const h = window.__pickcatHost;
            if (!h || typeof h[name] !== 'function')
                return;
            try {
                h[name](arg);
            }
            catch (e) {
                /* 忽略 */
            }
        },
    };
})(PC || (PC = {}));
/** 面板外观页：主题色、玻璃、阴影、圆角、字号、密度。 */
var PC;
(function (PC) {
    function AppearancePage(ctx) {
        const wrap = PC.h('div');
        /* 主题色 */
        const swatches = PC.h('div', { class: 'pc-swatches' });
        const paintSwatches = () => {
            PC.clear(swatches);
            for (const color of PC.ACCENT_PRESETS) {
                const on = color.toLowerCase() === ctx.cfg.accent.toLowerCase();
                const dot = PC.h('button', {
                    class: 'pc-swatch' + (on ? ' pc-on' : ''),
                    attrs: { type: 'button', title: color, 'aria-label': color },
                    style: { background: color },
                    on: { click: () => { ctx.set({ accent: color }); paintSwatches(); } },
                });
                swatches.appendChild(dot);
            }
            const pickerWrap = PC.h('label', { class: 'pc-swatch pc-swatch-pick', attrs: { title: '自定义颜色' } }, PC.icon('appearance', 14), PC.h('input', {
                attrs: { type: 'color', value: ctx.cfg.accent },
                on: {
                    input: (e) => {
                        ctx.set({ accent: e.target.value });
                        paintSwatches();
                    },
                },
            }));
            swatches.appendChild(pickerWrap);
        };
        paintSwatches();
        /* 亚克力 */
        const blurRow = PC.SettingsRow({
            title: '亚克力模糊',
            desc: '背景糊开的程度，30px 是 Windows 亚克力的基准值；0 等于关掉。',
            control: PC.Slider({ min: 0, max: 40, value: ctx.cfg.blur, suffix: 'px', onInput: (v) => ctx.set({ blur: v }) }),
        });
        const satRow = PC.SettingsRow({
            title: '亚克力饱和度',
            desc: '透出来那层的颜色浓度，125% 左右最接近 Windows；太高会发脏。',
            control: PC.Slider({ min: 100, max: 200, value: ctx.cfg.sat, suffix: '%', onInput: (v) => ctx.set({ sat: v }) }),
        });
        const noiseRow = PC.SettingsRow({
            title: '亚克力噪声',
            desc: '磨砂颗粒的强度，0 是光滑玻璃，4% 左右最像 Win11；太大会显脏。',
            control: PC.Slider({ min: 0, max: 10, step: 0.5, value: ctx.cfg.noise, suffix: '%', onInput: (v) => ctx.set({ noise: v }) }),
        });
        /* 阴影 */
        const shadowRow = PC.SettingsRow({
            title: '阴影强度',
            desc: '影响卡片、下拉与窗口的层次感。',
            control: PC.Select({
                value: ctx.cfg.shadow,
                options: [
                    { value: 'none', label: '无' },
                    { value: 'soft', label: '弱' },
                    { value: 'normal', label: '标准' },
                    { value: 'strong', label: '强' },
                ],
                onChange: (v) => ctx.set({ shadow: v }),
            }),
        });
        /* 圆角 */
        const radiusRow = PC.SettingsRow({
            title: '圆角',
            desc: '卡片、控件与弹窗统一使用这个值。',
            control: PC.Select({
                value: String(ctx.cfg.radius),
                options: [
                    { value: '8', label: '8 px' },
                    { value: '12', label: '12 px' },
                    { value: '16', label: '16 px' },
                ],
                onChange: (v) => ctx.set({ radius: Number(v) }),
            }),
        });
        /* 字号 */
        const fontRow = PC.SettingsRow({
            title: '字号',
            desc: '面板整体基准字号，13 – 16 px。',
            control: PC.Slider({ min: 13, max: 16, step: 0.2, value: ctx.cfg.font, suffix: 'px', onInput: (v) => ctx.set({ font: v }) }),
        });
        /* 密度 */
        const densityRow = PC.SettingsRow({
            title: '行间距',
            desc: '紧凑适合一屏看更多，宽松更好点。',
            control: PC.Select({
                value: ctx.cfg.density,
                options: [
                    { value: 'compact', label: '紧凑' },
                    { value: 'normal', label: '标准' },
                    { value: 'comfy', label: '宽松' },
                ],
                onChange: (v) => ctx.set({ density: v }),
            }),
        });
        PC.append(wrap, [
            PC.SettingsGroup('颜色', '主题色会用在主按钮、选中态与开关上；默认是品牌红。', [
                PC.SettingsRow({ title: '主题色', desc: '和站点主色保持一致，选了自定义色也能随时换回。', control: PC.h('span') }),
                PC.FullRow(swatches),
            ]),
            PC.SettingsGroup('亚克力与层次', '模糊、饱和度、噪声与阴影共同决定材质感；机器卡就往下调模糊。', [
                blurRow,
                satRow,
                noiseRow,
                shadowRow,
            ]),
            PC.SettingsGroup('排版', '这些值会影响整个面板，不用重启。', [radiusRow, fontRow, densityRow]),
        ]);
        return wrap;
    }
    PC.AppearancePage = AppearancePage;
})(PC || (PC = {}));
/** 输入增强页：自动加后缀（5 个控件 + 后缀词表）。 */
var PC;
(function (PC) {
    const K_ON = 'pickcat_enabled';
    const K_LIST = 'pickcat_suffixes_v2';
    const K_MODE = 'pickcat_suffix_mode';
    const K_RANDOM = 'pickcat_random';
    const K_TOAST = 'pickcat_toast_enabled';
    const KEYS = [K_ON, K_LIST, K_MODE, K_RANDOM, K_TOAST];
    function TypingPage(_ctx) {
        const wrap = PC.h('div');
        let list = [];
        /* ---------- 自动加后缀 ---------- */
        const onSwitch = PC.Switch({ checked: false, onChange: (v) => PC.Store.set({ [K_ON]: v }) });
        const modeSelect = PC.Select({
            value: 'line',
            options: [
                { value: 'line', label: '按行加（换行时）' },
                { value: 'sentence', label: '按句加（标点前）' },
            ],
            onChange: (v) => PC.Store.set({ [K_MODE]: v }),
        });
        const randomSwitch = PC.Switch({ checked: false, onChange: (v) => PC.Store.set({ [K_RANDOM]: v }) });
        const toastSwitch = PC.Switch({ checked: true, onChange: (v) => PC.Store.set({ [K_TOAST]: v }) });
        /* ---------- 词表 ---------- */
        const listBox = PC.h('div', { class: 'pc-suffix-list' });
        const addInput = PC.Input({ placeholder: '输入新词，例如：喵' });
        addInput.maxLength = 12;
        const addBtn = PC.Button({
            label: '添加',
            variant: 'primary',
            onClick: () => {
                const text = (addInput.value || '').trim();
                if (!text)
                    return;
                if (list.length >= 12)
                    return;
                if (list.some((s) => s.text === text)) {
                    addInput.value = '';
                    return;
                }
                list.push({ text, enabled: true });
                addInput.value = '';
                saveList();
                paintList();
            },
        });
        addInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229)
                addBtn.click();
        });
        function saveList() {
            PC.Store.set({ [K_LIST]: list });
        }
        function paintList() {
            addBtn.disabled = list.length >= 12;
            PC.clear(listBox);
            if (!list.length) {
                listBox.appendChild(PC.h('div', { class: 'pc-suffix-empty', text: '还没有词，加一个试试。' }));
                return;
            }
            list.forEach((item, index) => {
                const row = PC.h('div', { class: 'pc-suffix-row' }, PC.h('span', { class: 'pc-suffix-text', text: item.text }), PC.h('span', { class: 'pc-suffix-ops' }, PC.Switch({
                    checked: item.enabled,
                    onChange: (v) => {
                        item.enabled = v;
                        saveList();
                    },
                }), PC.Button({
                    label: '删除',
                    variant: 'ghost',
                    onClick: () => {
                        list.splice(index, 1);
                        saveList();
                        paintList();
                    },
                })));
                listBox.appendChild(row);
            });
        }
        /* ---------- 装配 ---------- */
        PC.append(wrap, [
            PC.SettingsGroup('自动加后缀', '在输入框里按行或按句补一个词，默认关闭。', [
                PC.SettingsRow({
                    title: '启用自动加后缀',
                    desc: '打开后才会在你打字时补词。',
                    control: onSwitch,
                }),
                PC.SettingsRow({
                    title: '加后缀模式',
                    desc: '按行加会在换行时补，按句加会在中文标点前补。',
                    control: modeSelect,
                }),
                PC.SettingsRow({
                    title: '随机挑一个',
                    desc: '词表里有多个词时，每次随机取一个。关闭后按顺序轮换。',
                    control: randomSwitch,
                }),
                PC.SettingsRow({
                    title: '右下角提示',
                    desc: '补词时在右下角浮一条提示，关掉就安静补。',
                    control: toastSwitch,
                }),
            ]),
            PC.SettingsGroup('词表', '最多添加 12 个词，每个最多 12 字。已有长词和超出数量的旧词会保留。', [
                PC.FullRow(listBox),
                PC.FullRow(PC.h('div', { class: 'pc-suffix-add' }, addInput, addBtn)),
            ]),
        ]);
        function sync(values) {
            if (K_ON in values)
                onSwitch.querySelector('input').checked = values[K_ON] === true;
            if (K_RANDOM in values)
                randomSwitch.querySelector('input').checked = values[K_RANDOM] === true;
            if (K_TOAST in values)
                toastSwitch.querySelector('input').checked = values[K_TOAST] !== false;
            if (K_MODE in values)
                modeSelect.setValue(values[K_MODE] === 'sentence' ? 'sentence' : 'line');
            if (K_LIST in values) {
                // 只限制新词。旧版允许更长的词和超过 12 项的列表，空数组表示用户已全部删除。
                const raw = values[K_LIST];
                list = Array.isArray(raw)
                    ? raw.filter(s => s && typeof s.text === 'string').map(s => ({ ...s, enabled: s.enabled !== false }))
                    : [{ text: '喵', enabled: true }];
                paintList();
            }
        }
        PC.Store.get(KEYS, res => sync({ [K_LIST]: undefined, ...res }));
        PC.Store.on(KEYS, sync);
        return wrap;
    }
    PC.TypingPage = TypingPage;
})(PC || (PC = {}));
/** 站点定制页：Logo、背景与指针、页面元素、站点配色、页眉页脚、创作入口（P2-b + P2-c）。 */
var PC;
(function (PC) {
    const K = {
        logo: 'pickcatLogo',
        logoLight: 'pickcatLogoLight',
        logoDark: 'pickcatLogoDark',
        logoSplit: 'pickcatLogoSplit',
        bgUrl: 'pickcatBgUrl',
        bgBase64: 'pickcatBgBase64',
        mask: 'pickcatMaskEnabled',
        cursor: 'pickcatCursor',
        cursorCustom: 'pickcatCustomCursor',
        hideCat: 'pickcatHideCat',
        categoryList: 'pickcatCategoryList',
        creationGrid: 'pickcatCreationGrid',
        shortcuts: 'pickcatKitten4',
        siteTheme: 'pickcatSiteTheme',
        editors: 'pickcatEditors',
        links: 'pickcatCustomLinks',
        legacy: 'pickcatShortcutOn',
    };
    const KEY_LIST = [
        K.logo, K.logoLight, K.logoDark, K.logoSplit, K.bgUrl, K.bgBase64, K.mask, K.cursor, K.cursorCustom,
        K.hideCat, K.categoryList, K.creationGrid, K.shortcuts, K.siteTheme, K.editors, K.links, K.legacy,
    ];
    const blankTheme = () => ({ colors: {}, header: {}, footer: {}, aside: {}, main: {}, card: {}, css: '' });
    function SiteThemePage(_ctx) {
        const wrap = PC.h('div');
        let theme = blankTheme();
        let saveTimer = 0;
        /** 给文本输入配一个「选本地图片 → 压缩成 data URI 填回输入框」的按钮（图标用，≤96px PNG）。 */
        function localIconButton(input, maxW) {
            const file = PC.h('input', { class: 'pc-file', attrs: { type: 'file', accept: 'image/*' } });
            const btn = PC.Button({ label: '本地图片', variant: 'ghost', onClick: () => file.click() });
            file.addEventListener('change', () => {
                const f = file.files && file.files[0];
                if (!f)
                    return;
                const r = new FileReader();
                r.onload = () => {
                    const im = new Image();
                    im.onload = () => {
                        try {
                            const sc = Math.min(1, maxW / (im.width || maxW));
                            const cv = document.createElement('canvas');
                            cv.width = Math.max(1, Math.round(im.width * sc));
                            cv.height = Math.max(1, Math.round(im.height * sc));
                            const g = cv.getContext('2d');
                            if (!g)
                                return;
                            g.drawImage(im, 0, 0, cv.width, cv.height);
                            input.value = cv.toDataURL('image/png');
                            file.value = '';
                        }
                        catch (e) { /* 忽略 */ }
                    };
                    im.src = String(r.result || '');
                };
                r.readAsDataURL(f);
            });
            return PC.h('span', { class: 'pc-local-pick' }, btn, file);
        }
        let pending = {};
        let left = false;
        const refreshFields = [];
        function overlay(base, delta) {
            const next = { ...base };
            for (const key of Object.keys(delta)) {
                next[key] = key === 'css' ? delta[key] : { ...next[key], ...delta[key] };
            }
            return next;
        }
        function change(group, field, value) {
            if (left)
                return;
            if (group === 'css')
                pending.css = value;
            else
                pending[group] = { ...pending[group], [field]: value };
            theme = overlay(theme, pending);
            clearTimeout(saveTimer);
            saveTimer = window.setTimeout(flush, 260);
        }
        function flush() {
            clearTimeout(saveTimer);
            if (!Object.keys(pending).length)
                return;
            const delta = pending;
            pending = {};
            if (PC.Host.available())
                PC.Host.call('saveSiteTheme', delta);
            else
                PC.Store.get([K.siteTheme], res => PC.Store.set({ [K.siteTheme]: overlay(normalizeTheme(res[K.siteTheme]), delta) }));
        }
        PC.onLeave(() => { left = true; flush(); });
        /* ---------- 站点 Logo ---------- */
        const logoLightPicker = PC.ImagePicker({
            placeholder: '亮色下的 logo（未分开时就是唯一的 logo）：图床直链或图片 ID',
            maxWidth: 512,
            format: 'png',
            onClear: () => PC.Host.apply({ [K.logoLight]: '', [K.logo]: '' }),
        });
        const logoDarkPicker = PC.ImagePicker({
            placeholder: '暗色下的 logo（可留空，与亮色共用）',
            maxWidth: 512,
            format: 'png',
            onClear: () => PC.Host.apply({ [K.logoDark]: '' }),
        });
        const logoSplit = PC.Switch({ checked: false, onChange: (v) => PC.Host.apply({ [K.logoSplit]: v }) });
        const logoLightBtn = PC.Button({
            label: '保存亮色',
            variant: 'primary',
            onClick: () => {
                const v = logoLightPicker.url() || logoLightPicker.data();
                /* 亮暗分开关闭时用单图键（旧面板也是这个键），两种状态都写一份最稳 */
                PC.Host.apply({ [K.logoLight]: v, [K.logo]: v });
            },
        });
        const logoDarkBtn = PC.Button({
            label: '保存暗色',
            variant: 'primary',
            onClick: () => PC.Host.apply({ [K.logoDark]: logoDarkPicker.url() || logoDarkPicker.data() }),
        });
        /* 保存按钮挂进 picker 的输入行，跟「清除」并排；两行都靠右对齐 */
        logoLightPicker.setActions([logoLightBtn]);
        logoDarkPicker.setActions([logoDarkBtn]);
        const logoClear = PC.Button({
            label: '恢复默认',
            variant: 'ghost',
            onClick: () => {
                logoLightPicker.clear();
                logoDarkPicker.clear();
                PC.Host.apply({ [K.logo]: '', [K.logoLight]: '', [K.logoDark]: '', [K.logoSplit]: false });
            },
        });
        /* ---------- 背景与指针 ---------- */
        const bgPicker = PC.ImagePicker({
            placeholder: '背景图：图床直链 / 纯 ID / ![图片ID]',
            maxWidth: 1600,
            format: 'jpeg',
            quality: 0.85,
            hint: '也可以选一张本地图，会自动压到 1600px 宽再存。',
            onClear: () => PC.Host.apply({ [K.bgUrl]: '', [K.bgBase64]: '' }),
        });
        const bgSave = PC.Button({
            label: '保存',
            variant: 'primary',
            onClick: () => PC.Host.apply({ [K.bgUrl]: bgPicker.url(), [K.bgBase64]: bgPicker.data() }),
        });
        bgPicker.setActions([bgSave]);
        const maskSwitch = PC.Switch({ checked: false, onChange: (v) => PC.Host.apply({ [K.mask]: v }) });
        const cursorSelect = PC.Select({
            value: 'default',
            options: [
                { value: 'default', label: '默认指针' },
                { value: 'style1', label: '款式 1' },
                { value: 'style2', label: '款式 2' },
                { value: 'style3', label: '款式 3' },
                { value: 'style6', label: '万圣款' },
                { value: 'custom', label: '自定义' },
            ],
            onChange: (v) => PC.Host.apply({ [K.cursor]: v }),
        });
        const cursorPicker = PC.ImagePicker({
            placeholder: '自定义指针的图片地址（32×32 的 PNG 最好）',
            maxWidth: 32,
            square: 32,
            format: 'png',
            hint: '也可以选一张本地 PNG，会压成 32×32 再存；选好点「使用这张」。',
            onClear: () => PC.Host.apply({ [K.cursorCustom]: '' }),
        });
        const cursorSave = PC.Button({
            label: '使用这张',
            variant: 'primary',
            onClick: () => PC.Host.apply({ [K.cursorCustom]: cursorPicker.url() || cursorPicker.data(), [K.cursor]: 'custom' }),
        });
        cursorPicker.setActions([cursorSave]);
        /* ---------- 页面元素 ---------- */
        const hideCat = PC.Switch({ checked: false, onChange: (v) => PC.Host.apply({ [K.hideCat]: v }) });
        const categoryList = PC.Switch({ checked: false, onChange: (v) => PC.Host.apply({ [K.categoryList]: v }) });
        const creationGrid = PC.Switch({ checked: false, onChange: (v) => PC.Host.apply({ [K.creationGrid]: v }) });
        const shortcuts = PC.Switch({ checked: false, onChange: (v) => PC.Host.apply({ [K.shortcuts]: v }) });
        /* ---------- 站点配色 ---------- */
        // 保留 CSS 原值。原生取色板只认六位 sRGB，手输短色值、rgb() 等时单独换算预览。
        const sample = document.createElement('canvas');
        sample.width = sample.height = 1;
        const pixel = sample.getContext('2d', { willReadFrequently: true });
        function pickerHex(value) {
            if (/^#[0-9a-f]{6}$/i.test(value))
                return value.toLowerCase();
            if (!pixel || !value)
                return '#000000';
            pixel.clearRect(0, 0, 1, 1);
            pixel.fillStyle = '#000000';
            pixel.fillStyle = value;
            pixel.fillRect(0, 0, 1, 1);
            const rgb = pixel.getImageData(0, 0, 1, 1).data.slice(0, 3);
            return '#' + Array.from(rgb, n => n.toString(16).padStart(2, '0')).join('');
        }
        function colorRow(key, label, desc) {
            const text = PC.Input({ value: '', placeholder: '跟随站点' });
            text.setAttribute('aria-label', label + '色值');
            const title = '打开' + label + '取色板';
            const picker = PC.h('input', { class: 'pc-color', attrs: { type: 'color', title, 'aria-label': title } });
            // 原生输入覆盖整个滴管，鼠标、触屏和键盘都直接打开浏览器取色板。
            const eye = PC.h('label', { class: 'pc-color-eye' }, PC.icon('eyedrop', 20), picker);
            function preview(value) {
                const valid = value && CSS.supports('color', value);
                eye.style.setProperty('--pc-picked', valid ? value : 'transparent');
                const hex = pickerHex(valid ? value : '');
                if (picker.value !== hex)
                    picker.value = hex;
            }
            refreshFields.push(() => {
                if (text.matches(':focus'))
                    return;
                text.value = theme.colors?.[key] || '';
                preview(text.value);
            });
            picker.addEventListener('input', () => {
                text.value = picker.value;
                preview(text.value);
                change('colors', key, text.value);
            });
            text.addEventListener('input', () => {
                const value = text.value.trim();
                preview(value);
                change('colors', key, value);
            });
            return PC.SettingsRow({ title: label, desc, control: PC.h('div', { class: 'pc-color-box' }, text, eye) });
        }
        const radiusValue = PC.h('span', { class: 'pc-slider-value', text: '跟随站点' });
        const radiusRange = PC.h('input', {
            class: 'pc-range',
            attrs: { type: 'range', min: 0, max: 32, step: 1, value: 8 },
        });
        const radiusFollow = PC.Button({
            label: '跟随站点',
            variant: 'ghost',
            onClick: () => {
                change('colors', 'radius', '');
                radiusValue.textContent = '跟随站点';
            },
        });
        radiusRange.addEventListener('input', () => {
            const v = Number(radiusRange.value);
            change('colors', 'radius', v + 'px');
            radiusValue.textContent = v + 'px';
        });
        /* ---------- 页眉 / 页脚 / 侧栏 ---------- */
        function textRow(label, desc, placeholder, get, set) {
            const input = PC.Input({ value: get(), placeholder: placeholder });
            input.addEventListener('input', () => {
                set(input.value.trim());
            });
            refreshFields.push(() => { if (!input.matches(':focus'))
                input.value = get(); });
            return PC.SettingsRow({ title: label, desc: desc, control: input });
        }
        const headerHide = PC.Switch({
            checked: false,
            onChange: (v) => {
                change('header', 'hide', v);
            },
        });
        const footerHide = PC.Switch({
            checked: false,
            onChange: (v) => {
                change('footer', 'hide', v);
            },
        });
        const asideHide = PC.Switch({
            checked: false,
            onChange: (v) => {
                change('aside', 'hide', v);
            },
        });
        const shadowSelect = PC.Select({
            value: '',
            options: [
                { value: '', label: '跟随站点' },
                { value: 'none', label: '去掉阴影' },
                { value: 'soft', label: '轻' },
                { value: 'mid', label: '中' },
                { value: 'strong', label: '重' },
            ],
            onChange: (v) => {
                change('card', 'shadow', v);
            },
        });
        const cssArea = PC.h('textarea', {
            class: 'pc-textarea',
            attrs: { rows: 6, placeholder: '例如：\narticle { border-left: 3px solid var(--ui-primary) !important; }' },
        });
        cssArea.addEventListener('input', () => {
            change('css', '', cssArea.value);
        });
        const cssClear = PC.Button({
            label: '清空自定义 CSS',
            variant: 'ghost',
            onClick: () => {
                cssArea.value = '';
                change('css', '', '');
            },
        });
        /* ---------- 创作入口列表 ---------- */
        const editorListBox = PC.h('div', { class: 'pc-editors' });
        let editors = normalizeEditors(null);
        let customLinks = [];
        let legacy = {};
        const builtins = {
            'sc:kitten4': 'Kitten4', 'sc:kitten3': 'Kitten3', 'sc:boxplay': 'BoxPlay', 'sc:voxa': 'VOXA',
        };
        function editorKeys() {
            // 只在实际拖动时写排序。未排序的条目按当前页面顺序、已发现的站点、内置和自定义入口补齐。
            const live = window.__pickcatHost?.editorKeys?.() || [];
            const custom = customLinks.map(link => 'custom:' + link.id);
            const known = new Set([...live, ...Object.keys(editors.meta), ...Object.keys(builtins), ...custom]);
            const order = new Set([...editors.order, ...known]);
            return [...order].filter(key => known.has(key) && (!key.startsWith('custom:') || custom.includes(key)));
        }
        function editorLabel(key) {
            if (!editors)
                return key;
            const prefs = (editors.prefs && editors.prefs[key]) || {};
            if (prefs.title)
                return prefs.title;
            const meta = (editors.meta && editors.meta[key]) || {};
            if (meta.title)
                return meta.title;
            if (key.indexOf('site:') === 0)
                return key.slice(5);
            if (key in builtins)
                return builtins[key];
            return customLinks.find(link => 'custom:' + link.id === key)?.title || '自定义入口';
        }
        function saveEditors() {
            PC.Host.apply({ [K.editors]: editors });
        }
        function moveKey(from, to) {
            if (!editors || from === to)
                return;
            const arr = editorKeys();
            const a = arr.indexOf(from);
            const b = arr.indexOf(to);
            if (a < 0 || b < 0)
                return;
            arr.splice(a, 1);
            arr.splice(b, 0, from);
            editors.order = arr;
            saveEditors();
            paintEditors();
        }
        function editPanel(key) {
            const prefs = (editors.prefs && editors.prefs[key]) || {};
            const titleIn = PC.Input({ value: prefs.title || '', placeholder: '显示的名字（留空用原样）' });
            const descIn = PC.Input({ value: typeof prefs.desc === 'string' ? prefs.desc : '', placeholder: '简介（留空用原样）' });
            const iconIn = PC.Input({ value: prefs.icon || '', placeholder: '图标：emoji，或图床直链 / 图片 ID' });
            const save = () => {
                editors.prefs = editors.prefs || {};
                const one = Object.assign({}, editors.prefs[key]);
                const t = titleIn.value.trim();
                if (t)
                    one.title = t;
                else
                    delete one.title;
                const d = descIn.value.trim();
                if (d)
                    one.desc = d;
                else
                    delete one.desc;
                const ic = iconIn.value.trim();
                if (ic)
                    one.icon = ic;
                else
                    delete one.icon;
                editors.prefs[key] = one;
                saveEditors();
                paintEditors();
            };
            return PC.h('div', { class: 'pc-editor-edit' }, PC.h('div', { class: 'pc-field' }, titleIn, descIn), PC.h('div', { class: 'pc-field' }, iconIn, localIconButton(iconIn, 96), PC.Button({ label: '保存', variant: 'primary', onClick: save }), PC.Button({
                label: '恢复默认',
                variant: 'ghost',
                onClick: () => {
                    if (editors.prefs)
                        delete editors.prefs[key];
                    saveEditors();
                    paintEditors();
                },
            })));
        }
        function paintEditors() {
            PC.clear(editorListBox);
            const order = editorKeys();
            if (!order.length) {
                editorListBox.appendChild(PC.h('div', {
                    class: 'pc-suffix-empty',
                    text: '还没有记录。先打开一次首页的创作栏，站点自带的入口会登记进来。',
                }));
                return;
            }
            let dragging = '';
            order.forEach((key) => {
                const prefs = (editors.prefs && editors.prefs[key]) || {};
                const hidden = typeof prefs.hidden === 'boolean' ? prefs.hidden
                    : key.startsWith('sc:') && legacy[key.slice(3)] === false;
                let openEdit = false;
                const editBox = PC.h('div', {});
                const editBtn = PC.Button({
                    label: '改名 / 图标',
                    variant: 'ghost',
                    onClick: () => {
                        openEdit = !openEdit;
                        PC.clear(editBox);
                        if (openEdit)
                            editBox.appendChild(editPanel(key));
                    },
                });
                const row = PC.h('div', {
                    class: 'pc-editor-row',
                    attrs: { draggable: 'true' },
                    on: {
                        dragstart: (e) => {
                            dragging = key;
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', key);
                            row.classList.add('pc-dragging');
                        },
                        dragend: () => {
                            dragging = '';
                            row.classList.remove('pc-dragging');
                        },
                        dragover: (e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            row.classList.add('pc-dropping');
                        },
                        dragleave: () => row.classList.remove('pc-dropping'),
                        drop: (e) => {
                            e.preventDefault();
                            row.classList.remove('pc-dropping');
                            const from = dragging || e.dataTransfer.getData('text/plain');
                            moveKey(from, key);
                        },
                    },
                }, PC.h('span', { class: 'pc-editor-drag', text: '⠿', attrs: { title: '拖动排序' } }), PC.h('span', { class: 'pc-editor-name', text: editorLabel(key) }), PC.h('span', { class: 'pc-editor-ops' }, editBtn, PC.Switch({
                    checked: !hidden,
                    onChange: (v) => {
                        editors.prefs = editors.prefs || {};
                        editors.prefs[key] = Object.assign({}, editors.prefs[key], { hidden: !v });
                        saveEditors();
                    },
                }), key.indexOf('custom:') === 0
                    ? PC.Button({
                        label: '删除',
                        variant: 'ghost',
                        onClick: () => {
                            customLinks = customLinks.filter(link => 'custom:' + link.id !== key);
                            editors.order = editors.order.filter((entry) => entry !== key);
                            delete editors.prefs[key];
                            delete editors.meta[key];
                            PC.Host.apply({ [K.links]: customLinks, [K.editors]: editors });
                            paintEditors();
                        },
                    })
                    : PC.h('span')));
                editorListBox.appendChild(row);
                editorListBox.appendChild(editBox);
            });
        }
        /* ---------- 新增自定义入口 ---------- */
        const addBox = PC.h('div', {});
        let addOpen = false;
        function paintAdd() {
            PC.clear(addBox);
            if (!addOpen) {
                addBox.appendChild(PC.Button({
                    label: '新增自定义入口',
                    variant: 'ghost',
                    onClick: () => {
                        addOpen = true;
                        paintAdd();
                    },
                }));
                return;
            }
            const nameIn = PC.Input({ placeholder: '名字，例如 Kitten 旧版' });
            const urlIn = PC.Input({ placeholder: '链接，https:// 开头' });
            const iconIn = PC.Input({ placeholder: '图标（可选）：emoji 或图床直链' });
            const descIn = PC.Input({ placeholder: '一句话介绍（可选）' });
            const err = PC.h('div', { class: 'pc-hint' });
            addBox.appendChild(PC.h('div', { class: 'pc-editor-edit', style: 'padding-left:0' }, PC.h('div', { class: 'pc-field' }, nameIn, urlIn), PC.h('div', { class: 'pc-field' }, iconIn, localIconButton(iconIn, 96), descIn), PC.h('div', { class: 'pc-field' }, err, PC.Button({
                label: '添加',
                variant: 'primary',
                onClick: () => {
                    const title = nameIn.value.trim();
                    const url = urlIn.value.trim();
                    if (!title) {
                        err.textContent = '名字不能为空。';
                        return;
                    }
                    if (!/^https?:\/\//i.test(url)) {
                        err.textContent = '链接要以 http:// 或 https:// 开头。';
                        return;
                    }
                    PC.Store.get(['pickcatCustomLinks'], (res) => {
                        const raw = res.pickcatCustomLinks;
                        const list = Array.isArray(raw) ? raw.slice() : [];
                        if (list.length >= 24) {
                            err.textContent = '最多添加 24 个自定义入口。';
                            return;
                        }
                        const id = 'c' + Date.now().toString(36);
                        list.push({
                            id: id,
                            title: title.slice(0, 24),
                            url: url.slice(0, 300),
                            icon: iconIn.value.trim(),
                            desc: descIn.value.trim().slice(0, 60),
                        });
                        customLinks = list;
                        PC.Host.apply({ [K.links]: list });
                        paintEditors();
                        addOpen = false;
                        paintAdd();
                    });
                },
            }), PC.Button({
                label: '取消',
                variant: 'ghost',
                onClick: () => {
                    addOpen = false;
                    paintAdd();
                },
            }))));
        }
        const groups = {
            look: [
                PC.SettingsGroup('站点 Logo', '换掉左上角那个 PICKCAT 标志。两个都不填就是站点原样。', [
                    PC.SettingsRow({
                        title: '亮暗分开设置',
                        desc: '打开后白天用亮色那张、夜间用暗色那张；关掉则一律用亮色那张。',
                        control: logoSplit,
                    }),
                    PC.FullRow(logoLightPicker.el),
                    PC.FullRow(logoDarkPicker.el),
                    PC.SettingsRow({ title: '恢复默认', desc: '清掉两张图，回到站点原版 logo。', control: logoClear }),
                ]),
                PC.SettingsGroup('背景与指针', '背景图会铺满整站，遮罩让文字更清楚。', [
                    PC.FullRow(bgPicker.el),
                    PC.SettingsRow({ title: '开启背景遮罩', desc: '在背景上加一层暗色玻璃，正文更好读。', control: maskSwitch }),
                    PC.SettingsRow({ title: '鼠标指针', desc: '选了立刻换，关掉面板也还在。', control: cursorSelect }),
                    PC.FullRow(cursorPicker.el),
                ]),
            ],
            color: [
                PC.SettingsGroup('站点配色', '点击滴管打开取色板，也可以输入色值。清空后跟随站点。', [
                    colorRow('primary', '主色', '主按钮、强调链接和选中态。'),
                    colorRow('bg', '页面背景', '卡片外的页面底色，位于自定义背景图下方。'),
                    colorRow('shell', '页眉 / 页脚背景', '顶栏与底栏共用，优先使用「布局」里单独设置的颜色。'),
                    colorRow('card', '卡片背景', '帖子列表、分区和侧栏卡片的底色。'),
                    colorRow('text', '正文颜色', '帖子正文和主内容区的默认文字。'),
                    colorRow('muted', '次要文字', '摘要、时间和计数等辅助文字。'),
                    colorRow('border', '边框', '分割线与描边。'),
                    PC.FullRow(PC.h('div', { class: 'pc-field' }, PC.h('span', { class: 'pc-hint', text: '全局圆角' }), radiusRange, radiusValue, radiusFollow)),
                ]),
            ],
            layout: [
                PC.SettingsGroup('页面元素', '这些一改就即时生效，关掉等于没装。', [
                    PC.SettingsRow({
                        title: '隐藏站点装饰图',
                        desc: '干掉站点自带的装饰插画（发帖页顶部那条、首页角标等）。',
                        control: hideCat,
                    }),
                    PC.SettingsRow({ title: '倒反天罡：分区改列表', desc: '把方块分区改成横条列表。', control: categoryList }),
                    PC.SettingsRow({ title: '倒反天罡：创作改网格', desc: '把长条编辑器改成两列方块。', control: creationGrid }),
                    PC.SettingsRow({
                        title: '创作快捷入口',
                        desc: '在创作栏追加编辑器入口（K3 / K4 / BoxPlay / VOXA / 自定义），官方 MOSS 卡的简介也跟着它走。',
                        control: shortcuts,
                    }),
                ]),
                PC.SettingsGroup('页眉 / 页脚 / 侧栏', '隐藏或自己改尺寸与底色。', [
                    PC.SettingsRow({ title: '隐藏页眉', desc: '藏掉顶部导航。', control: headerHide }),
                    textRow('页眉高度', '例如 64px，留空跟随站点。', '例如 64px', () => (theme.header && theme.header.height) || '', v => change('header', 'height', v)),
                    textRow('页眉背景', '留空跟随站点。', '留空跟随站点', () => (theme.header && theme.header.bg) || '', v => change('header', 'bg', v)),
                    textRow('页眉文字色', '留空跟随站点。', '留空跟随站点', () => (theme.header && theme.header.text) || '', v => change('header', 'text', v)),
                    PC.SettingsRow({ title: '隐藏页脚', desc: '藏掉底部版权与友链。', control: footerHide }),
                    textRow('页脚背景', '留空跟随站点。', '留空跟随站点', () => (theme.footer && theme.footer.bg) || '', v => change('footer', 'bg', v)),
                    textRow('页脚文字色', '留空跟随站点。', '留空跟随站点', () => (theme.footer && theme.footer.text) || '', v => change('footer', 'text', v)),
                    textRow('页脚内边距', '例如 16px 24px。', '例如 16px 24px', () => (theme.footer && theme.footer.padding) || '', v => change('footer', 'padding', v)),
                    PC.SettingsRow({ title: '隐藏侧栏', desc: '藏掉右侧分区导航。', control: asideHide }),
                    textRow('侧栏宽度', '例如 288px。', '例如 288px', () => (theme.aside && theme.aside.width) || '', v => change('aside', 'width', v)),
                    textRow('主内容最大宽度', '例如 1280px。', '例如 1280px', () => (theme.main && theme.main.width) || '', v => change('main', 'width', v)),
                    PC.SettingsRow({ title: '卡片阴影', desc: '影响卡片、下拉与窗口的层次感。', control: shadowSelect }),
                ]),
            ],
            entry: [
                PC.SettingsGroup('创作入口列表', '拖动行首的把手排序；开关控制显不显示；「改名 / 图标」能换标题、简介和图标。', [
                    PC.FullRow(editorListBox),
                    PC.FullRow(addBox),
                ]),
            ],
            adv: [
                PC.SettingsGroup('高级：自定义 CSS', '外链图片 url(http…) 与 @import 会被自动去掉。', [
                    PC.FullRow(cssArea),
                    PC.SettingsRow({ title: '清空', desc: '只清自定义 CSS，其他设置不动。', control: cssClear }),
                ]),
            ],
        };
        const subTabs = [
            { id: 'look', label: '外观' },
            { id: 'color', label: '配色' },
            { id: 'layout', label: '布局' },
            { id: 'entry', label: '创作入口' },
            { id: 'adv', label: '高级' },
        ];
        const subNav = PC.h('nav', { class: 'pc-subnav', attrs: { role: 'tablist', 'aria-label': '站点定制分区' } });
        const subContent = PC.h('div', { class: 'pc-subcontent' });
        const subBtns = {};
        const subPanels = {};
        const SUB_KEY = 'pickcat_ui_site_sub';
        function showSub(id) {
            const use = groups[id] ? id : 'look';
            for (const t of subTabs) {
                const b = subBtns[t.id];
                if (b) {
                    b.classList.toggle('pc-on', t.id === use);
                    b.setAttribute('aria-selected', t.id === use ? 'true' : 'false');
                }
                const p = subPanels[t.id];
                if (p)
                    p.classList.toggle('pc-on', t.id === use);
            }
        }
        for (const t of subTabs) {
            const btn = PC.h('button', {
                class: 'pc-subnav-item',
                attrs: { type: 'button', role: 'tab', 'data-subtab': t.id },
                on: {
                    click: () => {
                        showSub(t.id);
                        const bodyEl = wrap.closest ? wrap.closest('.pc-body') : null;
                        if (bodyEl)
                            bodyEl.scrollTop = 0;
                    },
                },
            }, t.label);
            subBtns[t.id] = btn;
            subNav.appendChild(btn);
            const panel = PC.h('div', { class: 'pc-subpage', attrs: { role: 'tabpanel' } }, ...(groups[t.id] || []));
            subPanels[t.id] = panel;
            subContent.appendChild(panel);
        }
        showSub('look');
        PC.append(wrap, [PC.h('div', { class: 'pc-sub' }, subNav, subContent)]);
        /* ---------- 初始值 ---------- */
        PC.Store.get(KEY_LIST, (res) => {
            logoLightPicker.set(res[K.logoLight] || res[K.logo] || '');
            logoDarkPicker.set(res[K.logoDark] || '');
            logoSplit.querySelector('input').checked = res[K.logoSplit] === true;
            bgPicker.set(res[K.bgUrl] || '', res[K.bgBase64] || '');
            maskSwitch.querySelector('input').checked = res[K.mask] === true;
            hideCat.querySelector('input').checked = res[K.hideCat] === true;
            categoryList.querySelector('input').checked = res[K.categoryList] === true;
            creationGrid.querySelector('input').checked = res[K.creationGrid] === true;
            shortcuts.querySelector('input').checked = res[K.shortcuts] === true;
            paintCursor(res[K.cursor] || 'default');
            cursorPicker.set(res[K.cursorCustom] || '');
            paintTheme(res[K.siteTheme]);
            customLinks = Array.isArray(res[K.links]) ? res[K.links] : [];
            legacy = res[K.legacy] || {};
            editors = normalizeEditors(res[K.editors]);
            paintEditors();
            if (!PC.Host.available()) {
                wrap.insertBefore(PC.h('div', { class: 'pc-notice', text: '主程序没就绪：这里的改动会存下来，但要刷新页面才生效。' }), wrap.firstChild);
            }
        });
        function normalizeTheme(raw) {
            const t = blankTheme();
            if (!raw || typeof raw !== 'object')
                return t;
            t.colors = Object.assign({}, raw.colors || {});
            t.header = Object.assign({}, raw.header || {});
            t.footer = Object.assign({}, raw.footer || {});
            t.aside = Object.assign({}, raw.aside || {});
            t.main = Object.assign({}, raw.main || {});
            t.card = Object.assign({}, raw.card || {});
            t.css = typeof raw.css === 'string' ? raw.css : '';
            return t;
        }
        function normalizeEditors(raw) {
            const e = { order: [], prefs: {}, meta: {} };
            if (!raw || typeof raw !== 'object')
                return e;
            if (Array.isArray(raw.order))
                e.order = raw.order.filter((k) => typeof k === 'string');
            if (raw.prefs && typeof raw.prefs === 'object')
                e.prefs = raw.prefs;
            if (raw.meta && typeof raw.meta === 'object')
                e.meta = raw.meta;
            return e;
        }
        function paintCursor(value) {
            cursorSelect.setValue(value || 'default');
        }
        function paintTheme(raw) {
            theme = overlay(normalizeTheme(raw), pending);
            refreshFields.forEach(sync => sync());
            headerHide.querySelector('input').checked = !!theme.header?.hide;
            footerHide.querySelector('input').checked = !!theme.footer?.hide;
            asideHide.querySelector('input').checked = !!theme.aside?.hide;
            if (!cssArea.matches(':focus') && cssArea.value !== theme.css)
                cssArea.value = theme.css || '';
            const rad = theme.colors?.radius || '';
            radiusRange.value = String(parseInt(rad, 10) || (rad ? 0 : 8));
            radiusValue.textContent = rad || '跟随站点';
            shadowSelect.setValue(theme.card?.shadow || '');
        }
        /* ---------- 外部改动同步（旧面板也在写同一批键） ---------- */
        PC.Store.on(KEY_LIST, (ch) => {
            if (K.siteTheme in ch) {
                if (!ch[K.siteTheme]) {
                    clearTimeout(saveTimer);
                    pending = {};
                }
                paintTheme(ch[K.siteTheme]);
            }
            const editing = (picker) => !!picker.el.querySelector('input:focus');
            if (K.logoSplit in ch)
                logoSplit.querySelector('input').checked = !!ch[K.logoSplit];
            if (K.mask in ch)
                maskSwitch.querySelector('input').checked = !!ch[K.mask];
            if (K.hideCat in ch)
                hideCat.querySelector('input').checked = !!ch[K.hideCat];
            if (K.categoryList in ch)
                categoryList.querySelector('input').checked = !!ch[K.categoryList];
            if (K.creationGrid in ch)
                creationGrid.querySelector('input').checked = !!ch[K.creationGrid];
            if (K.shortcuts in ch)
                shortcuts.querySelector('input').checked = !!ch[K.shortcuts];
            if (K.cursor in ch)
                paintCursor(ch[K.cursor]);
            if (K.cursorCustom in ch && !editing(cursorPicker))
                cursorPicker.set(ch[K.cursorCustom] || '');
            if (K.editors in ch || K.links in ch || K.legacy in ch) {
                if (K.links in ch)
                    customLinks = Array.isArray(ch[K.links]) ? ch[K.links] : [];
                if (K.legacy in ch)
                    legacy = ch[K.legacy] || {};
                if (K.editors in ch)
                    editors = normalizeEditors(ch[K.editors]);
                if (!editorListBox.querySelector('.pc-editor-edit :focus'))
                    paintEditors();
            }
            if (!editing(logoLightPicker) && (K.logoLight in ch || K.logo in ch)) {
                logoLightPicker.set(ch[K.logoLight] || ch[K.logo] || '');
            }
            if (K.logoDark in ch && !editing(logoDarkPicker))
                logoDarkPicker.set(ch[K.logoDark] || '');
            if (K.bgUrl in ch || K.bgBase64 in ch) {
                PC.Store.get([K.bgUrl, K.bgBase64], r => {
                    if (!left && !editing(bgPicker))
                        bgPicker.set(r[K.bgUrl] || '', r[K.bgBase64] || '');
                });
            }
        });
        paintAdd();
        return wrap;
    }
    PC.SiteThemePage = SiteThemePage;
})(PC || (PC = {}));
/** 关于页：BewlyBewly 风格的大 logo + 单卡片（链接 / 数据与调试 / 贡献者）。 */
var PC;
(function (PC) {
    function assetUrl(p) {
        if (/^(https?:|data:)/i.test(p))
            return p;
        try {
            const c = window.chrome;
            if (c && c.runtime && typeof c.runtime.getURL === 'function')
                return c.runtime.getURL(p);
        }
        catch (e) {
            /* 预览页没有 chrome */
        }
        return p;
    }
    const ABOUT_LINKS = [
        { label: 'GitHub', cls: 'is-github', iconName: 'github', href: 'https://github.com/lszh2012/Pickcat-Plus' },
        { label: 'pickcat', cls: 'is-pickcat', img: 'icons/icon.svg' },
        { label: 'gitee', cls: 'is-gitee', iconName: 'gitee' },
        { label: 'moss', cls: 'is-moss', img: 'icons/moss.png' },
        { label: 'Pickcat adds Union', cls: 'is-union', iconName: 'group' },
    ];
    const ABOUT_CONTRIBUTORS = [
        {
            name: 'Grant',
            handle: '@GrantPome',
            desc: 'PickScribe 作者；本扩展的富文本编辑器与联动接口来自他的项目',
            avatar: 'https://pic1.imgdb.cn/i/035LW7qFM75p09lVGbcmqT.png',
        },
        {
            name: 'Helen.S',
            handle: '@Helencpu',
            desc: 'Pickcat Pro 的作者，为此插件贡献了「自定义站点 LOGO」的功能',
            avatar: 'https://pic1.imgdb.cn/i/035LWFgooQg8WAMGp33v4G.png',
        },
        {
            name: 'BewlyBewly',
            desc: '设置面板的视觉参考（亚克力、胶囊导航与关于页布局）',
            avatar: 'https://pic1.imgdb.cn/i/035LW7qDazF1bdfi31on4L.png',
        },
        {
            name: 'MingCute Icon',
            handle: '@Richard9394',
            desc: '设置面板图标（按需内联，MIT / Apache-2.0）',
            avatar: 'https://pic1.imgdb.cn/i/035LW7qPUYAC468Iqk3Jdq.png',
        },
        {
            name: '原664766020',
            desc: 'Pickcat Pro+ 的作者，为此插件贡献了「整站自定义」的功能',
            avatar: 'https://pic1.imgdb.cn/i/035LWLZyfT49QbjwcPbTFS.png',
        },
        {
            name: 'PlanarMods',
            desc: '为 PICKCAT Plus 2.99.1 beta 提供了一份详细的 issue 功能审查，对开发起到了一定的帮助作用',
            avatar: 'https://pic1.imgdb.cn/i/035LWa9ZqcF9fwxSnirwFP.png',
        },
    ];
    function AboutPage(ctx) {
        const wrap = PC.h('div', { class: 'pc-about' });
        const ver = ctx.channel.includes(ctx.version) ? ctx.channel : [ctx.version, ctx.channel].filter(Boolean).join(' ');
        /* ---------- 顶部品牌区 ---------- */
        const hero = PC.h('div', { class: 'pc-about-hero' }, PC.h('div', { class: 'pc-about-logo' }, PC.h('img', { class: 'lg-light', attrs: { src: assetUrl('icons/black_logo_about.png'), alt: 'PICKCAT Plus' } }), PC.h('img', { class: 'lg-dark', attrs: { src: assetUrl('icons/white_logo_about.png'), alt: 'PICKCAT Plus' } })), PC.h('div', { class: 'pc-about-name', text: 'PICKCAT Plus' }), PC.h('div', { class: 'pc-about-ver', text: 'v' + ver }), PC.h('div', {
            class: 'pc-about-sub',
            text: '社区开发者维护的非官方增强，不是点猫官方出品。',
        }));
        /* ---------- 链接：只有 GitHub 可点，其余四个先占位 ---------- */
        const linkGrid = PC.h('div', { class: 'pc-link-grid' });
        for (const link of ABOUT_LINKS) {
            let ico;
            if (link.img) {
                ico = PC.h('img', { class: 'pc-link-ico', attrs: { src: assetUrl(link.img), alt: '', 'aria-hidden': 'true' } });
            }
            else {
                ico = PC.icon(link.iconName || 'about', 18);
                ico.classList.add('pc-link-ico');
            }
            const kids = [ico, PC.h('span', { text: link.label })];
            if (link.href) {
                linkGrid.appendChild(PC.h('a', { class: 'pc-link-card ' + link.cls, attrs: { href: link.href, target: '_blank', rel: 'noopener' } }, ...kids));
            }
            else {
                linkGrid.appendChild(PC.h('div', { class: 'pc-link-card is-off ' + link.cls, attrs: { title: '链接暂未定，先占个位', 'aria-disabled': 'true' } }, ...kids));
            }
        }
        const linkSec = PC.h('section', { class: 'pc-about-sec' }, PC.h('h3', { class: 'pc-about-h', text: '链接' }), linkGrid);
        /* ---------- 数据与调试：沿用原来的功能 ---------- */
        const updNote = PC.h('div', { class: 'pc-hint pc-about-note' });
        const resetNote = PC.h('div', { class: 'pc-hint pc-about-note' });
        let resetArmed = false;
        const makeBtn = (iconName, label, onClick) => {
            const labelEl = PC.h('span', { text: label });
            const btn = PC.h('button', { class: 'pc-btn pc-about-btn', attrs: { type: 'button' }, on: { click: onClick } }, PC.icon(iconName, 16), labelEl);
            return { btn, labelEl };
        };
        const upd = makeBtn('check', '检查更新', () => {
            updNote.textContent = '正在检查…';
            PC.Host.checkUpdate((r) => {
                if (!r) {
                    updNote.textContent = '主程序还没就绪，稍后再试。';
                    return;
                }
                const latest = String(r.latest || '');
                const cur = String(r.current || '');
                updNote.textContent =
                    !latest ? '检查失败，请稍后重试。' : r.newer ? '有新版本 v' + latest + '（当前 v' + cur + '）' : '已是最新 v' + (cur || ver);
            });
        });
        const reset = makeBtn('reset', '重置所有设置', () => {
            if (!resetArmed) {
                resetArmed = true;
                reset.labelEl.textContent = '确定清空？';
                resetNote.textContent = '再点一次就清空全部配置（不含站点账号数据）。';
                setTimeout(() => {
                    if (!resetArmed)
                        return;
                    resetArmed = false;
                    reset.labelEl.textContent = '重置所有设置';
                    resetNote.textContent = '';
                }, 4000);
                return;
            }
            resetArmed = false;
            reset.labelEl.textContent = '重置所有设置';
            resetNote.textContent = '正在重置…';
            PC.Host.resetAll(() => {
                resetNote.textContent = '已重置，刷新页面后生效。';
            });
        });
        const tour = makeBtn('about', '再看一次新手引导', () => PC.Host.call('replayTour'));
        const devSwitch = PC.Switch({
            checked: false,
            onChange: (on) => PC.Store.set({ pickcat_dev_mode: on }),
        });
        PC.Store.get(['pickcat_dev_mode'], (res) => {
            const raw = res.pickcat_dev_mode;
            const input = devSwitch.querySelector('input');
            if (input)
                input.checked = !!raw;
        });
        const devRow = PC.h('div', { class: 'pc-about-row' }, PC.h('div', { class: 'pc-about-row-l' }, PC.h('div', { class: 'pc-about-row-title', text: '开发者模式' }), PC.h('div', { class: 'pc-about-row-desc', text: '在控制台输出详细信息，排查问题时再开。' })), devSwitch);
        const dataSec = PC.h('section', { class: 'pc-about-sec' }, PC.h('h3', { class: 'pc-about-h', text: '数据与调试' }), PC.h('div', { class: 'pc-about-btns' }, upd.btn, reset.btn, tour.btn), updNote, resetNote, devRow);
        /* ---------- 贡献者：一列一个，左头像右贡献 ---------- */
        const contribList = PC.h('div', { class: 'pc-contrib-list' });
        for (const c of ABOUT_CONTRIBUTORS) {
            const nameLine = PC.h('div', { class: 'pc-contrib-name' }, c.name);
            if (c.handle)
                nameLine.appendChild(PC.h('span', { class: 'pc-contrib-handle', text: c.handle }));
            contribList.appendChild(PC.h('div', { class: 'pc-contrib' }, PC.h('img', { class: 'pc-contrib-avatar', attrs: { src: assetUrl(c.avatar), alt: c.name, loading: 'eager' } }), PC.h('div', { class: 'pc-contrib-main' }, nameLine, PC.h('div', { class: 'pc-contrib-desc', text: c.desc }))));
        }
        const contribSec = PC.h('section', { class: 'pc-about-sec' }, PC.h('h3', { class: 'pc-about-h', text: '贡献者' }), contribList);
        const card = PC.h('div', { class: 'pc-about-card' }, linkSec, dataSec, contribSec);
        PC.append(wrap, [hero, card]);
        return wrap;
    }
    PC.AboutPage = AboutPage;
})(PC || (PC = {}));
var PC;
(function (PC) {
    /* ---------------- AI 助手 ---------------- */
    const AI_MODELS = [
        { value: 'deepseek-chat', label: 'deepseek-chat（便宜，日常够用）' },
        { value: 'deepseek-reasoner', label: 'deepseek-reasoner（会先想，慢）' },
        { value: 'moonshot-v1-8k', label: 'moonshot-v1-8k' },
        { value: 'gpt-4o-mini', label: 'gpt-4o-mini' },
    ];
    const PET_CHOICES = ['icons/bcm1.png', 'icons/bcm2.png', 'icons/bcm_small1.png', 'icons/bcm_small2.png'];
    /** 扩展内资源要转成 chrome-extension:// 绝对地址，否则会被解析到站点 origin 上 404 */
    function assetUrl(p) {
        try {
            const c = window.chrome;
            if (c && c.runtime && typeof c.runtime.getURL === 'function')
                return c.runtime.getURL(p);
        }
        catch (e) {
            /* 预览页没有 chrome */
        }
        return p;
    }
    function AiPage(ctx) {
        const box = PC.h('div', {});
        let cfg = {};
        let keyEditing = false;
        let edits = {};
        let saving = 0;
        function flush() {
            clearTimeout(saving);
            saving = 0;
            const next = edits;
            edits = {};
            if (Object.keys(next).length)
                patch(next);
        }
        function edit(value) {
            edits = { ...edits, ...value };
            clearTimeout(saving);
            saving = window.setTimeout(flush, 260);
        }
        PC.onLeave(flush);
        const sourceNote = PC.h('div', { class: 'pc-hint' });
        function syncSource() {
            const peer = PC.Host.linkStatus();
            const preferPeer = cfg.preferPeer !== false;
            for (const btn of box.querySelectorAll('#aiSrcSeg .seg-btn')) {
                const on = btn.getAttribute('data-src') === (preferPeer ? 'peer' : 'self');
                btn.classList.toggle('on', on);
                btn.setAttribute('aria-pressed', String(on));
            }
            sourceNote.textContent = !preferPeer ? '只读取当前页面的正文。'
                : peer?.ready && peer.actions?.includes('post.context') && peer.permissions?.readPost !== false
                    ? '已连接 PickScribe。优先读取 Markdown，读取失败时使用当前页面。'
                    : 'PickScribe 暂时无法提供正文，将直接读取当前页面。';
        }
        redrawLink = syncSource;
        PC.onLeave(() => { redrawLink = undefined; });
        const keyNote = PC.h('div', { class: 'pc-hint' });
        const tail = PC.h('div', {});
        function patch(p) {
            if (saving)
                flush();
            cfg = Object.assign({}, cfg, p);
            if (PC.Host.available())
                PC.Host.setAiCfg(p);
            else
                PC.Store.set({ pickcat_ai_cfg: cfg });
        }
        function paintKey() {
            PC.clear(tail);
            const hasKey = !!(cfg.key && String(cfg.key).trim());
            if (hasKey && !keyEditing) {
                keyNote.textContent = 'Key 已保存在本机，仅用于你配置的接口。';
                let armedUntil = 0;
                const clearKey = PC.Button({
                    label: '清除 Key',
                    variant: 'ghost',
                    onClick: () => {
                        if (Date.now() >= armedUntil) {
                            armedUntil = Date.now() + 5000;
                            clearKey.textContent = '确认清除';
                            window.setTimeout(() => { clearKey.textContent = '清除 Key'; }, 5000);
                            return;
                        }
                        patch({ key: '' });
                        paintKey();
                    },
                });
                tail.append(PC.Button({
                    label: '换一个 Key',
                    variant: 'ghost',
                    onClick: () => {
                        keyEditing = true;
                        paintKey();
                    },
                }), clearKey);
                return;
            }
            keyNote.textContent = hasKey ? '粘贴新的 Key 覆盖旧的。' : '没填 Key：角色能点开，但发消息会提示先配置。';
            const input = PC.Input({ value: '', placeholder: 'sk-...' });
            input.setAttribute('type', 'password');
            tail.appendChild(PC.h('div', { class: 'pc-field' }, input, PC.Button({
                label: '保存',
                variant: 'primary',
                onClick: () => {
                    const v = input.value.trim();
                    if (!v) {
                        keyNote.textContent = '空的，没保存。';
                        return;
                    }
                    keyEditing = false;
                    patch({ key: v });
                    paintKey();
                    keyNote.textContent = 'Key 已保存。';
                },
            }), PC.Button({
                label: '取消',
                variant: 'ghost',
                onClick: () => {
                    keyEditing = false;
                    paintKey();
                },
            })));
        }
        function paintPets() {
            const grid = PC.h('div', { class: 'pc-pets' });
            const cur = cfg.petImg || cfg.petPick || PET_CHOICES[0];
            for (const src of PET_CHOICES) {
                const on = cur === src && !cfg.petImg;
                grid.appendChild(PC.h('button', {
                    class: 'pc-pet' + (on ? ' pc-on' : ''),
                    attrs: { type: 'button' },
                    on: {
                        click: () => {
                            patch({ petPick: src, petImg: '' });
                            paint();
                        },
                    },
                }, PC.h('img', { attrs: { src: assetUrl(src), alt: '' } })));
            }
            if (cfg.petImg) {
                grid.appendChild(PC.h('button', { class: 'pc-pet pc-on', attrs: { type: 'button' } }, PC.h('img', { attrs: { src: cfg.petImg, alt: '' } })));
            }
            const file = PC.h('input', { class: 'pc-file', attrs: { type: 'file', accept: 'image/*' } });
            file.addEventListener('change', () => {
                const f = file.files && file.files[0];
                if (!f)
                    return;
                const reader = new FileReader();
                reader.onload = () => {
                    const img = new Image();
                    img.onload = () => {
                        const max = 512;
                        const scale = Math.min(1, max / Math.max(img.width, img.height));
                        const cv = document.createElement('canvas');
                        cv.width = Math.round(img.width * scale);
                        cv.height = Math.round(img.height * scale);
                        const g = cv.getContext('2d');
                        if (g) {
                            g.drawImage(img, 0, 0, cv.width, cv.height);
                            patch({ petImg: cv.toDataURL('image/png') });
                            paint();
                        }
                    };
                    img.src = String(reader.result || '');
                };
                reader.readAsDataURL(f);
            });
            return PC.h('div', {}, grid, PC.h('div', { class: 'pc-field' }, PC.Button({ label: '上传自定义图片', variant: 'ghost', onClick: () => file.click() }), PC.Button({
                label: '用回内置形象',
                variant: 'ghost',
                disabled: !cfg.petImg,
                onClick: () => {
                    patch({ petImg: '' });
                    paint();
                },
            }), file));
        }
        function paint() {
            PC.clear(box);
            const enabled = PC.Switch({ checked: !!cfg.enabled, onChange: (v) => patch({ enabled: v }) });
            const petOn = PC.Switch({ checked: cfg.petOn !== false, onChange: (v) => patch({ petOn: v }) });
            const editor = PC.Switch({ checked: !!cfg.editor, onChange: (v) => patch({ editor: v }) });
            const autosum = PC.Switch({ checked: !!cfg.autosum, onChange: (v) => patch({ autosum: v }) });
            const sumcache = PC.Switch({ checked: cfg.sumcache !== false, onChange: (v) => patch({ sumcache: v }) });
            const seg = PC.h('div', { class: 'seg', attrs: { id: 'aiSrcSeg' } });
            const cur = cfg.preferPeer === false ? 'self' : 'peer';
            const srcOpts = [
                { v: 'peer', t: '优先 PickScribe' },
                { v: 'self', t: '只用本扩展' },
            ];
            for (const o of srcOpts) {
                seg.appendChild(PC.h('button', {
                    class: 'seg-btn' + (o.v === cur ? ' on' : ''),
                    attrs: { type: 'button', 'data-src': o.v },
                    text: o.t,
                    on: {
                        click: () => {
                            patch({ preferPeer: o.v === 'peer' });
                            syncSource();
                        },
                    },
                }));
            }
            PC.clear(tail);
            paintKey();
            const sideSel = PC.Select({
                options: [
                    { value: 'auto', label: '跟随拖动的位置' },
                    { value: 'left', label: '永远左边' },
                    { value: 'right', label: '永远右边' },
                ],
                value: cfg.petSide || 'auto',
                onChange: (v) => patch({ petSide: v }),
            });
            const mirrorSel = PC.Select({
                options: [
                    { value: 'auto', label: '自动（贴左边就翻）' },
                    { value: 'on', label: '总是翻转' },
                    { value: 'off', label: '从不翻转' },
                ],
                value: cfg.petMirror || 'auto',
                onChange: (v) => patch({ petMirror: v }),
            });
            PC.append(box, [
                PC.SettingsGroup('AI 助手', '聊天与写作共用一个抽屉。用量按本机日期汇总，可按功能或模型查看。', [
                    PC.FullRow(PC.h('div', { class: 'pc-btn-row' }, PC.Button({ label: '打开助手', variant: 'ghost', onClick: () => PC.Host.openAssistant('chat') }), PC.Button({ label: '查看用量', variant: 'ghost', onClick: () => PC.Host.openAssistant('usage') }))),
                    PC.SettingsRow({ title: '启用 AI 助手', desc: '关掉后角色消失，聊天与总结都停用。', control: enabled }),
                    PC.SettingsRow({ title: '显示角色', desc: '点击角色打开聊天。隐藏后仍可从这里打开助手。', control: petOn }),
                    PC.SettingsRow({
                        title: '编辑器选区辅助',
                        desc: '在帖子编辑器里选中文字，弹出润色/纠错的浮条。',
                        control: editor,
                    }),
                ]),
                PC.SettingsGroup('角色外观', '选一个形象，或者自己传一张带透明背景的 PNG。', [
                    PC.SettingsRow({ title: '形象', desc: '四个内置形象，点一下即换。', control: [] }),
                    PC.FullRow(paintPets()),
                    PC.SettingsRow({
                        title: '大小',
                        desc: '高度，60–260 像素。',
                        control: PC.Slider({
                            min: 60,
                            max: 260,
                            value: Number(cfg.petSize) || 138,
                            suffix: 'px',
                            onInput: (v) => patch({ petSize: v }),
                        }),
                    }),
                    PC.SettingsRow({
                        title: '不透明度',
                        desc: '拖太低会看不清，建议 60% 以上。',
                        control: PC.Slider({
                            min: 20,
                            max: 100,
                            value: Math.round((Number(cfg.petOpacity) || 1) * 100),
                            suffix: '%',
                            onInput: (v) => patch({ petOpacity: v / 100 }),
                        }),
                    }),
                    PC.SettingsRow({ title: '方向', desc: '贴哪一边。', control: sideSel }),
                    PC.SettingsRow({ title: '镜像', desc: '贴左边时是否水平翻转。', control: mirrorSel }),
                ]),
                PC.SettingsGroup('连接', 'API Key 保存在本机，随请求发送给你配置的接口。', [
                    PC.SettingsRow({ title: 'API Key', desc: '请先确认下方的接口地址。', bottom: keyNote, control: [] }),
                    PC.FullRow(tail),
                    PC.SettingsRow({
                        title: '模型',
                        desc: '从列表里选，或者直接在下面手填模型名。',
                        control: PC.Select({
                            options: AI_MODELS,
                            value: AI_MODELS.filter((m) => m.value === (cfg.model || 'deepseek-chat'))[0]
                                ? cfg.model || 'deepseek-chat'
                                : 'deepseek-chat',
                            onChange: (v) => patch({ model: v }),
                        }),
                    }),
                    PC.SettingsRow({
                        title: '自定义模型名',
                        desc: '填写后优先使用该模型，例如 qwen-plus。',
                        control: PC.Input({
                            value: cfg.modelCustom || '',
                            placeholder: '留空就用上面的',
                            onInput: (v) => edit({ modelCustom: v }),
                        }),
                    }),
                    PC.SettingsRow({
                        title: '接口地址',
                        desc: 'OpenAI 兼容的 /chat/completions 完整地址。',
                        control: PC.Input({
                            value: cfg.base || '',
                            placeholder: 'https://api.deepseek.com/chat/completions',
                            onInput: (v) => edit({ base: v }),
                        }),
                    }),
                ]),
                PC.SettingsGroup('总结', '进帖子时自动读正文并总结。', [
                    PC.SettingsRow({ title: '进帖自动总结', desc: '进入帖子后自动总结，可能消耗 token。', control: autosum }),
                    PC.SettingsRow({
                        title: '保存总结',
                        desc: '自动总结时优先使用本机已保存的结果。',
                        control: sumcache,
                    }),
                    PC.SettingsRow({
                        title: '正文从哪来',
                        bottom: sourceNote,
                        control: seg,
                    }),
                ]),
                PC.SettingsGroup('提示词', '留空使用内置提示词，输入后自动保存。', [
                    PC.SettingsRow({ title: '系统提示词', desc: '决定聊天的语气和边界。', control: [] }),
                    PC.FullRow(PC.h('textarea', {
                        class: 'pc-textarea',
                        attrs: { rows: '4', placeholder: '留空 = 内置' },
                        on: { input: (e) => edit({ systemPrompt: e.target.value }) },
                    })),
                    PC.SettingsRow({ title: '总结提示词', desc: '可以用 {content} 占位正文。', control: [] }),
                    PC.FullRow(PC.h('textarea', {
                        class: 'pc-textarea',
                        attrs: { rows: '3', placeholder: '留空 = 内置' },
                        on: { input: (e) => edit({ sumPrompt: e.target.value }) },
                    })),
                    PC.FullRow(PC.h('div', { class: 'pc-btn-row' }, PC.Button({
                        label: '恢复默认提示词',
                        variant: 'ghost',
                        onClick: () => {
                            patch({ systemPrompt: '', sumPrompt: '' });
                            paint();
                        },
                    }), PC.Button({
                        label: '清空总结缓存',
                        variant: 'ghost',
                        onClick: () => PC.Host.call('clearSummaryCache'),
                    }))),
                ]),
            ]);
            const areas = box.querySelectorAll('.pc-textarea');
            if (areas[0])
                areas[0].value = cfg.systemPrompt || '';
            if (areas[1])
                areas[1].value = cfg.sumPrompt || '';
            syncSource();
        }
        function load() {
            PC.Store.get(['pickcat_ai_cfg'], (res) => {
                const raw = res.pickcat_ai_cfg;
                cfg = (raw && typeof raw === 'object' ? raw : {});
                paint();
            });
        }
        load();
        PC.Store.on(['pickcat_ai_cfg'], (ch) => {
            cfg = ch.pickcat_ai_cfg || {};
            syncSource();
            const root = box.getRootNode();
            if (!box.isConnected || keyEditing || saving || box.contains(root.activeElement))
                return;
            paint();
        });
        return box;
    }
    PC.AiPage = AiPage;
    /* ---------------- 联动 ---------------- */
    let redrawLink;
    function refreshLink() { redrawLink?.(); }
    PC.refreshLink = refreshLink;
    function LinkPage(ctx) {
        const box = PC.h('div', {});
        const kv = PC.h('div', { class: 'pc-kv' });
        const note = PC.h('div', { class: 'pc-hint' });
        let st = null;
        function row(k, v) {
            return PC.h('div', { class: 'pc-kv-row' }, PC.h('span', { class: 'pc-kv-k' }, k), PC.h('span', { class: 'pc-kv-v' }, v));
        }
        function render() {
            PC.clear(kv);
            const ready = !!(st && st.ready);
            btnWrite.textContent = st?.confirming ? '确认写入' : '写进编辑器';
            btnSum.disabled = !ready || st?.page !== 'post';
            kv.appendChild(row('PickScribe', ready ? '已连上 v' + ((st && st.version) || '?') : '没检测到'));
            if (ready && st) {
                const perms = st.permissions || {};
                kv.appendChild(row('读正文', perms.readPost ? '允许' : '未授权'));
                kv.appendChild(row('读编辑器', perms.readEditor ? '允许' : '未授权'));
                kv.appendChild(row('写编辑器', perms.writeEditor ? '允许' : '默认关闭'));
                kv.appendChild(row('用它的 AI 额度', perms.aiQuota ? '允许' : '默认关闭'));
                kv.appendChild(row('当前页面', st.page || '未知'));
                note.textContent = st.message || '可在 AI 助手中选择正文来源。';
            }
            else {
                note.textContent = '装 PickScribe 后刷新页面，它会广播 hello，这边就自动连上。';
            }
        }
        const btnPost = PC.Button({
            label: '读当前帖子',
            variant: 'ghost',
            onClick: () => PC.Host.linkAction('post.context'),
        });
        const btnRead = PC.Button({
            label: '读编辑器',
            variant: 'ghost',
            onClick: () => PC.Host.linkAction('editor.read'),
        });
        const btnWrite = PC.Button({
            label: '写进编辑器',
            variant: 'ghost',
            onClick: () => PC.Host.linkAction('editor.write'),
        });
        const btnSum = PC.Button({
            label: '让它总结',
            variant: 'ghost',
            onClick: () => PC.Host.linkAction('post.summarize'),
        });
        function load() {
            st = PC.Host.available() ? (PC.Host.linkStatus() || null) : null;
            render();
        }
        box.appendChild(PC.SettingsGroup('PickScribe 开放接口', '通过页面消息请求 PickScribe 读写正文。写入前会显示内容预览，需要再次确认。', [
            PC.FullRow(kv),
            PC.FullRow(note),
            PC.FullRow(PC.h('div', { class: 'pc-btn-row' }, btnPost, btnRead, btnWrite, btnSum, PC.Button({ label: '重新检测', variant: 'primary', onClick: () => load() }))),
        ]));
        redrawLink = load;
        PC.onLeave(() => { redrawLink = undefined; });
        load();
        return box;
    }
    PC.LinkPage = LinkPage;
})(PC || (PC = {}));
/** 面板入口：挂载 Shadow DOM、注入样式、装配 Shell 与各页。 */
var PC;
(function (PC) {
    const HOST_ID = 'pickcat-panel-host';
    const CFG_KEY = 'pickcat_ui_cfg';
    const hasChrome = () => typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local;
    PC.readCfg = (done) => {
        if (!hasChrome())
            return done(PC.UI_DEFAULT);
        try {
            chrome.storage.local.get([CFG_KEY], (res) => done(PC.normalizeUiCfg(res && res[CFG_KEY])));
        }
        catch (e) {
            done(PC.UI_DEFAULT);
        }
    };
    const saveCfg = (cfg) => {
        if (!hasChrome())
            return;
        try {
            chrome.storage.local.set({ [CFG_KEY]: cfg });
        }
        catch (e) {
            /* 存不下就算了，至少本次会话生效 */
        }
    };
    const siteIsDark = () => {
        const host = window.__pickcatHost;
        if (host?.isDarkMode)
            return host.isDarkMode();
        const root = document.documentElement;
        const body = document.body;
        /* 站点是显式给了 light/dark 类，就必须以它为准；
           只判 dark 不看 light 的话，系统深色 + 站点亮色会误判成深色。 */
        if (root && root.classList.contains('dark'))
            return true;
        if (root && root.classList.contains('light'))
            return false;
        if (body && body.classList.contains('dark'))
            return true;
        if (body && body.classList.contains('light'))
            return false;
        const attr = (root && root.getAttribute('data-theme')) || '';
        if (attr === 'dark')
            return true;
        if (attr === 'light')
            return false;
        return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    };
    const versionInfo = () => {
        try {
            const m = chrome.runtime.getManifest();
            return { version: m.version, channel: m.version_name || '' };
        }
        catch (e) {
            return { version: '0.0.0', channel: '' };
        }
    };
    function mount(opts) {
        const o = opts || {};
        let cfg = PC.normalizeUiCfg(o.cfg);
        const old = document.getElementById(HOST_ID);
        if (old && old.parentNode)
            old.parentNode.removeChild(old);
        const host = PC.h('div', { attrs: { id: HOST_ID } });
        const root = host.attachShadow
            ? host.attachShadow({ mode: 'open' })
            : host;
        const style = PC.h('style');
        style.textContent = typeof __PC_CSS === 'string' ? __PC_CSS : '';
        root.appendChild(style);
        const shellHost = PC.h('div', { class: 'pc-root' });
        root.appendChild(shellHost);
        const ctx = {
            get cfg() {
                return cfg;
            },
            set: (patch) => {
                cfg = PC.normalizeUiCfg(Object.assign({}, cfg, patch));
                PC.applyTheme(host, cfg, siteIsDark());
                saveCfg(cfg);
            },
        };
        /* 标题栏右侧两个按钮：明暗切换 + 热重载（刷新页面） */
        const themeBtn = PC.h('button', {
            class: 'pc-head-btn',
            attrs: { type: 'button', id: 'pc-head-theme' },
            on: {
                click: () => {
                    const host = window.__pickcatHost;
                    if (host && typeof host.toggleSiteTheme === 'function') {
                        try {
                            host.toggleSiteTheme();
                        }
                        catch (e) {
                            /* 忽略 */
                        }
                        setTimeout(paintThemeBtn, 450);
                        return;
                    }
                    /* 本地预览没有主程序：直接翻 <html> 的类 */
                    const root = document.documentElement;
                    if (!root)
                        return;
                    const dark = root.classList.contains('dark');
                    root.classList.toggle('dark', !dark);
                    root.classList.toggle('light', dark);
                    paintThemeBtn();
                },
            },
        });
        const paintThemeBtn = () => {
            const dark = siteIsDark();
            const label = dark ? '切换到亮色模式' : '切换到暗色模式';
            themeBtn.setAttribute('title', label);
            themeBtn.setAttribute('aria-label', label);
            PC.clear(themeBtn);
            themeBtn.appendChild(PC.icon(dark ? 'sun' : 'moon', 18));
        };
        paintThemeBtn();
        const reloadBtn = PC.h('button', {
            class: 'pc-head-btn',
            attrs: {
                type: 'button',
                id: 'pc-head-reload',
                title: '热重载：刷新当前页面，让扩展改动生效',
                'aria-label': '热重载',
            },
            on: {
                click: () => {
                    try {
                        location.reload();
                    }
                    catch (e) {
                        /* 忽略 */
                    }
                },
            },
        }, PC.icon('reload', 18));
        const shell = PC.Shell({
            title: 'PICKCAT Plus 设置',
            headButtons: [themeBtn, reloadBtn],
            tabs: [
                { id: 'sitetheme', label: '站点定制', icon: 'site' },
                { id: 'typing', label: '输入增强', icon: 'typing' },
                { id: 'ai', label: 'AI 助手', icon: 'ai' },
                { id: 'link', label: '联动', icon: 'link' },
                { id: 'appearance', label: '面板外观', icon: 'appearance' },
                { id: 'about', label: '关于', icon: 'about' },
            ],
            pages: {
                appearance: () => PC.AppearancePage(ctx),
                typing: () => PC.TypingPage(ctx),
                sitetheme: () => PC.SiteThemePage(ctx),
                ai: () => PC.AiPage(ctx),
                link: () => PC.LinkPage(ctx),
                about: () => PC.AboutPage(Object.assign({}, ctx, {
                    version: o.version || '0.0.0',
                    channel: o.channel || '',
                })),
            },
            onClose: () => {
                dispose();
                if (o.onClose)
                    o.onClose();
            },
        });
        shellHost.appendChild(shell.el);
        const parent = document.body || document.documentElement;
        if (parent)
            parent.appendChild(host);
        PC.applyTheme(host, cfg, !!o.dark);
        let frame = 0;
        const sync = () => {
            if (!frame)
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    if (host.isConnected)
                        PC.applyTheme(host, cfg, siteIsDark());
                    paintThemeBtn();
                });
        };
        const observer = new MutationObserver(sync);
        for (const el of [document.documentElement, document.body]) {
            if (el)
                observer.observe(el, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode'] });
        }
        const system = window.matchMedia('(prefers-color-scheme: dark)');
        system.addEventListener('change', sync);
        // 面板整个存活期间都接收重置，避免下一次调整滑杆时把旧主题又写回去。
        const onCfg = (changes, area) => {
            if (area !== 'local' || !changes[CFG_KEY])
                return;
            cfg = PC.normalizeUiCfg(changes[CFG_KEY].newValue);
            sync();
        };
        if (hasChrome())
            chrome.storage.onChanged.addListener(onCfg);
        const dispose = () => {
            if (hasChrome())
                chrome.storage.onChanged.removeListener(onCfg);
            observer.disconnect();
            system.removeEventListener('change', sync);
            cancelAnimationFrame(frame);
        };
        return {
            open: shell.open,
            close: shell.close,
            isOpen: shell.isOpen,
            go: shell.go,
            host: host,
            get cfg() {
                return cfg;
            },
        };
    }
    PC.mount = mount;
    /** 本地预览入口。 */
    function mountPreview() {
        const panel = mount({ version: '2.99.3', channel: 'beta' });
        panel.open();
        return panel;
    }
    PC.mountPreview = mountPreview;
    let livePanel = null;
    let opening = 0;
    /** 扩展内打开：读存储里的外观配置，明暗跟随站点。 */
    function openPanel(tabId) {
        if (livePanel?.isOpen()) {
            if (tabId)
                livePanel.go(tabId);
            return;
        }
        const ticket = ++opening;
        PC.readCfg((cfg) => {
            if (ticket !== opening)
                return;
            const info = versionInfo();
            const panel = mount({
                dark: siteIsDark(),
                version: info.version,
                channel: info.channel,
                cfg: cfg,
            });
            livePanel = panel;
            if (tabId)
                panel.go(tabId);
            panel.open();
        });
    }
    PC.openPanel = openPanel;
    function closePanel() {
        opening++;
        if (livePanel?.isOpen())
            livePanel.close();
    }
    PC.closePanel = closePanel;
    function getPanel() {
        return livePanel;
    }
    PC.getPanel = getPanel;
})(PC || (PC = {}));
