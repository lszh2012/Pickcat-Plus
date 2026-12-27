/** 面板外观页：主题色、玻璃、阴影、圆角、字号、密度。 */
namespace PC {
  export interface PageCtx {
    cfg: UiCfg
    set: (patch: Partial<UiCfg>) => void
  }

  export function AppearancePage(ctx: PageCtx): HTMLElement {
    const wrap = h('div')

    /* 主题色 */
    const swatches = h('div', { class: 'pc-swatches' })
    const paintSwatches = (): void => {
      clear(swatches)
      for (const color of ACCENT_PRESETS) {
        const on = color.toLowerCase() === ctx.cfg.accent.toLowerCase()
        const dot = h('button', {
          class: 'pc-swatch' + (on ? ' pc-on' : ''),
          attrs: { type: 'button', title: color, 'aria-label': color },
          style: { background: color },
          on: { click: () => { ctx.set({ accent: color }); paintSwatches() } },
        })
        swatches.appendChild(dot)
      }
      const pickerWrap = h(
        'label',
        { class: 'pc-swatch pc-swatch-pick', attrs: { title: '自定义颜色' } },
        icon('appearance', 14),
        h('input', {
          attrs: { type: 'color', value: ctx.cfg.accent },
          on: {
            input: (e: Event) => {
              ctx.set({ accent: (e.target as HTMLInputElement).value })
              paintSwatches()
            },
          },
        }),
      )
      swatches.appendChild(pickerWrap)
    }
    paintSwatches()

    /* 亚克力 */
    const blurRow = SettingsRow({
      title: '亚克力模糊',
      desc: '背景糊开的程度，30px 是 Windows 亚克力的基准值；0 等于关掉。',
      control: Slider({ min: 0, max: 40, value: ctx.cfg.blur, suffix: 'px', onInput: (v) => ctx.set({ blur: v }) }),
    })
    const satRow = SettingsRow({
      title: '亚克力饱和度',
      desc: '透出来那层的颜色浓度，125% 左右最接近 Windows；太高会发脏。',
      control: Slider({ min: 100, max: 200, value: ctx.cfg.sat, suffix: '%', onInput: (v) => ctx.set({ sat: v }) }),
    })
    const noiseRow = SettingsRow({
      title: '亚克力噪声',
      desc: '磨砂颗粒的强度，0 是光滑玻璃，4% 左右最像 Win11；太大会显脏。',
      control: Slider({ min: 0, max: 10, step: 0.5, value: ctx.cfg.noise, suffix: '%', onInput: (v) => ctx.set({ noise: v }) }),
    })

    /* 阴影 */
    const shadowRow = SettingsRow({
      title: '阴影强度',
      desc: '影响卡片、下拉与窗口的层次感。',
      control: Select({
        value: ctx.cfg.shadow,
        options: [
          { value: 'none', label: '无' },
          { value: 'soft', label: '弱' },
          { value: 'normal', label: '标准' },
          { value: 'strong', label: '强' },
        ],
        onChange: (v) => ctx.set({ shadow: v as UiCfg['shadow'] }),
      }),
    })

    /* 圆角 */
    const radiusRow = SettingsRow({
      title: '圆角',
      desc: '卡片、控件与弹窗统一使用这个值。',
      control: Select({
        value: String(ctx.cfg.radius),
        options: [
          { value: '8', label: '8 px' },
          { value: '12', label: '12 px' },
          { value: '16', label: '16 px' },
        ],
        onChange: (v) => ctx.set({ radius: Number(v) }),
      }),
    })

    /* 字号 */
    const fontRow = SettingsRow({
      title: '字号',
      desc: '面板整体基准字号，13 – 16 px。',
      control: Slider({ min: 13, max: 16, step: 0.2, value: ctx.cfg.font, suffix: 'px', onInput: (v) => ctx.set({ font: v }) }),
    })

    /* 密度 */
    const densityRow = SettingsRow({
      title: '行间距',
      desc: '紧凑适合一屏看更多，宽松更好点。',
      control: Select({
        value: ctx.cfg.density,
        options: [
          { value: 'compact', label: '紧凑' },
          { value: 'normal', label: '标准' },
          { value: 'comfy', label: '宽松' },
        ],
        onChange: (v) => ctx.set({ density: v as UiCfg['density'] }),
      }),
    })

    append(wrap, [
      SettingsGroup('颜色', '主题色会用在主按钮、选中态与开关上；默认是品牌红。', [
        SettingsRow({ title: '主题色', desc: '和站点主色保持一致，选了自定义色也能随时换回。', control: h('span') }),
        FullRow(swatches),
      ]),
      SettingsGroup('亚克力与层次', '模糊、饱和度、噪声与阴影共同决定材质感；机器卡就往下调模糊。', [
        blurRow,
        satRow,
        noiseRow,
        shadowRow,
      ]),
      SettingsGroup('排版', '这些值会影响整个面板，不用重启。', [radiusRow, fontRow, densityRow]),
    ])

    return wrap
  }
}
