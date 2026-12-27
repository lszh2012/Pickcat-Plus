/** 输入增强页：自动加后缀（5 个控件 + 后缀词表）。 */
namespace PC {
  interface Suffix {
    text: string
    enabled: boolean
  }

  const K_ON = 'pickcat_enabled'
  const K_LIST = 'pickcat_suffixes_v2'
  const K_MODE = 'pickcat_suffix_mode'
  const K_RANDOM = 'pickcat_random'
  const K_TOAST = 'pickcat_toast_enabled'
  const KEYS = [K_ON, K_LIST, K_MODE, K_RANDOM, K_TOAST]

  export function TypingPage(_ctx: PageCtx): HTMLElement {
    const wrap = h('div')
    let list: Suffix[] = []

    /* ---------- 自动加后缀 ---------- */
    const onSwitch = Switch({ checked: false, onChange: (v) => Store.set({ [K_ON]: v }) })
    const modeSelect = Select({
      value: 'line',
      options: [
        { value: 'line', label: '按行加（换行时）' },
        { value: 'sentence', label: '按句加（标点前）' },
      ],
      onChange: (v) => Store.set({ [K_MODE]: v }),
    })
    const randomSwitch = Switch({ checked: false, onChange: (v) => Store.set({ [K_RANDOM]: v }) })
    const toastSwitch = Switch({ checked: true, onChange: (v) => Store.set({ [K_TOAST]: v }) })

    /* ---------- 词表 ---------- */
    const listBox = h('div', { class: 'pc-suffix-list' })
    const addInput = Input({ placeholder: '输入新词，例如：喵' })
    addInput.maxLength = 12
    const addBtn = Button({
      label: '添加',
      variant: 'primary',
      onClick: () => {
        const text = (addInput.value || '').trim()
        if (!text) return
        if (list.length >= 12) return
        if (list.some((s) => s.text === text)) {
          addInput.value = ''
          return
        }
        list.push({ text, enabled: true })
        addInput.value = ''
        saveList()
        paintList()
      },
    })
    addInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) addBtn.click()
    })

    function saveList(): void {
      Store.set({ [K_LIST]: list })
    }

    function paintList(): void {
      addBtn.disabled = list.length >= 12
      clear(listBox)
      if (!list.length) {
        listBox.appendChild(h('div', { class: 'pc-suffix-empty', text: '还没有词，加一个试试。' }))
        return
      }
      list.forEach((item, index) => {
        const row = h(
          'div',
          { class: 'pc-suffix-row' },
          h('span', { class: 'pc-suffix-text', text: item.text }),
          h(
            'span',
            { class: 'pc-suffix-ops' },
            Switch({
              checked: item.enabled,
              onChange: (v) => {
                item.enabled = v
                saveList()
              },
            }),
            Button({
              label: '删除',
              variant: 'ghost',
              onClick: () => {
                list.splice(index, 1)
                saveList()
                paintList()
              },
            }),
          ),
        )
        listBox.appendChild(row)
      })
    }

    /* ---------- 装配 ---------- */
    append(wrap, [
      SettingsGroup('自动加后缀', '在输入框里按行或按句补一个词，默认关闭。', [
        SettingsRow({
          title: '启用自动加后缀',
          desc: '打开后才会在你打字时补词。',
          control: onSwitch,
        }),
        SettingsRow({
          title: '加后缀模式',
          desc: '按行加会在换行时补，按句加会在中文标点前补。',
          control: modeSelect,
        }),
        SettingsRow({
          title: '随机挑一个',
          desc: '词表里有多个词时，每次随机取一个。关闭后按顺序轮换。',
          control: randomSwitch,
        }),
        SettingsRow({
          title: '右下角提示',
          desc: '补词时在右下角浮一条提示，关掉就安静补。',
          control: toastSwitch,
        }),
      ]),
      SettingsGroup('词表', '最多添加 12 个词，每个最多 12 字。已有长词和超出数量的旧词会保留。', [
        FullRow(listBox),
        FullRow(h('div', { class: 'pc-suffix-add' }, addInput, addBtn)),
      ]),
    ])
    function sync(values: Record<string, any>): void {
      if (K_ON in values) onSwitch.querySelector('input')!.checked = values[K_ON] === true
      if (K_RANDOM in values) randomSwitch.querySelector('input')!.checked = values[K_RANDOM] === true
      if (K_TOAST in values) toastSwitch.querySelector('input')!.checked = values[K_TOAST] !== false
      if (K_MODE in values) modeSelect.setValue(values[K_MODE] === 'sentence' ? 'sentence' : 'line')
      if (K_LIST in values) {
        // 只限制新词。旧版允许更长的词和超过 12 项的列表，空数组表示用户已全部删除。
        const raw = values[K_LIST]
        list = Array.isArray(raw)
          ? raw.filter(s => s && typeof s.text === 'string').map(s => ({ ...s, enabled: s.enabled !== false }))
          : [{ text: '喵', enabled: true }]
        paintList()
      }
    }
    Store.get(KEYS, res => sync({ [K_LIST]: undefined, ...res }))
    Store.on(KEYS, sync)
    return wrap
  }
}
