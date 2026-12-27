/** 面板入口：挂载 Shadow DOM、注入样式、装配 Shell 与各页。 */
namespace PC {
  const HOST_ID = 'pickcat-panel-host'
  const CFG_KEY = 'pickcat_ui_cfg'

  export interface MountOpts {
    dark?: boolean
    version?: string
    channel?: string
    cfg?: UiCfg
    onClose?: () => void
  }

  export interface PanelHandle {
    open: () => void
    close: () => void
    isOpen: () => boolean
    go: (tabId: string) => void
    host: HTMLElement
    cfg: UiCfg
  }

  const hasChrome = (): boolean =>
    typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local

  export const readCfg = (done: (cfg: UiCfg) => void): void => {
    if (!hasChrome()) return done(UI_DEFAULT)
    try {
      chrome.storage.local.get([CFG_KEY], (res) => done(normalizeUiCfg(res && res[CFG_KEY])))
    } catch (e) {
      done(UI_DEFAULT)
    }
  }

  const saveCfg = (cfg: UiCfg): void => {
    if (!hasChrome()) return
    try {
      chrome.storage.local.set({ [CFG_KEY]: cfg } as any)
    } catch (e) {
      /* 存不下就算了，至少本次会话生效 */
    }
  }

  const siteIsDark = (): boolean => {
    const host = (window as any).__pickcatHost
    if (host?.isDarkMode) return host.isDarkMode()
    const root = document.documentElement
    const body = document.body
    /* 站点是显式给了 light/dark 类，就必须以它为准；
       只判 dark 不看 light 的话，系统深色 + 站点亮色会误判成深色。 */
    if (root && root.classList.contains('dark')) return true
    if (root && root.classList.contains('light')) return false
    if (body && body.classList.contains('dark')) return true
    if (body && body.classList.contains('light')) return false
    const attr = (root && root.getAttribute('data-theme')) || ''
    if (attr === 'dark') return true
    if (attr === 'light') return false
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
  }

  const versionInfo = (): { version: string; channel: string } => {
    try {
      const m = chrome.runtime.getManifest()
      return { version: m.version, channel: (m as any).version_name || '' }
    } catch (e) {
      return { version: '0.0.0', channel: '' }
    }
  }

  export function mount(opts?: MountOpts): PanelHandle {
    const o: MountOpts = opts || {}
    let cfg: UiCfg = normalizeUiCfg(o.cfg)

    const old = document.getElementById(HOST_ID)
    if (old && old.parentNode) old.parentNode.removeChild(old)

    const host = <HTMLElement>h('div', { attrs: { id: HOST_ID } })
    const root: ShadowRoot = host.attachShadow
      ? host.attachShadow({ mode: 'open' })
      : ((host as unknown) as ShadowRoot)

    const style = <HTMLStyleElement>h('style')
    style.textContent = typeof __PC_CSS === 'string' ? __PC_CSS : ''
    root.appendChild(style)

    const shellHost = <HTMLElement>h('div', { class: 'pc-root' })
    root.appendChild(shellHost)

    const ctx = {
      get cfg(): UiCfg {
        return cfg
      },
      set: (patch: Partial<UiCfg>): void => {
        cfg = normalizeUiCfg(Object.assign({}, cfg, patch))
        applyTheme(host, cfg, siteIsDark())
        saveCfg(cfg)
      },
    } as PageCtx

    /* 标题栏右侧两个按钮：明暗切换 + 热重载（刷新页面） */
    const themeBtn = <HTMLButtonElement>h('button', {
      class: 'pc-head-btn',
      attrs: { type: 'button', id: 'pc-head-theme' },
      on: {
        click: () => {
          const host = (window as any).__pickcatHost
          if (host && typeof host.toggleSiteTheme === 'function') {
            try {
              host.toggleSiteTheme()
            } catch (e) {
              /* 忽略 */
            }
            setTimeout(paintThemeBtn, 450)
            return
          }
          /* 本地预览没有主程序：直接翻 <html> 的类 */
          const root = document.documentElement
          if (!root) return
          const dark = root.classList.contains('dark')
          root.classList.toggle('dark', !dark)
          root.classList.toggle('light', dark)
          paintThemeBtn()
        },
      },
    })
    const paintThemeBtn = (): void => {
      const dark = siteIsDark()
      const label = dark ? '切换到亮色模式' : '切换到暗色模式'
      themeBtn.setAttribute('title', label)
      themeBtn.setAttribute('aria-label', label)
      clear(themeBtn)
      themeBtn.appendChild(icon(dark ? 'sun' : 'moon', 18))
    }
    paintThemeBtn()

    const reloadBtn = <HTMLButtonElement>h(
      'button',
      {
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
              location.reload()
            } catch (e) {
              /* 忽略 */
            }
          },
        },
      },
      icon('reload', 18),
    )

    const shell = Shell({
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
        appearance: () => AppearancePage(ctx),
        typing: () => TypingPage(ctx),
        sitetheme: () => SiteThemePage(ctx),
        ai: () => AiPage(ctx),
        link: () => LinkPage(ctx),
        about: () =>
          AboutPage(
            Object.assign({}, ctx, {
              version: o.version || '0.0.0',
              channel: o.channel || '',
            }) as AboutCtx,
          ),
      },
      onClose: () => {
        dispose()
        if (o.onClose) o.onClose()
      },
    })

    shellHost.appendChild(shell.el)
    const parent = document.body || document.documentElement
    if (parent) parent.appendChild(host)
    applyTheme(host, cfg, !!o.dark)

    let frame = 0
    const sync = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0
        if (host.isConnected) applyTheme(host, cfg, siteIsDark())
        paintThemeBtn()
      })
    }
    const observer = new MutationObserver(sync)
    for (const el of [document.documentElement, document.body]) {
      if (el) observer.observe(el, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode'] })
    }
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    system.addEventListener('change', sync)
    // 面板整个存活期间都接收重置，避免下一次调整滑杆时把旧主题又写回去。
    const onCfg = (changes: Record<string, { newValue?: any }>, area: string): void => {
      if (area !== 'local' || !changes[CFG_KEY]) return
      cfg = normalizeUiCfg(changes[CFG_KEY].newValue)
      sync()
    }
    if (hasChrome()) chrome.storage.onChanged.addListener(onCfg)
    const dispose = () => {
      if (hasChrome()) chrome.storage.onChanged.removeListener(onCfg)
      observer.disconnect()
      system.removeEventListener('change', sync)
      cancelAnimationFrame(frame)
    }

    return {
      open: shell.open,
      close: shell.close,
      isOpen: shell.isOpen,
      go: shell.go,
      host: host,
      get cfg(): UiCfg {
        return cfg
      },
    }
  }

  /** 本地预览入口。 */
  export function mountPreview(): PanelHandle {
    const panel = mount({ version: '2.99.3', channel: 'beta' })
    panel.open()
    return panel
  }

  let livePanel: PanelHandle | null = null
  let opening = 0

  /** 扩展内打开：读存储里的外观配置，明暗跟随站点。 */
  export function openPanel(tabId?: string): void {
    if (livePanel?.isOpen()) {
      if (tabId) livePanel.go(tabId)
      return
    }
    const ticket = ++opening
    readCfg((cfg) => {
      if (ticket !== opening) return
      const info = versionInfo()
      const panel = mount({
        dark: siteIsDark(),
        version: info.version,
        channel: info.channel,
        cfg: cfg,
      })
      livePanel = panel
      if (tabId) panel.go(tabId)
      panel.open()
    })
  }

  export function closePanel(): void {
    opening++
    if (livePanel?.isOpen()) livePanel.close()
  }

  export function getPanel(): PanelHandle | null {
    return livePanel
  }
}
