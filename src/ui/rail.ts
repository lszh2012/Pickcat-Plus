/** 悬浮胶囊导航：常态 40px 只露图标，hover 展开 186px 并出文字。
 *  选中项同时换实心图标（Bewly 的 line/fill 两套）。
 *  左右两侧共用同一套实现：左侧放分区导航，右侧放快捷动作（明暗 / 回顶 / 关闭）。 */
namespace PC {
  export interface RailTab {
    id: string
    label: string
    icon: string
  }

  export interface RailHandle {
    el: HTMLElement
    setActive: (id: string) => void
  }

  export function Rail(
    tabs: RailTab[],
    activeId: string,
    onSelect: (id: string) => void,
    side: 'left' | 'right' = 'left',
  ): RailHandle {
    const items: Record<string, HTMLButtonElement> = {}
    const el = h('nav', {
      class: 'pc-rail' + (side === 'right' ? ' pc-rail-right' : ''),
      attrs: { 'aria-label': side === 'right' ? '快捷动作' : '设置分区' },
    })

    for (const tab of tabs) {
      const line = icon(tab.icon, 20)
      line.classList.add('pc-ico-line')
      const solid = icon(tab.icon, 20, true)
      solid.classList.add('pc-ico-solid')

      const btn = h(
        'button',
        {
          class: 'pc-rail-item' + (tab.id === activeId ? ' pc-on' : ''),
          attrs: { type: 'button', title: tab.label, 'data-tab': tab.id, 'aria-label': tab.label },
          on: { click: () => onSelect(tab.id) },
        },
        line,
        solid,
        h('span', { class: 'pc-rail-text', text: tab.label }),
      ) as HTMLButtonElement
      items[tab.id] = btn
      el.appendChild(btn)
    }

    return {
      el: el,
      setActive: function (id: string) {
        for (const key of Object.keys(items)) items[key].classList.toggle('pc-on', key === id)
      },
    }
  }
}
