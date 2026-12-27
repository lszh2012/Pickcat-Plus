/** 关于页：BewlyBewly 风格的大 logo + 单卡片（链接 / 数据与调试 / 贡献者）。 */
namespace PC {
  export interface AboutCtx extends PageCtx {
    version: string
    channel: string
  }

  function assetUrl(p: string): string {
    if (/^(https?:|data:)/i.test(p)) return p
    try {
      const c = (window as unknown as { chrome?: { runtime?: { getURL?: (s: string) => string } } }).chrome
      if (c && c.runtime && typeof c.runtime.getURL === 'function') return c.runtime.getURL(p)
    } catch (e) {
      /* 预览页没有 chrome */
    }
    return p
  }

  interface AboutLink {
    label: string
    cls: string
    iconName?: string
    img?: string
    href?: string
  }

  interface AboutContributor {
    name: string
    handle?: string
    desc: string
    avatar: string
  }

  const ABOUT_LINKS: AboutLink[] = [
    { label: 'GitHub', cls: 'is-github', iconName: 'github', href: 'https://github.com/lszh2012/Pickcat-Plus' },
    { label: 'pickcat', cls: 'is-pickcat', img: 'icons/icon.svg' },
    { label: 'gitee', cls: 'is-gitee', iconName: 'gitee' },
    { label: 'moss', cls: 'is-moss', img: 'icons/moss.png' },
    { label: 'Pickcat adds Union', cls: 'is-union', iconName: 'group' },
  ]

  const ABOUT_CONTRIBUTORS: AboutContributor[] = [
    {
      name: 'Grant',
      handle: '@GrantPome',
      desc: 'PickScribe 作者；本扩展的富文本编辑器与联动接口来自他的项目',
      avatar: 'https://pic1.imgdb.cn/i/035LW7qFM75p09lVGbcmqT.png',
    },
    {
      name: 'Helen.S',
      handle: '@Helencpu',
      desc: 'Pickcat Pro 的作者，为此插件贡献了「自定义站点 LOGO」的功能',
      avatar: 'https://pic1.imgdb.cn/i/035LWFgooQg8WAMGp33v4G.png',
    },
    {
      name: 'BewlyBewly',
      desc: '设置面板的视觉参考（亚克力、胶囊导航与关于页布局）',
      avatar: 'https://pic1.imgdb.cn/i/035LW7qDazF1bdfi31on4L.png',
    },
    {
      name: 'MingCute Icon',
      handle: '@Richard9394',
      desc: '设置面板图标（按需内联，MIT / Apache-2.0）',
      avatar: 'https://pic1.imgdb.cn/i/035LW7qPUYAC468Iqk3Jdq.png',
    },
    {
      name: '原664766020',
      desc: 'Pickcat Pro+ 的作者，为此插件贡献了「整站自定义」的功能',
      avatar: 'https://pic1.imgdb.cn/i/035LWLZyfT49QbjwcPbTFS.png',
    },
    {
      name: 'PlanarMods',
      desc: '为 PICKCAT Plus 2.99.1 beta 提供了一份详细的 issue 功能审查，对开发起到了一定的帮助作用',
      avatar: 'https://pic1.imgdb.cn/i/035LWa9ZqcF9fwxSnirwFP.png',
    },
  ]

  export function AboutPage(ctx: AboutCtx): HTMLElement {
    const wrap = h('div', { class: 'pc-about' })
    const ver = ctx.channel.includes(ctx.version) ? ctx.channel : [ctx.version, ctx.channel].filter(Boolean).join(' ')

    /* ---------- 顶部品牌区 ---------- */
    const hero = h(
      'div',
      { class: 'pc-about-hero' },
      h(
        'div',
        { class: 'pc-about-logo' },
        h('img', { class: 'lg-light', attrs: { src: assetUrl('icons/black_logo_about.png'), alt: 'PICKCAT Plus' } }),
        h('img', { class: 'lg-dark', attrs: { src: assetUrl('icons/white_logo_about.png'), alt: 'PICKCAT Plus' } })
      ),
      h('div', { class: 'pc-about-name', text: 'PICKCAT Plus' }),
      h('div', { class: 'pc-about-ver', text: 'v' + ver }),
      h('div', {
        class: 'pc-about-sub',
        text: '社区开发者维护的非官方增强，不是点猫官方出品。',
      })
    )

    /* ---------- 链接：只有 GitHub 可点，其余四个先占位 ---------- */
    const linkGrid = h('div', { class: 'pc-link-grid' })
    for (const link of ABOUT_LINKS) {
      let ico: Element
      if (link.img) {
        ico = h('img', { class: 'pc-link-ico', attrs: { src: assetUrl(link.img), alt: '', 'aria-hidden': 'true' } })
      } else {
        ico = icon(link.iconName || 'about', 18)
        ico.classList.add('pc-link-ico')
      }
      const kids: Child[] = [ico, h('span', { text: link.label })]
      if (link.href) {
        linkGrid.appendChild(
          h('a', { class: 'pc-link-card ' + link.cls, attrs: { href: link.href, target: '_blank', rel: 'noopener' } }, ...kids)
        )
      } else {
        linkGrid.appendChild(
          h('div', { class: 'pc-link-card is-off ' + link.cls, attrs: { title: '链接暂未定，先占个位', 'aria-disabled': 'true' } }, ...kids)
        )
      }
    }
    const linkSec = h(
      'section',
      { class: 'pc-about-sec' },
      h('h3', { class: 'pc-about-h', text: '链接' }),
      linkGrid
    )

    /* ---------- 数据与调试：沿用原来的功能 ---------- */
    const updNote = h('div', { class: 'pc-hint pc-about-note' })
    const resetNote = h('div', { class: 'pc-hint pc-about-note' })
    let resetArmed = false

    const makeBtn = (iconName: string, label: string, onClick: () => void): { btn: HTMLButtonElement; labelEl: HTMLElement } => {
      const labelEl = h('span', { text: label })
      const btn = h(
        'button',
        { class: 'pc-btn pc-about-btn', attrs: { type: 'button' }, on: { click: onClick } },
        icon(iconName, 16),
        labelEl
      ) as HTMLButtonElement
      return { btn, labelEl }
    }

    const upd = makeBtn('check', '检查更新', () => {
      updNote.textContent = '正在检查…'
      Host.checkUpdate((r) => {
        if (!r) {
          updNote.textContent = '主程序还没就绪，稍后再试。'
          return
        }
        const latest = String(r.latest || '')
        const cur = String(r.current || '')
        updNote.textContent =
          !latest ? '检查失败，请稍后重试。' : r.newer ? '有新版本 v' + latest + '（当前 v' + cur + '）' : '已是最新 v' + (cur || ver)
      })
    })

    const reset = makeBtn('reset', '重置所有设置', () => {
      if (!resetArmed) {
        resetArmed = true
        reset.labelEl.textContent = '确定清空？'
        resetNote.textContent = '再点一次就清空全部配置（不含站点账号数据）。'
        setTimeout(() => {
          if (!resetArmed) return
          resetArmed = false
          reset.labelEl.textContent = '重置所有设置'
          resetNote.textContent = ''
        }, 4000)
        return
      }
      resetArmed = false
      reset.labelEl.textContent = '重置所有设置'
      resetNote.textContent = '正在重置…'
      Host.resetAll(() => {
        resetNote.textContent = '已重置，刷新页面后生效。'
      })
    })

    const tour = makeBtn('about', '再看一次新手引导', () => Host.call('replayTour'))

    const devSwitch = Switch({
      checked: false,
      onChange: (on: boolean) => Store.set({ pickcat_dev_mode: on }),
    })
    Store.get(['pickcat_dev_mode'], (res) => {
      const raw = (res as Record<string, unknown>).pickcat_dev_mode
      const input = devSwitch.querySelector('input') as HTMLInputElement | null
      if (input) input.checked = !!raw
    })

    const devRow = h(
      'div',
      { class: 'pc-about-row' },
      h(
        'div',
        { class: 'pc-about-row-l' },
        h('div', { class: 'pc-about-row-title', text: '开发者模式' }),
        h('div', { class: 'pc-about-row-desc', text: '在控制台输出详细信息，排查问题时再开。' })
      ),
      devSwitch
    )

    const dataSec = h(
      'section',
      { class: 'pc-about-sec' },
      h('h3', { class: 'pc-about-h', text: '数据与调试' }),
      h('div', { class: 'pc-about-btns' }, upd.btn, reset.btn, tour.btn),
      updNote,
      resetNote,
      devRow
    )

    /* ---------- 贡献者：一列一个，左头像右贡献 ---------- */
    const contribList = h('div', { class: 'pc-contrib-list' })
    for (const c of ABOUT_CONTRIBUTORS) {
      const nameLine = h('div', { class: 'pc-contrib-name' }, c.name)
      if (c.handle) nameLine.appendChild(h('span', { class: 'pc-contrib-handle', text: c.handle }))
      contribList.appendChild(
        h(
          'div',
          { class: 'pc-contrib' },
          h('img', { class: 'pc-contrib-avatar', attrs: { src: assetUrl(c.avatar), alt: c.name, loading: 'eager' } }),
          h('div', { class: 'pc-contrib-main' }, nameLine, h('div', { class: 'pc-contrib-desc', text: c.desc }))
        )
      )
    }
    const contribSec = h(
      'section',
      { class: 'pc-about-sec' },
      h('h3', { class: 'pc-about-h', text: '贡献者' }),
      contribList
    )

    const card = h('div', { class: 'pc-about-card' }, linkSec, dataSec, contribSec)
    append(wrap, [hero, card])

    return wrap
  }
}
