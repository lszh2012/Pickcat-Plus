/** 分组与行。视觉参考：组标题 + 一张卡片 + 行间细分割线 + 右侧 2/7 控件栏。 */
namespace PC {
  export function SettingsGroup(title: string, desc: string | null, rows: HTMLElement[]): HTMLElement {
    return h(
      'section',
      { class: 'pc-group' },
      title ? h('h3', { class: 'pc-group-title', text: title }) : null,
      desc ? h('p', { class: 'pc-group-desc', text: desc }) : null,
      h('div', { class: 'pc-card' }, ...rows),
    )
  }

  export interface RowOpts {
    title: string
    desc?: string
    danger?: boolean
    control?: HTMLElement | HTMLElement[]
    bottom?: HTMLElement
  }

  export function SettingsRow(o: RowOpts): HTMLElement {
    const controls = o.control ? (Array.isArray(o.control) ? o.control : [o.control]) : []
    return h(
      'div',
      { class: 'pc-row' },
      h(
        'div',
        { class: 'pc-row-l' },
        h('div', { class: 'pc-row-title', text: o.title }),
        o.desc ? h('div', { class: 'pc-desc' + (o.danger ? ' pc-danger' : ''), text: o.desc }) : null,
        o.bottom ? h('div', { class: 'pc-row-bottom' }, o.bottom) : null,
      ),
      h('div', { class: 'pc-row-r' }, ...controls),
    )
  }

  /** 整宽内容行（例如壁纸缩略图网格） */
  export function FullRow(child: HTMLElement): HTMLElement {
    return h('div', { class: 'pc-row' }, h('div', { class: 'pc-row-l', style: { width: '100%' } }, child))
  }
}
