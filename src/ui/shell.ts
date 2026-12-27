/** 面板外壳：遮罩 + 居中玻璃窗口 + 悬浮导航 + 可滚动内容。 */
namespace PC {
  export interface ShellOpts {
    title: string
    tabs: RailTab[]
    pages: Record<string, () => HTMLElement>
    initial?: string
    onClose?: () => void
    /** 右侧快捷动作（Bewly 那种右侧胶囊）。不给就不画。 */
    actions?: RailTab[]
    onAction?: (id: string) => void
    /** 标题栏右侧的额外按钮（排在关闭按钮前面）。不给就不画。 */
    headButtons?: HTMLElement[]
  }

  export interface ShellHandle {
    el: HTMLElement
    open: () => void
    close: () => void
    isOpen: () => boolean
    go: (tabId: string) => void
    body: HTMLElement
  }

  export function Shell(o: ShellOpts): ShellHandle {
    let current = o.initial || (o.tabs[0] && o.tabs[0].id) || ''

    const body = h('div', { class: 'pc-body' })
    const mask = h('div', { class: 'pc-mask' })

    const rail = Rail(o.tabs, current, function (id) {
      go(id)
    })

    const win = h(
      'div',
      { class: 'pc-win', attrs: { role: 'dialog', 'aria-modal': 'true' } },
      h(
        'div',
        { class: 'pc-head' },
        h('span', { text: o.title }),
        h(
          'div',
          { class: 'pc-head-actions' },
          ...(o.headButtons || []),
          h(
            'button',
            {
              class: 'pc-close',
              attrs: { type: 'button', title: '关闭', 'aria-label': '关闭' },
              on: { click: () => close() },
            },
            icon('close', 18),
          ),
        ),
      ),
      body,
    )
    // 导航放在窗口外面（窗口有 overflow:hidden，放里面会被裁掉）
    let actionRail: RailHandle | null = null
    if (o.actions && o.actions.length) {
      actionRail = Rail(
        o.actions,
        '',
        function (id) {
          if (o.onAction) o.onAction(id)
        },
        'right',
      )
    }

    const kids: HTMLElement[] = [rail.el, win]
    if (actionRail) kids.push(actionRail.el)
    const wrap = h('div', { class: 'pc-wrap' + (actionRail ? ' pc-has-right' : '') }, ...kids)
    mask.appendChild(wrap)

    function render(): void {
      leavePage()
      clear(body)
      const page = o.pages[current]
      if (page) body.appendChild(page())
      rail.setActive(current)
    }

    function go(id: string): void {
      if (!o.pages[id]) return
      current = id
      if (mask.classList.contains('pc-open')) render()
      body.scrollTop = 0
    }

    function open(): void {
      mask.inert = false
      mask.classList.add('pc-open')
      render()
    }

    function close(): void {
      leavePage()
      mask.classList.remove('pc-open')
      mask.inert = true
      if (o.onClose) o.onClose()
    }

    return {
      el: mask,
      open: open,
      close: close,
      isOpen: function () {
        return mask.classList.contains('pc-open')
      },
      go: go,
      body: body,
    }
  }
}
