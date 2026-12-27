/** 外观配置 → CSS 变量。所有视觉可调项都在这里落到宿主元素上。 */
namespace PC {
  export interface UiCfg {
    accent: string
    blur: number
    sat: number
    shadow: 'none' | 'soft' | 'normal' | 'strong'
    radius: number
    font: number
    density: 'compact' | 'normal' | 'comfy'
    noise: number
  }

  export const UI_DEFAULT: UiCfg = {
    accent: '#fa322d',
    blur: 30,
    sat: 125,
    shadow: 'normal',
    radius: 12,
    font: 14.8,
    density: 'normal',
    noise: 3.5,
  }

  export const ACCENT_PRESETS: string[] = [
    '#fa322d',
    '#f46d43',
    '#f59e0b',
    '#eab308',
    '#22c55e',
    '#14b8a6',
    '#06b6d4',
    '#00a1d6',
    '#3b82f6',
    '#6366f1',
    '#8b5cf6',
    '#d946ef',
    '#ec4899',
    '#fb7185',
  ]

  const clamp = (v: unknown, min: number, max: number, def: number): number => {
    const n = typeof v === 'number' ? v : Number(v)
    return isFinite(n) ? Math.min(max, Math.max(min, n)) : def
  }

  export function normalizeUiCfg(raw: unknown): UiCfg {
    const r = (raw || {}) as Partial<UiCfg>
    const accent =
      typeof r.accent === 'string' && /^#[0-9a-f]{3,8}$/i.test(r.accent) ? r.accent : UI_DEFAULT.accent
    const shadow =
      r.shadow === 'none' || r.shadow === 'soft' || r.shadow === 'strong' ? r.shadow : 'normal'
    const density = r.density === 'compact' || r.density === 'comfy' ? r.density : 'normal'

    return {
      accent: accent,
      blur: clamp(r.blur, 0, 30, UI_DEFAULT.blur),
      sat: clamp(r.sat, 100, 200, UI_DEFAULT.sat),
      shadow: shadow,
      radius: clamp(r.radius, 8, 16, UI_DEFAULT.radius),
      font: clamp(r.font, 13, 16, UI_DEFAULT.font),
      density: density,
      noise: clamp(r.noise, 0, 10, UI_DEFAULT.noise),
    }
  }

  const DENSITY: Record<UiCfg['density'], number> = { compact: 0.85, normal: 1, comfy: 1.15 }

  export function applyTheme(host: HTMLElement, cfg: UiCfg, dark: boolean): void {
    const s = host.style
    s.setProperty('--pc-accent', cfg.accent)
    s.setProperty('--pc-blur', cfg.blur + 'px')
    s.setProperty('--pc-sat', cfg.sat + '%')
    s.setProperty('--pc-noise', String(cfg.noise / 100))
    s.setProperty('--pc-radius', cfg.radius + 'px')
    s.setProperty('--pc-radius-half', Math.round(cfg.radius / 2) + 'px')
    s.setProperty('--pc-font', cfg.font + 'px')
    s.setProperty('--pc-density', String(DENSITY[cfg.density]))

    host.classList.toggle('pc-dark', dark)
    host.classList.toggle('pc-shadow-none', cfg.shadow === 'none')
    host.classList.toggle('pc-shadow-soft', cfg.shadow === 'soft')
    host.classList.toggle('pc-shadow-strong', cfg.shadow === 'strong')
  }
}
