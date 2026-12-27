/** 站点定制页：Logo、背景与指针、页面元素、站点配色、页眉页脚、创作入口（P2-b + P2-c）。 */
namespace PC {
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
  }

  const KEY_LIST = [
    K.logo, K.logoLight, K.logoDark, K.logoSplit, K.bgUrl, K.bgBase64, K.mask, K.cursor, K.cursorCustom,
    K.hideCat, K.categoryList, K.creationGrid, K.shortcuts, K.siteTheme, K.editors, K.links, K.legacy,
  ]

  interface StColors {
    primary?: string
    bg?: string
    shell?: string
    card?: string
    text?: string
    muted?: string
    border?: string
    radius?: string
  }
  interface StBlock {
    colors?: StColors
    header?: { hide?: boolean; height?: string; bg?: string; text?: string }
    footer?: { hide?: boolean; bg?: string; text?: string; padding?: string }
    aside?: { hide?: boolean; width?: string }
    main?: { width?: string }
    card?: { shadow?: string }
    css?: string
  }

  const blankTheme = (): StBlock => ({ colors: {}, header: {}, footer: {}, aside: {}, main: {}, card: {}, css: '' })

  export function SiteThemePage(_ctx: PageCtx): HTMLElement {
    const wrap = h('div')
    let theme: StBlock = blankTheme()
    let saveTimer = 0

    /** 给文本输入配一个「选本地图片 → 压缩成 data URI 填回输入框」的按钮（图标用，≤96px PNG）。 */
    function localIconButton(input: HTMLInputElement, maxW: number): HTMLElement {
      const file = h('input', { class: 'pc-file', attrs: { type: 'file', accept: 'image/*' } }) as HTMLInputElement
      const btn = Button({ label: '本地图片', variant: 'ghost', onClick: () => file.click() })
      file.addEventListener('change', () => {
        const f = file.files && file.files[0]
        if (!f) return
        const r = new FileReader()
        r.onload = () => {
          const im = new Image()
          im.onload = () => {
            try {
              const sc = Math.min(1, maxW / (im.width || maxW))
              const cv = document.createElement('canvas')
              cv.width = Math.max(1, Math.round(im.width * sc))
              cv.height = Math.max(1, Math.round(im.height * sc))
              const g = cv.getContext('2d')
              if (!g) return
              g.drawImage(im, 0, 0, cv.width, cv.height)
              input.value = cv.toDataURL('image/png')
              file.value = ''
            } catch (e) { /* 忽略 */ }
          }
          im.src = String(r.result || '')
        }
        r.readAsDataURL(f)
      })
      return h('span', { class: 'pc-local-pick' }, btn, file)
    }

    // 草稿只包含用户实际改过的字段。即使其他标签页同时写同一组，也不回写旧快照。
    type ThemeDelta = Record<string, any>
    let pending: ThemeDelta = {}
    let left = false
    const refreshFields: Array<() => void> = []
    function overlay(base: StBlock, delta: ThemeDelta): StBlock {
      const next: ThemeDelta = { ...base }
      for (const key of Object.keys(delta)) {
        next[key] = key === 'css' ? delta[key] : { ...next[key], ...delta[key] }
      }
      return next
    }
    function change(group: string, field: string, value: string | boolean): void {
      if (left) return
      if (group === 'css') pending.css = value
      else pending[group] = { ...pending[group], [field]: value }
      theme = overlay(theme, pending)
      clearTimeout(saveTimer)
      saveTimer = window.setTimeout(flush, 260)
    }
    function flush(): void {
      clearTimeout(saveTimer)
      if (!Object.keys(pending).length) return
      const delta = pending
      pending = {}
      if (Host.available()) Host.call('saveSiteTheme', delta)
      else Store.get([K.siteTheme], res => Store.set({ [K.siteTheme]: overlay(normalizeTheme(res[K.siteTheme]), delta) }))
    }
    onLeave(() => { left = true; flush() })

    /* ---------- 站点 Logo ---------- */
    const logoLightPicker = ImagePicker({
      placeholder: '亮色下的 logo（未分开时就是唯一的 logo）：图床直链或图片 ID',
      maxWidth: 512,
      format: 'png',
      onClear: () => Host.apply({ [K.logoLight]: '', [K.logo]: '' }),
    })
    const logoDarkPicker = ImagePicker({
      placeholder: '暗色下的 logo（可留空，与亮色共用）',
      maxWidth: 512,
      format: 'png',
      onClear: () => Host.apply({ [K.logoDark]: '' }),
    })
    const logoSplit = Switch({ checked: false, onChange: (v) => Host.apply({ [K.logoSplit]: v }) })
    const logoLightBtn = Button({
      label: '保存亮色',
      variant: 'primary',
      onClick: () => {
        const v = logoLightPicker.url() || logoLightPicker.data()
        /* 亮暗分开关闭时用单图键（旧面板也是这个键），两种状态都写一份最稳 */
        Host.apply({ [K.logoLight]: v, [K.logo]: v })
      },
    })
    const logoDarkBtn = Button({
      label: '保存暗色',
      variant: 'primary',
      onClick: () => Host.apply({ [K.logoDark]: logoDarkPicker.url() || logoDarkPicker.data() }),
    })
    /* 保存按钮挂进 picker 的输入行，跟「清除」并排；两行都靠右对齐 */
    logoLightPicker.setActions([logoLightBtn])
    logoDarkPicker.setActions([logoDarkBtn])
    const logoClear = Button({
      label: '恢复默认',
      variant: 'ghost',
      onClick: () => {
        logoLightPicker.clear()
        logoDarkPicker.clear()
        Host.apply({ [K.logo]: '', [K.logoLight]: '', [K.logoDark]: '', [K.logoSplit]: false })
      },
    })

    /* ---------- 背景与指针 ---------- */
    const bgPicker = ImagePicker({
      placeholder: '背景图：图床直链 / 纯 ID / ![图片ID]',
      maxWidth: 1600,
      format: 'jpeg',
      quality: 0.85,
      hint: '也可以选一张本地图，会自动压到 1600px 宽再存。',
      onClear: () => Host.apply({ [K.bgUrl]: '', [K.bgBase64]: '' }),
    })
    const bgSave = Button({
      label: '保存',
      variant: 'primary',
      onClick: () => Host.apply({ [K.bgUrl]: bgPicker.url(), [K.bgBase64]: bgPicker.data() }),
    })
    bgPicker.setActions([bgSave])
    const maskSwitch = Switch({ checked: false, onChange: (v) => Host.apply({ [K.mask]: v }) })
    const cursorSelect = Select({
      value: 'default',
      options: [
        { value: 'default', label: '默认指针' },
        { value: 'style1', label: '款式 1' },
        { value: 'style2', label: '款式 2' },
        { value: 'style3', label: '款式 3' },
        { value: 'style6', label: '万圣款' },
        { value: 'custom', label: '自定义' },
      ],
      onChange: (v) => Host.apply({ [K.cursor]: v }),
    })
    const cursorPicker = ImagePicker({
      placeholder: '自定义指针的图片地址（32×32 的 PNG 最好）',
      maxWidth: 32,
      square: 32,
      format: 'png',
      hint: '也可以选一张本地 PNG，会压成 32×32 再存；选好点「使用这张」。',
      onClear: () => Host.apply({ [K.cursorCustom]: '' }),
    })
    const cursorSave = Button({
      label: '使用这张',
      variant: 'primary',
      onClick: () => Host.apply({ [K.cursorCustom]: cursorPicker.url() || cursorPicker.data(), [K.cursor]: 'custom' }),
    })
    cursorPicker.setActions([cursorSave])

    /* ---------- 页面元素 ---------- */
    const hideCat = Switch({ checked: false, onChange: (v) => Host.apply({ [K.hideCat]: v }) })
    const categoryList = Switch({ checked: false, onChange: (v) => Host.apply({ [K.categoryList]: v }) })
    const creationGrid = Switch({ checked: false, onChange: (v) => Host.apply({ [K.creationGrid]: v }) })
    const shortcuts = Switch({ checked: false, onChange: (v) => Host.apply({ [K.shortcuts]: v }) })

    /* ---------- 站点配色 ---------- */
    // 保留 CSS 原值。原生取色板只认六位 sRGB，手输短色值、rgb() 等时单独换算预览。
    const sample = document.createElement('canvas')
    sample.width = sample.height = 1
    const pixel = sample.getContext('2d', { willReadFrequently: true })
    function pickerHex(value: string): string {
      if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase()
      if (!pixel || !value) return '#000000'
      pixel.clearRect(0, 0, 1, 1)
      pixel.fillStyle = '#000000'
      pixel.fillStyle = value
      pixel.fillRect(0, 0, 1, 1)
      const rgb = pixel.getImageData(0, 0, 1, 1).data.slice(0, 3)
      return '#' + Array.from(rgb, n => n.toString(16).padStart(2, '0')).join('')
    }

    function colorRow(key: Exclude<keyof StColors, 'radius'>, label: string, desc: string): HTMLElement {
      const text = Input({ value: '', placeholder: '跟随站点' })
      text.setAttribute('aria-label', label + '色值')
      const title = '打开' + label + '取色板'
      const picker = h('input', { class: 'pc-color', attrs: { type: 'color', title, 'aria-label': title } })
      // 原生输入覆盖整个滴管，鼠标、触屏和键盘都直接打开浏览器取色板。
      const eye = h('label', { class: 'pc-color-eye' }, icon('eyedrop', 20), picker)
      function preview(value: string): void {
        const valid = value && CSS.supports('color', value)
        eye.style.setProperty('--pc-picked', valid ? value : 'transparent')
        const hex = pickerHex(valid ? value : '')
        if (picker.value !== hex) picker.value = hex
      }
      refreshFields.push(() => {
        if (text.matches(':focus')) return
        text.value = theme.colors?.[key] || ''
        preview(text.value)
      })
      picker.addEventListener('input', () => {
        text.value = picker.value
        preview(text.value)
        change('colors', key, text.value)
      })
      text.addEventListener('input', () => {
        const value = text.value.trim()
        preview(value)
        change('colors', key, value)
      })

      return SettingsRow({ title: label, desc, control: h('div', { class: 'pc-color-box' }, text, eye) })
    }

    const radiusValue = h('span', { class: 'pc-slider-value', text: '跟随站点' })
    const radiusRange = h('input', {
      class: 'pc-range',
      attrs: { type: 'range', min: 0, max: 32, step: 1, value: 8 },
    }) as HTMLInputElement
    const radiusFollow = Button({
      label: '跟随站点',
      variant: 'ghost',
      onClick: () => {
        change('colors', 'radius', '')
        radiusValue.textContent = '跟随站点'
      },
    })
    radiusRange.addEventListener('input', () => {
      const v = Number(radiusRange.value)
      change('colors', 'radius', v + 'px')
      radiusValue.textContent = v + 'px'
    })

    /* ---------- 页眉 / 页脚 / 侧栏 ---------- */
    function textRow(label: string, desc: string, placeholder: string, get: () => string, set: (v: string) => void): HTMLElement {
      const input = Input({ value: get(), placeholder: placeholder })
      input.addEventListener('input', () => {
        set(input.value.trim())
      })
      refreshFields.push(() => { if (!input.matches(':focus')) input.value = get() })
      return SettingsRow({ title: label, desc: desc, control: input })
    }

    const headerHide = Switch({
      checked: false,
      onChange: (v) => {
        change('header', 'hide', v)
      },
    })
    const footerHide = Switch({
      checked: false,
      onChange: (v) => {
        change('footer', 'hide', v)
      },
    })
    const asideHide = Switch({
      checked: false,
      onChange: (v) => {
        change('aside', 'hide', v)
      },
    })
    const shadowSelect = Select({
      value: '',
      options: [
        { value: '', label: '跟随站点' },
        { value: 'none', label: '去掉阴影' },
        { value: 'soft', label: '轻' },
        { value: 'mid', label: '中' },
        { value: 'strong', label: '重' },
      ],
      onChange: (v) => {
        change('card', 'shadow', v)
      },
    })

    const cssArea = h('textarea', {
      class: 'pc-textarea',
      attrs: { rows: 6, placeholder: '例如：\narticle { border-left: 3px solid var(--ui-primary) !important; }' },
    }) as HTMLTextAreaElement
    cssArea.addEventListener('input', () => {
      change('css', '', cssArea.value)
    })
    const cssClear = Button({
      label: '清空自定义 CSS',
      variant: 'ghost',
      onClick: () => {
        cssArea.value = ''
        change('css', '', '')
      },
    })

    /* ---------- 创作入口列表 ---------- */
    const editorListBox = h('div', { class: 'pc-editors' })
    let editors = normalizeEditors(null)
    let customLinks: Array<{ id: string; title: string }> = []
    let legacy: Record<string, boolean> = {}
    const builtins: Record<string, string> = {
      'sc:kitten4': 'Kitten4', 'sc:kitten3': 'Kitten3', 'sc:boxplay': 'BoxPlay', 'sc:voxa': 'VOXA',
    }
    function editorKeys(): string[] {
      // 只在实际拖动时写排序。未排序的条目按当前页面顺序、已发现的站点、内置和自定义入口补齐。
      const live: string[] = (window as any).__pickcatHost?.editorKeys?.() || []
      const custom = customLinks.map(link => 'custom:' + link.id)
      const known = new Set([...live, ...Object.keys(editors.meta), ...Object.keys(builtins), ...custom])
      const order = new Set<string>([...editors.order, ...known])
      return [...order].filter(key => known.has(key) && (!key.startsWith('custom:') || custom.includes(key)))
    }

    function editorLabel(key: string): string {
      if (!editors) return key
      const prefs = (editors.prefs && editors.prefs[key]) || {}
      if (prefs.title) return prefs.title
      const meta = (editors.meta && editors.meta[key]) || {}
      if (meta.title) return meta.title
      if (key.indexOf('site:') === 0) return key.slice(5)
      if (key in builtins) return builtins[key]
      return customLinks.find(link => 'custom:' + link.id === key)?.title || '自定义入口'
    }

    function saveEditors(): void {
      Host.apply({ [K.editors]: editors })
    }

    function moveKey(from: string, to: string): void {
      if (!editors || from === to) return
      const arr = editorKeys()
      const a = arr.indexOf(from)
      const b = arr.indexOf(to)
      if (a < 0 || b < 0) return
      arr.splice(a, 1)
      arr.splice(b, 0, from)
      editors.order = arr
      saveEditors()
      paintEditors()
    }

    function editPanel(key: string): HTMLElement {
      const prefs = (editors.prefs && editors.prefs[key]) || {}
      const titleIn = Input({ value: prefs.title || '', placeholder: '显示的名字（留空用原样）' })
      const descIn = Input({ value: typeof prefs.desc === 'string' ? prefs.desc : '', placeholder: '简介（留空用原样）' })
      const iconIn = Input({ value: prefs.icon || '', placeholder: '图标：emoji，或图床直链 / 图片 ID' })

      const save = (): void => {
        editors.prefs = editors.prefs || {}
        const one: Record<string, unknown> = Object.assign({}, editors.prefs[key])
        const t = titleIn.value.trim()
        if (t) one.title = t
        else delete one.title
        const d = descIn.value.trim()
        if (d) one.desc = d
        else delete one.desc
        const ic = iconIn.value.trim()
        if (ic) one.icon = ic
        else delete one.icon
        editors.prefs[key] = one
        saveEditors()
        paintEditors()
      }

      return h(
        'div',
        { class: 'pc-editor-edit' },
        h('div', { class: 'pc-field' }, titleIn, descIn),
        h(
          'div',
          { class: 'pc-field' },
          iconIn,
          localIconButton(iconIn, 96),
          Button({ label: '保存', variant: 'primary', onClick: save }),
          Button({
            label: '恢复默认',
            variant: 'ghost',
            onClick: () => {
              if (editors.prefs) delete editors.prefs[key]
              saveEditors()
              paintEditors()
            },
          })
        )
      )
    }

    function paintEditors(): void {
      clear(editorListBox)
      const order = editorKeys()
      if (!order.length) {
        editorListBox.appendChild(
          h('div', {
            class: 'pc-suffix-empty',
            text: '还没有记录。先打开一次首页的创作栏，站点自带的入口会登记进来。',
          }),
        )
        return
      }

      let dragging = ''

      order.forEach((key) => {
        const prefs = (editors.prefs && editors.prefs[key]) || {}
        const hidden = typeof prefs.hidden === 'boolean' ? prefs.hidden
          : key.startsWith('sc:') && legacy[key.slice(3)] === false
        let openEdit = false

        const editBox = h('div', {})

        const editBtn = Button({
          label: '改名 / 图标',
          variant: 'ghost',
          onClick: () => {
            openEdit = !openEdit
            clear(editBox)
            if (openEdit) editBox.appendChild(editPanel(key))
          },
        })

        const row = h(
          'div',
          {
            class: 'pc-editor-row',
            attrs: { draggable: 'true' },
            on: {
              dragstart: (e: Event) => {
                dragging = key
                ;(e as DragEvent).dataTransfer!.effectAllowed = 'move'
                ;(e as DragEvent).dataTransfer!.setData('text/plain', key)
                row.classList.add('pc-dragging')
              },
              dragend: () => {
                dragging = ''
                row.classList.remove('pc-dragging')
              },
              dragover: (e: Event) => {
                e.preventDefault()
                ;(e as DragEvent).dataTransfer!.dropEffect = 'move'
                row.classList.add('pc-dropping')
              },
              dragleave: () => row.classList.remove('pc-dropping'),
              drop: (e: Event) => {
                e.preventDefault()
                row.classList.remove('pc-dropping')
                const from = dragging || (e as DragEvent).dataTransfer!.getData('text/plain')
                moveKey(from, key)
              },
            },
          },
          h('span', { class: 'pc-editor-drag', text: '⠿', attrs: { title: '拖动排序' } }),
          h('span', { class: 'pc-editor-name', text: editorLabel(key) }),
          h(
            'span',
            { class: 'pc-editor-ops' },
            editBtn,
            Switch({
              checked: !hidden,
              onChange: (v) => {
                editors.prefs = editors.prefs || {}
                editors.prefs[key] = Object.assign({}, editors.prefs[key], { hidden: !v })
                saveEditors()
              },
            }),
            key.indexOf('custom:') === 0
              ? Button({
                  label: '删除',
                  variant: 'ghost',
                  onClick: () => {
                    customLinks = customLinks.filter(link => 'custom:' + link.id !== key)
                    editors.order = editors.order.filter((entry: string) => entry !== key)
                    delete editors.prefs[key]
                    delete editors.meta[key]
                    Host.apply({ [K.links]: customLinks, [K.editors]: editors })
                    paintEditors()
                  },
                })
              : h('span')
          )
        )
        editorListBox.appendChild(row)
        editorListBox.appendChild(editBox)
      })
    }

    /* ---------- 新增自定义入口 ---------- */
    const addBox = h('div', {})
    let addOpen = false

    function paintAdd(): void {
      clear(addBox)
      if (!addOpen) {
        addBox.appendChild(
          Button({
            label: '新增自定义入口',
            variant: 'ghost',
            onClick: () => {
              addOpen = true
              paintAdd()
            },
          }),
        )
        return
      }

      const nameIn = Input({ placeholder: '名字，例如 Kitten 旧版' })
      const urlIn = Input({ placeholder: '链接，https:// 开头' })
      const iconIn = Input({ placeholder: '图标（可选）：emoji 或图床直链' })
      const descIn = Input({ placeholder: '一句话介绍（可选）' })
      const err = h('div', { class: 'pc-hint' })

      addBox.appendChild(
        h(
          'div',
          { class: 'pc-editor-edit', style: 'padding-left:0' },
          h('div', { class: 'pc-field' }, nameIn, urlIn),
          h('div', { class: 'pc-field' }, iconIn, localIconButton(iconIn, 96), descIn),
          h(
            'div',
            { class: 'pc-field' },
            err,
            Button({
              label: '添加',
              variant: 'primary',
              onClick: () => {
                const title = nameIn.value.trim()
                const url = urlIn.value.trim()
                if (!title) {
                  err.textContent = '名字不能为空。'
                  return
                }
                if (!/^https?:\/\//i.test(url)) {
                  err.textContent = '链接要以 http:// 或 https:// 开头。'
                  return
                }
                Store.get(['pickcatCustomLinks'], (res) => {
                  const raw = (res as Record<string, unknown>).pickcatCustomLinks
                  const list: any[] = Array.isArray(raw) ? (raw as any[]).slice() : []
                  if (list.length >= 24) { err.textContent = '最多添加 24 个自定义入口。'; return }
                  const id = 'c' + Date.now().toString(36)
                  list.push({
                    id: id,
                    title: title.slice(0, 24),
                    url: url.slice(0, 300),
                    icon: iconIn.value.trim(),
                    desc: descIn.value.trim().slice(0, 60),
                  })
                  customLinks = list
                  Host.apply({ [K.links]: list })
                  paintEditors()
                  addOpen = false
                  paintAdd()
                })
              },
            }),
            Button({
              label: '取消',
              variant: 'ghost',
              onClick: () => {
                addOpen = false
                paintAdd()
              },
            })
          )
        )
      )
    }
    const groups: Record<string, HTMLElement[]> = {
      look: [
        SettingsGroup('站点 Logo', '换掉左上角那个 PICKCAT 标志。两个都不填就是站点原样。', [
          SettingsRow({
            title: '亮暗分开设置',
            desc: '打开后白天用亮色那张、夜间用暗色那张；关掉则一律用亮色那张。',
            control: logoSplit,
          }),
          FullRow(logoLightPicker.el),
          FullRow(logoDarkPicker.el),
          SettingsRow({ title: '恢复默认', desc: '清掉两张图，回到站点原版 logo。', control: logoClear }),
        ]),
        SettingsGroup('背景与指针', '背景图会铺满整站，遮罩让文字更清楚。', [
          FullRow(bgPicker.el),
          SettingsRow({ title: '开启背景遮罩', desc: '在背景上加一层暗色玻璃，正文更好读。', control: maskSwitch }),
          SettingsRow({ title: '鼠标指针', desc: '选了立刻换，关掉面板也还在。', control: cursorSelect }),
          FullRow(cursorPicker.el),
        ]),
      ],
      color: [
        SettingsGroup('站点配色', '点击滴管打开取色板，也可以输入色值。清空后跟随站点。', [
          colorRow('primary', '主色', '主按钮、强调链接和选中态。'),
          colorRow('bg', '页面背景', '卡片外的页面底色，位于自定义背景图下方。'),
          colorRow('shell', '页眉 / 页脚背景', '顶栏与底栏共用，优先使用「布局」里单独设置的颜色。'),
          colorRow('card', '卡片背景', '帖子列表、分区和侧栏卡片的底色。'),
          colorRow('text', '正文颜色', '帖子正文和主内容区的默认文字。'),
          colorRow('muted', '次要文字', '摘要、时间和计数等辅助文字。'),
          colorRow('border', '边框', '分割线与描边。'),
          FullRow(
            h('div', { class: 'pc-field' }, h('span', { class: 'pc-hint', text: '全局圆角' }), radiusRange, radiusValue, radiusFollow),
          ),
        ]),
      ],
      layout: [
        SettingsGroup('页面元素', '这些一改就即时生效，关掉等于没装。', [
          SettingsRow({
            title: '隐藏站点装饰图',
            desc: '干掉站点自带的装饰插画（发帖页顶部那条、首页角标等）。',
            control: hideCat,
          }),
          SettingsRow({ title: '倒反天罡：分区改列表', desc: '把方块分区改成横条列表。', control: categoryList }),
          SettingsRow({ title: '倒反天罡：创作改网格', desc: '把长条编辑器改成两列方块。', control: creationGrid }),
          SettingsRow({
            title: '创作快捷入口',
            desc: '在创作栏追加编辑器入口（K3 / K4 / BoxPlay / VOXA / 自定义），官方 MOSS 卡的简介也跟着它走。',
            control: shortcuts,
          }),
        ]),
        SettingsGroup('页眉 / 页脚 / 侧栏', '隐藏或自己改尺寸与底色。', [
          SettingsRow({ title: '隐藏页眉', desc: '藏掉顶部导航。', control: headerHide }),
          textRow('页眉高度', '例如 64px，留空跟随站点。', '例如 64px', () => (theme.header && theme.header.height) || '', v => change('header', 'height', v)),
          textRow('页眉背景', '留空跟随站点。', '留空跟随站点', () => (theme.header && theme.header.bg) || '', v => change('header', 'bg', v)),
          textRow('页眉文字色', '留空跟随站点。', '留空跟随站点', () => (theme.header && theme.header.text) || '', v => change('header', 'text', v)),
          SettingsRow({ title: '隐藏页脚', desc: '藏掉底部版权与友链。', control: footerHide }),
          textRow('页脚背景', '留空跟随站点。', '留空跟随站点', () => (theme.footer && theme.footer.bg) || '', v => change('footer', 'bg', v)),
          textRow('页脚文字色', '留空跟随站点。', '留空跟随站点', () => (theme.footer && theme.footer.text) || '', v => change('footer', 'text', v)),
          textRow('页脚内边距', '例如 16px 24px。', '例如 16px 24px', () => (theme.footer && theme.footer.padding) || '', v => change('footer', 'padding', v)),
          SettingsRow({ title: '隐藏侧栏', desc: '藏掉右侧分区导航。', control: asideHide }),
          textRow('侧栏宽度', '例如 288px。', '例如 288px', () => (theme.aside && theme.aside.width) || '', v => change('aside', 'width', v)),
          textRow('主内容最大宽度', '例如 1280px。', '例如 1280px', () => (theme.main && theme.main.width) || '', v => change('main', 'width', v)),
          SettingsRow({ title: '卡片阴影', desc: '影响卡片、下拉与窗口的层次感。', control: shadowSelect }),
        ]),
      ],
      entry: [
        SettingsGroup('创作入口列表', '拖动行首的把手排序；开关控制显不显示；「改名 / 图标」能换标题、简介和图标。', [
          FullRow(editorListBox),
          FullRow(addBox),
        ]),
      ],
      adv: [
        SettingsGroup('高级：自定义 CSS', '外链图片 url(http…) 与 @import 会被自动去掉。', [
          FullRow(cssArea),
          SettingsRow({ title: '清空', desc: '只清自定义 CSS，其他设置不动。', control: cssClear }),
        ]),
      ],
    }

    const subTabs = [
      { id: 'look', label: '外观' },
      { id: 'color', label: '配色' },
      { id: 'layout', label: '布局' },
      { id: 'entry', label: '创作入口' },
      { id: 'adv', label: '高级' },
    ]
    const subNav = h('nav', { class: 'pc-subnav', attrs: { role: 'tablist', 'aria-label': '站点定制分区' } })
    const subContent = h('div', { class: 'pc-subcontent' })
    const subBtns: Record<string, HTMLButtonElement> = {}
    const subPanels: Record<string, HTMLElement> = {}
    const SUB_KEY = 'pickcat_ui_site_sub'

    function showSub(id: string): void {
      const use = groups[id] ? id : 'look'
      for (const t of subTabs) {
        const b = subBtns[t.id]
        if (b) {
          b.classList.toggle('pc-on', t.id === use)
          b.setAttribute('aria-selected', t.id === use ? 'true' : 'false')
        }
        const p = subPanels[t.id]
        if (p) p.classList.toggle('pc-on', t.id === use)
      }
    }

    for (const t of subTabs) {
      const btn = h(
        'button',
        {
          class: 'pc-subnav-item',
          attrs: { type: 'button', role: 'tab', 'data-subtab': t.id },
          on: {
            click: () => {
              showSub(t.id)
              const bodyEl = wrap.closest ? wrap.closest('.pc-body') : null
              if (bodyEl) (bodyEl as HTMLElement).scrollTop = 0
            },
          },
        },
        t.label,
      ) as HTMLButtonElement
      subBtns[t.id] = btn
      subNav.appendChild(btn)

      const panel = h('div', { class: 'pc-subpage', attrs: { role: 'tabpanel' } }, ...(groups[t.id] || []))
      subPanels[t.id] = panel
      subContent.appendChild(panel)
    }
    showSub('look')
    append(wrap, [h('div', { class: 'pc-sub' }, subNav, subContent)])

    /* ---------- 初始值 ---------- */
    Store.get(KEY_LIST, (res) => {
      logoLightPicker.set(res[K.logoLight] || res[K.logo] || '')
      logoDarkPicker.set(res[K.logoDark] || '')
      ;(logoSplit.querySelector('input') as HTMLInputElement).checked = res[K.logoSplit] === true
      bgPicker.set(res[K.bgUrl] || '', res[K.bgBase64] || '')
      ;(maskSwitch.querySelector('input') as HTMLInputElement).checked = res[K.mask] === true
      ;(hideCat.querySelector('input') as HTMLInputElement).checked = res[K.hideCat] === true
      ;(categoryList.querySelector('input') as HTMLInputElement).checked = res[K.categoryList] === true
      ;(creationGrid.querySelector('input') as HTMLInputElement).checked = res[K.creationGrid] === true
      ;(shortcuts.querySelector('input') as HTMLInputElement).checked = res[K.shortcuts] === true
      paintCursor(res[K.cursor] || 'default')
      cursorPicker.set(res[K.cursorCustom] || '')

      paintTheme(res[K.siteTheme])

      customLinks = Array.isArray(res[K.links]) ? res[K.links] : []
      legacy = res[K.legacy] || {}
      editors = normalizeEditors(res[K.editors])
      paintEditors()

      if (!Host.available()) {
        wrap.insertBefore(
          h('div', { class: 'pc-notice', text: '主程序没就绪：这里的改动会存下来，但要刷新页面才生效。' }),
          wrap.firstChild,
        )
      }
    })

    function normalizeTheme(raw: any): StBlock {
      const t = blankTheme()
      if (!raw || typeof raw !== 'object') return t
      t.colors = Object.assign({}, raw.colors || {})
      t.header = Object.assign({}, raw.header || {})
      t.footer = Object.assign({}, raw.footer || {})
      t.aside = Object.assign({}, raw.aside || {})
      t.main = Object.assign({}, raw.main || {})
      t.card = Object.assign({}, raw.card || {})
      t.css = typeof raw.css === 'string' ? raw.css : ''
      return t
    }

    function normalizeEditors(raw: any): any {
      const e = { order: [] as string[], prefs: {} as Record<string, any>, meta: {} as Record<string, any> }
      if (!raw || typeof raw !== 'object') return e
      if (Array.isArray(raw.order)) e.order = raw.order.filter((k: any) => typeof k === 'string')
      if (raw.prefs && typeof raw.prefs === 'object') e.prefs = raw.prefs
      if (raw.meta && typeof raw.meta === 'object') e.meta = raw.meta
      return e
    }

    function paintCursor(value: string): void {
      cursorSelect.setValue(value || 'default')
    }

    function paintTheme(raw: unknown): void {
      theme = overlay(normalizeTheme(raw), pending)
      refreshFields.forEach(sync => sync())
      headerHide.querySelector('input')!.checked = !!theme.header?.hide
      footerHide.querySelector('input')!.checked = !!theme.footer?.hide
      asideHide.querySelector('input')!.checked = !!theme.aside?.hide
      if (!cssArea.matches(':focus') && cssArea.value !== theme.css) cssArea.value = theme.css || ''
      const rad = theme.colors?.radius || ''
      radiusRange.value = String(parseInt(rad, 10) || (rad ? 0 : 8))
      radiusValue.textContent = rad || '跟随站点'
      shadowSelect.setValue(theme.card?.shadow || '')
    }

    /* ---------- 外部改动同步（旧面板也在写同一批键） ---------- */
    Store.on(KEY_LIST, (ch) => {
      if (K.siteTheme in ch) {
        if (!ch[K.siteTheme]) { clearTimeout(saveTimer); pending = {} }
        paintTheme(ch[K.siteTheme])
      }
      const editing = (picker: ImagePickerHandle) => !!picker.el.querySelector('input:focus')
      if (K.logoSplit in ch) (logoSplit.querySelector('input') as HTMLInputElement).checked = !!ch[K.logoSplit]
      if (K.mask in ch) (maskSwitch.querySelector('input') as HTMLInputElement).checked = !!ch[K.mask]
      if (K.hideCat in ch) (hideCat.querySelector('input') as HTMLInputElement).checked = !!ch[K.hideCat]
      if (K.categoryList in ch) (categoryList.querySelector('input') as HTMLInputElement).checked = !!ch[K.categoryList]
      if (K.creationGrid in ch) (creationGrid.querySelector('input') as HTMLInputElement).checked = !!ch[K.creationGrid]
      if (K.shortcuts in ch) (shortcuts.querySelector('input') as HTMLInputElement).checked = !!ch[K.shortcuts]
      if (K.cursor in ch) paintCursor(ch[K.cursor])
      if (K.cursorCustom in ch && !editing(cursorPicker)) cursorPicker.set(ch[K.cursorCustom] || '')
      if (K.editors in ch || K.links in ch || K.legacy in ch) {
        if (K.links in ch) customLinks = Array.isArray(ch[K.links]) ? ch[K.links] : []
        if (K.legacy in ch) legacy = ch[K.legacy] || {}
        if (K.editors in ch) editors = normalizeEditors(ch[K.editors])
        if (!editorListBox.querySelector('.pc-editor-edit :focus')) paintEditors()
      }
      if (!editing(logoLightPicker) && (K.logoLight in ch || K.logo in ch)) {
        logoLightPicker.set(ch[K.logoLight] || ch[K.logo] || '')
      }
      if (K.logoDark in ch && !editing(logoDarkPicker)) logoDarkPicker.set(ch[K.logoDark] || '')
      if (K.bgUrl in ch || K.bgBase64 in ch) {
        Store.get([K.bgUrl, K.bgBase64], r => {
          if (!left && !editing(bgPicker)) bgPicker.set(r[K.bgUrl] || '', r[K.bgBase64] || '')
        })
      }
    })

    paintAdd()

    return wrap
  }
}
