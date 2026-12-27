namespace PC {
  /* ---------------- AI 助手 ---------------- */

  interface AiCfgView {
    enabled?: boolean
    petOn?: boolean
    editor?: boolean
    model?: string
    modelCustom?: string
    base?: string
    key?: string
    autosum?: boolean
    sumcache?: boolean
    preferPeer?: boolean
    systemPrompt?: string
    sumPrompt?: string
    petPick?: string
    petImg?: string
    petSize?: number
    petOpacity?: number
    petSide?: string
    petMirror?: string
  }

  const AI_MODELS: Opt[] = [
    { value: 'deepseek-chat', label: 'deepseek-chat（便宜，日常够用）' },
    { value: 'deepseek-reasoner', label: 'deepseek-reasoner（会先想，慢）' },
    { value: 'moonshot-v1-8k', label: 'moonshot-v1-8k' },
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini' },
  ]

  const PET_CHOICES = ['icons/bcm1.png', 'icons/bcm2.png', 'icons/bcm_small1.png', 'icons/bcm_small2.png']

  /** 扩展内资源要转成 chrome-extension:// 绝对地址，否则会被解析到站点 origin 上 404 */
  function assetUrl(p: string): string {
    try {
      const c = (window as unknown as { chrome?: { runtime?: { getURL?: (s: string) => string } } }).chrome
      if (c && c.runtime && typeof c.runtime.getURL === 'function') return c.runtime.getURL(p)
    } catch (e) {
      /* 预览页没有 chrome */
    }
    return p
  }

  export function AiPage(ctx: PageCtx): HTMLElement {
    const box = h('div', {})
    let cfg: AiCfgView = {}
    let keyEditing = false
    let edits: Partial<AiCfgView> = {}
    let saving = 0

    function flush(): void {
      clearTimeout(saving)
      saving = 0
      const next = edits
      edits = {}
      if (Object.keys(next).length) patch(next)
    }
    function edit(value: Partial<AiCfgView>): void {
      edits = { ...edits, ...value }
      clearTimeout(saving)
      saving = window.setTimeout(flush, 260)
    }
    onLeave(flush)

    const sourceNote = h('div', { class: 'pc-hint' })
    function syncSource(): void {
      const peer = Host.linkStatus()
      const preferPeer = cfg.preferPeer !== false
      for (const btn of box.querySelectorAll('#aiSrcSeg .seg-btn')) {
        const on = btn.getAttribute('data-src') === (preferPeer ? 'peer' : 'self')
        btn.classList.toggle('on', on)
        btn.setAttribute('aria-pressed', String(on))
      }
      sourceNote.textContent = !preferPeer ? '只读取当前页面的正文。'
        : peer?.ready && peer.actions?.includes('post.context') && peer.permissions?.readPost !== false
          ? '已连接 PickScribe。优先读取 Markdown，读取失败时使用当前页面。'
          : 'PickScribe 暂时无法提供正文，将直接读取当前页面。'
    }
    redrawLink = syncSource
    onLeave(() => { redrawLink = undefined })

    const keyNote = h('div', { class: 'pc-hint' })
    const tail = h('div', {})

    function patch(p: Partial<AiCfgView>): void {
      if (saving) flush()
      cfg = Object.assign({}, cfg, p)
      if (Host.available()) Host.setAiCfg(p)
      else Store.set({ pickcat_ai_cfg: cfg })
    }

    function paintKey(): void {
      clear(tail)
      const hasKey = !!(cfg.key && String(cfg.key).trim())
      if (hasKey && !keyEditing) {
        keyNote.textContent = 'Key 已保存在本机，仅用于你配置的接口。'
        let armedUntil = 0
        const clearKey = Button({
          label: '清除 Key',
          variant: 'ghost',
          onClick: () => {
            if (Date.now() >= armedUntil) {
              armedUntil = Date.now() + 5000
              clearKey.textContent = '确认清除'
              window.setTimeout(() => { clearKey.textContent = '清除 Key' }, 5000)
              return
            }
            patch({ key: '' })
            paintKey()
          },
        })
        tail.append(
          Button({
            label: '换一个 Key',
            variant: 'ghost',
            onClick: () => {
              keyEditing = true
              paintKey()
            },
          }),
          clearKey
        )
        return
      }
      keyNote.textContent = hasKey ? '粘贴新的 Key 覆盖旧的。' : '没填 Key：角色能点开，但发消息会提示先配置。'
      const input = Input({ value: '', placeholder: 'sk-...' })
      ;(<HTMLInputElement>input).setAttribute('type', 'password')
      tail.appendChild(
        h(
          'div',
          { class: 'pc-field' },
          input,
          Button({
            label: '保存',
            variant: 'primary',
            onClick: () => {
              const v = (<HTMLInputElement>input).value.trim()
              if (!v) {
                keyNote.textContent = '空的，没保存。'
                return
              }
              keyEditing = false
              patch({ key: v })
              paintKey()
              keyNote.textContent = 'Key 已保存。'
            },
          }),
          Button({
            label: '取消',
            variant: 'ghost',
            onClick: () => {
              keyEditing = false
              paintKey()
            },
          })
        )
      )
    }

    function paintPets(): HTMLElement {
      const grid = h('div', { class: 'pc-pets' })
      const cur = cfg.petImg || cfg.petPick || PET_CHOICES[0]
      for (const src of PET_CHOICES) {
        const on = cur === src && !cfg.petImg
        grid.appendChild(
          h(
            'button',
            {
              class: 'pc-pet' + (on ? ' pc-on' : ''),
              attrs: { type: 'button' },
              on: {
                click: () => {
                  patch({ petPick: src, petImg: '' })
                  paint()
                },
              },
            },
            h('img', { attrs: { src: assetUrl(src), alt: '' } })
          )
        )
      }
      if (cfg.petImg) {
        grid.appendChild(
          h(
            'button',
            { class: 'pc-pet pc-on', attrs: { type: 'button' } },
            h('img', { attrs: { src: cfg.petImg, alt: '' } })
          )
        )
      }

      const file = h('input', { class: 'pc-file', attrs: { type: 'file', accept: 'image/*' } })
      file.addEventListener('change', () => {
        const f = (file as HTMLInputElement).files && (file as HTMLInputElement).files![0]
        if (!f) return
        const reader = new FileReader()
        reader.onload = () => {
          const img = new Image()
          img.onload = () => {
            const max = 512
            const scale = Math.min(1, max / Math.max(img.width, img.height))
            const cv = document.createElement('canvas')
            cv.width = Math.round(img.width * scale)
            cv.height = Math.round(img.height * scale)
            const g = cv.getContext('2d')
            if (g) {
              g.drawImage(img, 0, 0, cv.width, cv.height)
              patch({ petImg: cv.toDataURL('image/png') })
              paint()
            }
          }
          img.src = String(reader.result || '')
        }
        reader.readAsDataURL(f)
      })

      return h(
        'div',
        {},
        grid,
        h(
          'div',
          { class: 'pc-field' },
          Button({ label: '上传自定义图片', variant: 'ghost', onClick: () => file.click() }),
          Button({
            label: '用回内置形象',
            variant: 'ghost',
            disabled: !cfg.petImg,
            onClick: () => {
              patch({ petImg: '' })
              paint()
            },
          }),
          file
        )
      )
    }

    function paint(): void {
      clear(box)

      const enabled = Switch({ checked: !!cfg.enabled, onChange: (v) => patch({ enabled: v }) })
      const petOn = Switch({ checked: cfg.petOn !== false, onChange: (v) => patch({ petOn: v }) })
      const editor = Switch({ checked: !!cfg.editor, onChange: (v) => patch({ editor: v }) })
      const autosum = Switch({ checked: !!cfg.autosum, onChange: (v) => patch({ autosum: v }) })
      const sumcache = Switch({ checked: cfg.sumcache !== false, onChange: (v) => patch({ sumcache: v }) })

      const seg = h('div', { class: 'seg', attrs: { id: 'aiSrcSeg' } })
      const cur = cfg.preferPeer === false ? 'self' : 'peer'
      const srcOpts: { v: string; t: string }[] = [
        { v: 'peer', t: '优先 PickScribe' },
        { v: 'self', t: '只用本扩展' },
      ]
      for (const o of srcOpts) {
        seg.appendChild(
          h('button', {
            class: 'seg-btn' + (o.v === cur ? ' on' : ''),
            attrs: { type: 'button', 'data-src': o.v },
            text: o.t,
            on: {
              click: () => {
                patch({ preferPeer: o.v === 'peer' })
                syncSource()
              },
            },
          })
        )
      }

      clear(tail)
      paintKey()

      const sideSel = Select({
        options: [
          { value: 'auto', label: '跟随拖动的位置' },
          { value: 'left', label: '永远左边' },
          { value: 'right', label: '永远右边' },
        ],
        value: cfg.petSide || 'auto',
        onChange: (v) => patch({ petSide: v }),
      })
      const mirrorSel = Select({
        options: [
          { value: 'auto', label: '自动（贴左边就翻）' },
          { value: 'on', label: '总是翻转' },
          { value: 'off', label: '从不翻转' },
        ],
        value: cfg.petMirror || 'auto',
        onChange: (v) => patch({ petMirror: v }),
      })

      append(box, [
        SettingsGroup('AI 助手', '聊天与写作共用一个抽屉。用量按本机日期汇总，可按功能或模型查看。', [
          FullRow(h('div', { class: 'pc-btn-row' },
            Button({ label: '打开助手', variant: 'ghost', onClick: () => Host.openAssistant('chat') }),
            Button({ label: '查看用量', variant: 'ghost', onClick: () => Host.openAssistant('usage') })
          )),
          SettingsRow({ title: '启用 AI 助手', desc: '关掉后角色消失，聊天与总结都停用。', control: enabled }),
          SettingsRow({ title: '显示角色', desc: '点击角色打开聊天。隐藏后仍可从这里打开助手。', control: petOn }),
          SettingsRow({
            title: '编辑器选区辅助',
            desc: '在帖子编辑器里选中文字，弹出润色/纠错的浮条。',
            control: editor,
          }),
        ]),
        SettingsGroup('角色外观', '选一个形象，或者自己传一张带透明背景的 PNG。', [
          SettingsRow({ title: '形象', desc: '四个内置形象，点一下即换。', control: [] }),
          FullRow(paintPets()),
          SettingsRow({
            title: '大小',
            desc: '高度，60–260 像素。',
            control: Slider({
              min: 60,
              max: 260,
              value: Number(cfg.petSize) || 138,
              suffix: 'px',
              onInput: (v) => patch({ petSize: v }),
            }),
          }),
          SettingsRow({
            title: '不透明度',
            desc: '拖太低会看不清，建议 60% 以上。',
            control: Slider({
              min: 20,
              max: 100,
              value: Math.round((Number(cfg.petOpacity) || 1) * 100),
              suffix: '%',
              onInput: (v) => patch({ petOpacity: v / 100 }),
            }),
          }),
          SettingsRow({ title: '方向', desc: '贴哪一边。', control: sideSel }),
          SettingsRow({ title: '镜像', desc: '贴左边时是否水平翻转。', control: mirrorSel }),
        ]),
        SettingsGroup('连接', 'API Key 保存在本机，随请求发送给你配置的接口。', [
          SettingsRow({ title: 'API Key', desc: '请先确认下方的接口地址。', bottom: keyNote, control: [] }),
          FullRow(tail),
          SettingsRow({
            title: '模型',
            desc: '从列表里选，或者直接在下面手填模型名。',
            control: Select({
              options: AI_MODELS,
              value: AI_MODELS.filter((m) => m.value === (cfg.model || 'deepseek-chat'))[0]
                ? cfg.model || 'deepseek-chat'
                : 'deepseek-chat',
              onChange: (v) => patch({ model: v }),
            }),
          }),
          SettingsRow({
            title: '自定义模型名',
            desc: '填写后优先使用该模型，例如 qwen-plus。',
            control: Input({
              value: cfg.modelCustom || '',
              placeholder: '留空就用上面的',
              onInput: (v) => edit({ modelCustom: v }),
            }),
          }),
          SettingsRow({
            title: '接口地址',
            desc: 'OpenAI 兼容的 /chat/completions 完整地址。',
            control: Input({
              value: cfg.base || '',
              placeholder: 'https://api.deepseek.com/chat/completions',
              onInput: (v) => edit({ base: v }),
            }),
          }),
        ]),
        SettingsGroup('总结', '进帖子时自动读正文并总结。', [
          SettingsRow({ title: '进帖自动总结', desc: '进入帖子后自动总结，可能消耗 token。', control: autosum }),
          SettingsRow({
            title: '保存总结',
            desc: '自动总结时优先使用本机已保存的结果。',
            control: sumcache,
          }),
          SettingsRow({
            title: '正文从哪来',
            bottom: sourceNote,
            control: seg,
          }),
        ]),
        SettingsGroup('提示词', '留空使用内置提示词，输入后自动保存。', [
          SettingsRow({ title: '系统提示词', desc: '决定聊天的语气和边界。', control: [] }),
          FullRow(
            h('textarea', {
              class: 'pc-textarea',
              attrs: { rows: '4', placeholder: '留空 = 内置' },
              on: { input: (e: Event) => edit({ systemPrompt: (e.target as HTMLTextAreaElement).value }) },
            })
          ),
          SettingsRow({ title: '总结提示词', desc: '可以用 {content} 占位正文。', control: [] }),
          FullRow(
            h('textarea', {
              class: 'pc-textarea',
              attrs: { rows: '3', placeholder: '留空 = 内置' },
              on: { input: (e: Event) => edit({ sumPrompt: (e.target as HTMLTextAreaElement).value }) },
            })
          ),
          FullRow(
            h(
              'div',
              { class: 'pc-btn-row' },
              Button({
                label: '恢复默认提示词',
                variant: 'ghost',
                onClick: () => {
                  patch({ systemPrompt: '', sumPrompt: '' })
                  paint()
                },
              }),
              Button({
                label: '清空总结缓存',
                variant: 'ghost',
                onClick: () => Host.call('clearSummaryCache'),
              })
            )
          ),
        ]),
      ])

      const areas = box.querySelectorAll('.pc-textarea')
      if (areas[0]) (<HTMLTextAreaElement>areas[0]).value = cfg.systemPrompt || ''
      if (areas[1]) (<HTMLTextAreaElement>areas[1]).value = cfg.sumPrompt || ''
      syncSource()
    }

    function load(): void {
      Store.get(['pickcat_ai_cfg'], (res) => {
        const raw = (res as Record<string, unknown>).pickcat_ai_cfg
        cfg = (raw && typeof raw === 'object' ? raw : {}) as AiCfgView
        paint()
      })
    }

    load()
    Store.on(['pickcat_ai_cfg'], (ch) => {
      cfg = ch.pickcat_ai_cfg || {}
      syncSource()
      const root = box.getRootNode() as ShadowRoot
      if (!box.isConnected || keyEditing || saving || box.contains(root.activeElement)) return
      paint()
    })

    return box
  }

  /* ---------------- 联动 ---------------- */

  let redrawLink: (() => void) | undefined
  export function refreshLink(): void { redrawLink?.() }

  interface LinkStatus {
    message?: string
    confirming?: boolean
    ready?: boolean
    version?: string
    page?: string
    permissions?: Record<string, boolean>
    actions?: string[]
  }

  export function LinkPage(ctx: PageCtx): HTMLElement {
    const box = h('div', {})
    const kv = h('div', { class: 'pc-kv' })
    const note = h('div', { class: 'pc-hint' })
    let st: LinkStatus | null = null

    function row(k: string, v: string): HTMLElement {
      return h(
        'div',
        { class: 'pc-kv-row' },
        h('span', { class: 'pc-kv-k' }, k),
        h('span', { class: 'pc-kv-v' }, v)
      )
    }

    function render(): void {
      clear(kv)
      const ready = !!(st && st.ready)
      btnWrite.textContent = st?.confirming ? '确认写入' : '写进编辑器'
      btnSum.disabled = !ready || st?.page !== 'post'
      kv.appendChild(row('PickScribe', ready ? '已连上 v' + ((st && st.version) || '?') : '没检测到'))
      if (ready && st) {
        const perms = st.permissions || {}
        kv.appendChild(row('读正文', perms.readPost ? '允许' : '未授权'))
        kv.appendChild(row('读编辑器', perms.readEditor ? '允许' : '未授权'))
        kv.appendChild(row('写编辑器', perms.writeEditor ? '允许' : '默认关闭'))
        kv.appendChild(row('用它的 AI 额度', perms.aiQuota ? '允许' : '默认关闭'))
        kv.appendChild(row('当前页面', st.page || '未知'))
        note.textContent = st.message || '可在 AI 助手中选择正文来源。'
      } else {
        note.textContent = '装 PickScribe 后刷新页面，它会广播 hello，这边就自动连上。'
      }
    }

    const btnPost = Button({
      label: '读当前帖子',
      variant: 'ghost',
      onClick: () => Host.linkAction('post.context'),
    })
    const btnRead = Button({
      label: '读编辑器',
      variant: 'ghost',
      onClick: () => Host.linkAction('editor.read'),
    })
    const btnWrite = Button({
      label: '写进编辑器',
      variant: 'ghost',
      onClick: () => Host.linkAction('editor.write'),
    })
    const btnSum = Button({
      label: '让它总结',
      variant: 'ghost',
      onClick: () => Host.linkAction('post.summarize'),
    })

    function load(): void {
      st = Host.available() ? ((Host.linkStatus() || null) as LinkStatus) : null
      render()
    }

    box.appendChild(
      SettingsGroup(
        'PickScribe 开放接口',
        '通过页面消息请求 PickScribe 读写正文。写入前会显示内容预览，需要再次确认。',
        [
          FullRow(kv),
          FullRow(note),
          FullRow(
            h(
              'div',
              { class: 'pc-btn-row' },
              btnPost,
              btnRead,
              btnWrite,
              btnSum,
              Button({ label: '重新检测', variant: 'primary', onClick: () => load() })
            )
          ),
        ]
      )
    )

    redrawLink = load
    onLeave(() => { redrawLink = undefined })
    load()
    return box
  }
}
