/** 构建时由 tools/build-panel.mjs 前置注入的样式字符串。 */
declare const __PC_CSS: string

/** 扩展环境的最小 chrome 声明：只用到 storage 与 runtime.getManifest。 */
declare const chrome: {
  storage: {
    local: {
      get: (keys: string[], cb: (res: Record<string, any>) => void) => void
      set: (items: Record<string, any>) => void
    }
    onChanged: {
      removeListener: (cb: (changes: Record<string, { newValue?: any; oldValue?: any }>, area: string) => void) => void
      addListener: (
        cb: (changes: Record<string, { newValue?: any; oldValue?: any }>, area: string) => void,
      ) => void
    }
  }
  runtime: { getManifest: () => { version: string; version_name?: string } }
}
