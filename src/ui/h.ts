/** 极简 DOM 助手。不引入框架：面板是「静态行 + 少量状态」。 */
namespace PC {
  export type Child = Node | string | number | null | undefined | false

  export interface Props {
    class?: string
    style?: Partial<CSSStyleDeclaration> | string
    text?: string
    dataset?: Record<string, string>
    attrs?: Record<string, string | number | boolean | null | undefined>
    on?: Record<string, EventListener>
  }

  export function h<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    props: Props | null = null,
    ...children: Child[]
  ): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag)

    if (props) {
      for (const key of Object.keys(props) as (keyof Props)[]) {
        const value = props[key]
        if (value == null) continue

        if (key === 'class') el.className = String(value)
        else if (key === 'text') el.textContent = String(value)
        else if (key === 'dataset') {
          const map = value as Record<string, string>
          for (const k of Object.keys(map)) el.dataset[k] = map[k]
        } else if (key === 'attrs') {
          const map = value as Record<string, unknown>
          for (const k of Object.keys(map)) {
            const v = map[k]
            if (v === false || v == null) continue
            el.setAttribute(k, v === true ? '' : String(v))
          }
        } else if (key === 'on') {
          const map = value as Record<string, EventListener>
          for (const k of Object.keys(map)) el.addEventListener(k, map[k])
        } else if (key === 'style') {
          if (typeof value === 'string') el.setAttribute('style', value)
          else Object.assign(el.style, value as Partial<CSSStyleDeclaration>)
        }
      }
    }

    append(el, children)
    return el
  }

  export function append(el: Node, children: Child[]): void {
    for (const c of children) {
      if (c == null || c === false) continue
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c)
    }
  }

  export function clear(el: Node): void {
    while (el.firstChild) el.removeChild(el.firstChild)
  }
}
