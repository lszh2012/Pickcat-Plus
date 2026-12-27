/** 存储读写：面板与 content.js 共用同一批键，面板只做「读写 + 订阅」，
 *  具体生效由 content.js 自己的 storage.onChanged 监听完成。 */
namespace PC {
  export const hasChrome = (): boolean =>
    typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local

  // 分区重建/关闭时统一释放存储订阅、外部菜单和待提交编辑。
  const disposers = new Set<() => void>()
  export function onLeave(fn: () => void): void { disposers.add(fn) }
  export function leavePage(): void {
    for (const dispose of disposers) dispose()
    disposers.clear()
  }

  export const Store = {
    get(keys: string[], done: (res: Record<string, any>) => void): void {
      if (!hasChrome()) return done({})
      try {
        chrome.storage.local.get(keys, (res) => done(res || {}))
      } catch (e) {
        done({})
      }
    },
    set(obj: Record<string, any>): void {
      if (!hasChrome()) return
      try {
        chrome.storage.local.set(obj)
      } catch (e) {
        /* 存不下就算了 */
      }
    },
    on(keys: string[], cb: (changed: Record<string, any>) => void): void {
      if (!hasChrome() || !chrome.storage.onChanged) return
      const listener = (changes: Record<string, { newValue?: any }>, area: string): void => {
        if (area !== 'local') return
        const hit: Record<string, any> = {}
        for (const k of keys) if (changes[k]) hit[k] = changes[k].newValue
        if (Object.keys(hit).length) cb(hit)
      }
      chrome.storage.onChanged.addListener(listener)
      onLeave(() => chrome.storage.onChanged.removeListener(listener))
    },
  }

  /** 宿主桥：content.js 提供的「写存储 + 立刻重新应用」。
   *  背景、指针、隐藏大猫这些必须调 applyXxx() 才会即时生效，光写存储要等刷新。
   *  桥不在（预览页、或 content.js 没起来）就退回纯写存储。 */
  export const Host = {
    available(): boolean {
      return !!(window as any).__pickcatHost
    },
    apply(patch: Record<string, any>, done?: () => void): void {
      const h = (window as any).__pickcatHost
      if (h && typeof h.apply === 'function') {
        try {
          h.apply(patch, done)
          return
        } catch (e) {
          /* 落到下面的纯存储写入 */
        }
      }
      Store.set(patch)
      if (done) done()
    },
    openAssistant(tab: 'chat' | 'usage'): void {
      this.call('openAssistant', tab)
    },
    /** PickScribe 开放接口的连接状态（只读快照）。 */
    linkStatus(): Record<string, any> | null {
      const h = (window as any).__pickcatHost
      if (h && typeof h.linkStatus === 'function') {
        try {
          return h.linkStatus()
        } catch (e) {
          return null
        }
      }
      return null
    },
    /** 写 AI 配置并立刻应用（content.js 的 aiApplyCfg 会落盘 + 重挂角色）。 */
    setAiCfg(patch: Record<string, any>): void {
      const h = (window as any).__pickcatHost
      if (h && typeof h.setAiCfg === 'function') {
        try {
          h.setAiCfg(patch)
          return
        } catch (e) {
          /* 落到纯存储写入 */
        }
      }
      Store.set({ pickcat_ai_cfg: patch })
    },
    resetAll(done?: () => void): void {
      const h = (window as any).__pickcatHost
      if (h && typeof h.resetAll === 'function') {
        try {
          h.resetAll(done)
          return
        } catch (e) {
          /* 忽略 */
        }
      }
      if (done) done()
    },
    checkUpdate(done: (r: { latest: string; current: string; newer: boolean } | null) => void): void {
      const h = (window as any).__pickcatHost
      if (h && typeof h.checkUpdate === 'function') {
        try {
          const p = h.checkUpdate()
          if (p && typeof p.then === 'function') p.then(done, () => done(null))
          else done(null)
          return
        } catch (e) {
          /* 忽略 */
        }
      }
      done(null)
    },
    linkAction(name: string): void {
      this.call('linkAction', name)
    },
    /** 切换站点明暗（带扩散动画，走 content script 那边的实现）。 */
    toggleSiteTheme(): void {
      this.call('toggleSiteTheme')
    },
    /** 统一调桥上的无返回值方法。 */
    call(name: string, arg?: unknown): void {
      const h = (window as any).__pickcatHost
      if (!h || typeof h[name] !== 'function') return
      try {
        h[name](arg)
      } catch (e) {
        /* 忽略 */
      }
    },
  }
}
