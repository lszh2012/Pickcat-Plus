/** 基础控件：Switch / Select / Input / Slider / Button / Tooltip / Dialog。 */
namespace PC {
  /* ---------- 开关 ---------- */
  export interface SwitchOpts {
    checked?: boolean
    disabled?: boolean
    onChange: (v: boolean) => void
  }
  export function Switch(o: SwitchOpts): HTMLLabelElement {
    const input = h('input', { attrs: { type: 'checkbox', disabled: !!o.disabled } })
    input.checked = !!o.checked
    input.addEventListener('change', () => o.onChange(input.checked))
    return h(
      'label',
      { class: 'pc-switch' },
      input,
      h('span', { class: 'pc-track' }, h('span', { class: 'pc-thumb' })),
    )
  }

  /* ---------- 下拉 ---------- */
  export interface Opt {
    value: string
    label: string
  }
  export interface SelectOpts {
    options: Opt[]
    value: string
    onChange: (v: string) => void
  }
  export function Select(o: SelectOpts): HTMLDivElement & { setValue: (next: string) => void } {
    let value = o.value
    let open = false

    const labelEl = h('span', { class: 'pc-select-label', text: pickLabel() })
    const menu = h('div', { class: 'pc-select-menu' })
    const root = h(
      'div',
      { class: 'pc-select' },
      h(
        'button',
        { class: 'pc-select-btn', attrs: { type: 'button' } },
        labelEl,
        h('i', { class: 'pc-select-arrow' }),
      ),
    )

    function pickLabel(): string {
      const hit = o.options.filter((x) => x.value === value)[0]
      return hit ? hit.label : ''
    }

    function close(): void {
      open = false
      root.classList.remove('pc-open')
      if (menu.parentNode) menu.parentNode.removeChild(menu)
      document.removeEventListener('mousedown', onDocDown, true)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close, true)
    }

    function onDocDown(e: MouseEvent): void {
      /* 必须看 composedPath：事件跨出 Shadow DOM 时 e.target 会被重定向成宿主元素，
         直接拿 e.target 做 root.contains / menu.contains 永远是 false，
         结果就是「菜单一按就关、选项点不中、再点按钮关了又开」。 */
      const path = typeof e.composedPath === 'function' ? e.composedPath() : []
      if (path.includes(root) || path.includes(menu)) return
      if (e.target instanceof Node && (root.contains(e.target) || menu.contains(e.target))) return
      close()
    }

    /** 菜单定位：fixed + 挂到 shadow root，避免被 .pc-body 裁剪或被下面的行盖住 */
    function place(): void {
      const btn = root.querySelector('.pc-select-btn') as HTMLElement
      const r = btn.getBoundingClientRect()
      menu.style.position = 'fixed'
      menu.style.left = Math.round(r.left) + 'px'
      menu.style.width = Math.round(r.width) + 'px'
      menu.style.zIndex = '2147483400'
      const vh = window.innerHeight
      const want = menu.offsetHeight
      const below = r.bottom + 6
      menu.style.top = (below + want > vh - 12 ? Math.max(12, r.top - want - 6) : below) + 'px'
    }

    function renderMenu(): void {
      clear(menu)
      for (const opt of o.options) {
        menu.appendChild(
          h('div', {
            class: 'pc-select-item' + (opt.value === value ? ' pc-on' : ''),
            text: opt.label,
            on: {
              click: (e: Event) => {
                e.stopPropagation()
                value = opt.value
                labelEl.textContent = pickLabel()
                close()
                o.onChange(opt.value)
              },
            },
          }),
        )
      }
    }

    root.querySelector('.pc-select-btn')!.addEventListener('click', function () {
      if (open) return close()
      open = true
      root.classList.add('pc-open')
      renderMenu()
      const host = (root.getRootNode() as ShadowRoot).host ? (root.getRootNode() as ShadowRoot) : document.body
      if (!host) return close()
      host.appendChild(menu)
      menu.style.visibility = 'hidden'
      place()
      menu.style.visibility = ''
      document.addEventListener('mousedown', onDocDown, true)
      window.addEventListener('scroll', close, true)
      window.addEventListener('resize', close, true)
      onLeave(close)
    })

    return Object.assign(root, {
      setValue(next: string): void {
        value = o.options.some(item => item.value === next) ? next : o.value
        labelEl.textContent = pickLabel()
        if (open) renderMenu()
      },
    })
  }

  /* ---------- 输入 ---------- */
  export interface InputOpts {
    value?: string
    placeholder?: string
    onInput?: (v: string) => void
  }
  export function Input(o: InputOpts): HTMLInputElement {
    const el = h('input', { class: 'pc-input', attrs: { type: 'text', placeholder: o.placeholder || '' } })
    el.value = o.value || ''
    if (o.onInput) el.addEventListener('input', () => o.onInput!(el.value))
    return el
  }

  /* ---------- 滑杆 ---------- */
  export interface SliderOpts {
    min: number
    max: number
    step?: number
    value: number
    suffix?: string
    onInput: (v: number) => void
  }
  export function Slider(o: SliderOpts): HTMLDivElement {
    const val = h('span', { class: 'pc-slider-value', text: fmt(o.value) })
    const range = h('input', {
      attrs: { type: 'range', min: o.min, max: o.max, step: o.step || 1 },
    }) as HTMLInputElement
    range.value = String(o.value)

    function fmt(v: number): string {
      return v + (o.suffix || '')
    }
    range.addEventListener('input', function () {
      const n = Number(range.value)
      val.textContent = fmt(n)
      o.onInput(n)
    })
    return h('div', { class: 'pc-slider' }, range, val)
  }

  /* ---------- 按钮 ---------- */
  export interface ButtonOpts {
    label: string
    variant?: 'normal' | 'primary' | 'ghost'
    block?: boolean
    disabled?: boolean
    onClick: () => void
  }
  export function Button(o: ButtonOpts): HTMLButtonElement {
    const cls = [
      'pc-btn',
      o.variant === 'primary' ? 'pc-primary' : '',
      o.variant === 'ghost' ? 'pc-ghost' : '',
      o.block ? 'pc-block' : '',
    ]
      .filter(Boolean)
      .join(' ')
    return h('button', {
      class: cls,
      attrs: { type: 'button', disabled: !!o.disabled },
      text: o.label,
      on: { click: () => o.onClick() },
    }) as HTMLButtonElement
  }

  /* ---------- 图片选择：使用网址 / 本地图片（二选一） ---------- */
  const IMG_ORIGIN = 'https://shequ.pickcat.com'

  /** 把用户输入的地址规整成可以放进 <img> 的 src；CSS 渐变/颜色返回空串。 */
  export function imgPreviewSrc(raw: string): string {
    let t = String(raw == null ? '' : raw).trim()
    if (!t) return ''
    t = t.replace(/^[<"'\s]+|[>"'\s]+$/g, '').trim()
    if (!t) return ''
    if (/^data:image\//i.test(t)) return t
    if (/^(repeating-)?(linear|radial|conic)-gradient\(/i.test(t)) return ''
    if (/^url\(/i.test(t)) return ''
    if (/^#[0-9a-fA-F]{3,8}$/.test(t)) return ''
    if (/^(rgba?|hsla?|oklch|oklab|lab|lch|color)\(/i.test(t)) return ''
    const md = t.match(/^!?\[([^\]\s]{6,})\]$/)
    if (md) t = md[1]
    const m = t.match(/^(?:https?:\/\/(?:www\.)?pickcat\.dao3\.fun)?\/?(?:api\/v1\/)?files\/([A-Za-z0-9_-]{6,})\/?$/i)
    if (m) return IMG_ORIGIN + '/api/v1/files/' + m[1]
    if (/^[A-Za-z0-9_-]{6,}$/.test(t) && t.indexOf('.') < 0) return IMG_ORIGIN + '/api/v1/files/' + t
    if (/^\/\//.test(t)) return 'https:' + t
    if (/^\//.test(t)) return IMG_ORIGIN + t
    if (!/^https?:\/\//i.test(t)) return 'https://' + t
    return t
  }

  export interface ImagePickerOpts {
    url?: string
    data?: string
    placeholder?: string
    /** 本地图片压缩后的最大宽度，默认 512 */
    maxWidth?: number
    /** 上传格式：png 保留透明（Logo），jpeg 省体积（背景图） */
    format?: 'png' | 'jpeg'
    quality?: number
    /** 固定正方形边长（像素），用于鼠标指针这类必须 32×32 的图 */
    square?: number
    hint?: string
    onChange?: () => void
    /** 点了「清除」之后的外部回调（用来把清空写进存储） */
    onClear?: () => void
  }
  export interface ImagePickerHandle {
    el: HTMLElement
    mode: 'url' | 'file'
    url(): string
    data(): string
    set(url: string, data?: string): void
    clear(): void
    /** 把动作按钮（保存之类）固定到输入行右边，保证和输入框同一行对齐 */
    setActions(btns: HTMLElement[]): void
  }
  export function ImagePicker(o: ImagePickerOpts): ImagePickerHandle {
    let urlVal = o.url || ''
    let dataVal = o.data || ''
    let mode: 'url' | 'file' = dataVal ? 'file' : 'url'
    let actionBtns: HTMLElement[] = []

    const shot = h('div', { class: 'pc-pick-shot' })
    const img = h('img', { class: 'pc-pick-img', attrs: { alt: '' } }) as HTMLImageElement
    const ph = h('span', { class: 'pc-pick-ph', text: '未设置' })
    shot.appendChild(img)
    shot.appendChild(ph)

    const segUrl = h('button', { class: 'seg-btn', attrs: { type: 'button' }, text: '使用网址' }) as HTMLButtonElement
    const segFile = h('button', { class: 'seg-btn', attrs: { type: 'button' }, text: '本地图片' }) as HTMLButtonElement
    const seg = h('div', { class: 'seg' }, segUrl, segFile)

    const urlIn = Input({ value: urlVal, placeholder: o.placeholder || '图床直链 / 站内图片 ID / ![图片ID]' })
    const fileInput = h('input', { class: 'pc-file', attrs: { type: 'file', accept: 'image/*' } }) as HTMLInputElement
    const fileName = h('span', { class: 'pc-pick-name', text: dataVal ? '已选择本地图片' : '未选择图片' })
    const clearBtn = Button({
      label: '清除',
      variant: 'ghost',
      onClick: () => {
        mode = 'url'
        urlVal = ''
        dataVal = ''
        urlIn.value = ''
        fileInput.value = ''
        fileName.textContent = '未选择图片'
        paint()
        if (o.onChange) o.onChange()
        if (o.onClear) o.onClear()
      },
    })
    const fileBtn = Button({ label: '选择本地图片', onClick: () => fileInput.click() })
    const urlRow = h('div', { class: 'pc-pick-row' }, urlIn, clearBtn)
    const fileRow = h('div', { class: 'pc-pick-row' }, fileBtn, fileName, fileInput, clearBtn)
    const body = h('div', { class: 'pc-pick-body' })
    const side = h('div', { class: 'pc-pick-side' }, seg, body)
    const el = h('div', { class: 'pc-picker' }, shot, side)
    if (o.hint) body.appendChild(h('div', { class: 'pc-hint pc-pick-hint', text: o.hint }))

    function paint(): void {
      segUrl.classList.toggle('on', mode === 'url')
      segFile.classList.toggle('on', mode === 'file')
      // 网址预览刷新时保留输入框、光标和输入法组合状态。
      const row = mode === 'url' ? urlRow : fileRow
      if (body.firstElementChild !== row) {
        body.replaceChildren(row)
        if (o.hint) body.appendChild(h('div', { class: 'pc-hint pc-pick-hint', text: o.hint }))
      }
      if (clearBtn.parentNode !== row) row.appendChild(clearBtn)
      for (const b of actionBtns) if (b.parentNode !== row) row.appendChild(b)

      const raw = (mode === 'url' ? urlVal : dataVal).trim()
      seg.querySelectorAll('.seg-btn').forEach((x) => x.setAttribute('aria-pressed', x === (mode === 'url' ? segUrl : segFile) ? 'true' : 'false'))
      shot.classList.remove('pc-err')
      shot.style.background = ''
      shot.classList.remove('pc-css')
      img.onerror = () => {
        shot.classList.add('pc-err')
        img.style.display = 'none'
        ph.style.display = ''
        ph.textContent = '图片加载失败'
      }
      if (!raw) {
        img.removeAttribute('src')
        img.style.display = 'none'
        ph.style.display = ''
        ph.textContent = '未设置'
        return
      }
      const src = imgPreviewSrc(raw)
      if (src) {
        ph.style.display = 'none'
        img.style.display = 'block'
        img.removeAttribute('src')
        img.src = src
      } else if (/^url\(/i.test(raw) || /^(repeating-)?(linear|radial|conic)-gradient\(/i.test(raw) || /^#[0-9a-fA-F]{3,8}$/.test(raw) || /^(rgba?|hsla?|oklch|oklab|lab|lch|color)\(/i.test(raw)) {
        /* 背景框允许写 CSS 渐变 / 颜色，预览直接刷背景 */
        img.style.display = 'none'
        ph.style.display = 'none'
        shot.style.background = raw
        shot.classList.add('pc-css')
      } else {
        img.style.display = 'none'
        ph.style.display = ''
        ph.textContent = '无法预览'
      }
    }

    let urlTimer = 0
    urlIn.addEventListener('input', () => {
      urlVal = urlIn.value
      if (urlVal.trim()) dataVal = ''
      fileName.textContent = '未选择图片'
      clearTimeout(urlTimer)
      urlTimer = window.setTimeout(() => { urlTimer = 0; paint() }, 300)
      if (o.onChange) o.onChange()
    })

    onLeave(() => clearTimeout(urlTimer))
    segUrl.addEventListener('click', () => {
      if (mode === 'url') return
      mode = 'url'
      dataVal = ''
      fileName.textContent = '未选择图片'
      paint()
    })
    segFile.addEventListener('click', () => {
      if (mode === 'file') return
      mode = 'file'
      urlVal = ''
      urlIn.value = ''
      paint()
    })

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0]
      if (!file) return
      fileName.textContent = '处理中…'
      const reader = new FileReader()
      reader.onload = () => {
        const im = new Image()
        im.onload = () => {
          try {
            const cv = document.createElement('canvas')
            let w: number
            let hgt: number
            if (o.square) {
              w = o.square
              hgt = o.square
            } else {
              const maxW = o.maxWidth || 512
              const scale = Math.min(1, maxW / (im.width || maxW))
              w = Math.max(1, Math.round(im.width * scale))
              hgt = Math.max(1, Math.round(im.height * scale))
            }
            cv.width = w
            cv.height = hgt
            const g = cv.getContext('2d')
            if (!g) { fileName.textContent = '处理失败'; return }
            g.drawImage(im, 0, 0, w, hgt)
            const duri = o.format === 'jpeg' ? cv.toDataURL('image/jpeg', o.quality || 0.85) : cv.toDataURL('image/png')
            dataVal = duri
            urlVal = ''
            urlIn.value = ''
            fileName.textContent = '已选择：' + (file.name || '本地图片')
            paint()
            if (o.onChange) o.onChange()
          } catch (e) {
            fileName.textContent = '处理失败'
          }
        }
        im.onerror = () => { fileName.textContent = '图片读不出来' }
        im.src = String(reader.result || '')
      }
      reader.onerror = () => { fileName.textContent = '读取失败' }
      reader.readAsDataURL(file)
    })

    paint()

    const handle: ImagePickerHandle = {
      el,
      get mode() { return mode },
      url() { return urlVal.trim() },
      data() { return dataVal },
      set(u: string, d?: string) {
        const local = /^data:image\//i.test(u)
        urlVal = local ? '' : u || ''
        dataVal = d || (local ? u : '')
        urlIn.value = urlVal
        if (!dataVal) fileInput.value = ''
        fileName.textContent = dataVal ? '已选择本地图片' : '未选择图片'
        mode = dataVal ? 'file' : 'url'
        paint()
      },
      clear() {
        urlVal = ''
        dataVal = ''
        urlIn.value = ''
        fileInput.value = ''
        fileName.textContent = '未选择图片'
        mode = 'url'
        paint()
      },
      setActions(btns: HTMLElement[]) {
        actionBtns = btns ? btns.slice() : []
        paint()
      },
    }
    return handle
  }

  /* ---------- 提示 ---------- */
  export function Tooltip(content: string, child: HTMLElement): HTMLSpanElement {
    return h('span', { class: 'pc-tip', attrs: { 'data-tip': content } }, child)
  }

  /* ---------- 弹窗 ---------- */
  export interface DialogOpts {
    title: string
    body: HTMLElement | string
    okText?: string
    cancelText?: string
    onOk?: () => void
    onCancel?: () => void
  }
  export function Dialog(o: DialogOpts): HTMLElement {
    const close = (): void => {
      if (mask.parentNode) mask.parentNode.removeChild(mask)
    }
    const mask = h(
      'div',
      { class: 'pc-dialog-mask' },
      h(
        'div',
        { class: 'pc-dialog' },
        h('div', { class: 'pc-dialog-head', text: o.title }),
        h(
          'div',
          { class: 'pc-dialog-body' },
          typeof o.body === 'string' ? document.createTextNode(o.body) : o.body,
        ),
        h(
          'div',
          { class: 'pc-dialog-foot' },
          Button({
            label: o.cancelText || '取消',
            variant: 'ghost',
            onClick: () => {
              if (o.onCancel) o.onCancel()
              close()
            },
          }),
          Button({
            label: o.okText || '确定',
            variant: 'primary',
            onClick: () => {
              if (o.onOk) o.onOk()
              close()
            },
          }),
        ),
      ),
    )
    mask.addEventListener('click', (e: Event) => {
      if (e.target === mask) {
        if (o.onCancel) o.onCancel()
        close()
      }
    })
    return mask
  }
}
