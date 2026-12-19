import {
  type ChangeDetails,
  createChange,
  definePrimitive,
  matchesShortcut,
} from '@ui-sdk/core'

type SidebarReason =
  | 'trigger-press'
  | 'keyboard-shortcut'
  | 'rail-press'
  | 'imperative'

type SidebarOptions = {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean, details: ChangeDetails<SidebarReason>) => void
  openMobile?: boolean
  onOpenMobileChange?: (open: boolean, details: ChangeDetails<SidebarReason>) => void
  width?: number
  defaultWidth?: number
  onWidthChange?: (width: number, details: ChangeDetails<SidebarReason>) => void
  minWidth?: number
  maxWidth?: number
  /** Below the mobile breakpoint the sidebar opens as a sheet instead. */
  mobile?: boolean
  /** The shortcut that toggles it, like "mod+b". An empty string turns it off. */
  shortcut?: string
}

type SidebarState = {
  open: boolean
  openMobile: boolean
  width: number
  mobile: boolean
  minWidth: number
  maxWidth: number
  /** The side the Sidebar sits on, which it reports, so the trigger can point the right way. */
  side: 'left' | 'right'
}

type SidebarItem = { value: string; label: string; current: boolean }

/** The cookie that remembers whether the sidebar is open, for the server to read. */
const SIDEBAR_COOKIE = 'sidebar_state'

const ITEM = '[data-sidebar="menu-button"], [data-sidebar="menu-sub-button"]'

// An item's name as people read it: its aria-label, or its text without the
// decorative parts (a logo's letter, an avatar's initials), lines spaced apart.
function nameOf(el: HTMLElement) {
  const label = el.getAttribute('aria-label')
  if (label) return label.trim()
  const words: string[] = []
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement?.closest('[aria-hidden="true"]')) continue
    if (node.textContent?.trim()) words.push(node.textContent.trim())
  }
  return words.join(' ')
}

const sidebar = definePrimitive({
  name: 'sidebar',
  options: {
    open: 'boolean',
    defaultOpen: 'boolean',
    onOpenChange: 'callback',
    openMobile: 'boolean',
    onOpenMobileChange: 'callback',
    width: 'number',
    defaultWidth: 'number',
    onWidthChange: 'callback',
    minWidth: 'number',
    maxWidth: 'number',
    mobile: 'boolean',
    shortcut: 'string',
  },
  controlled: ['open', 'openMobile', 'width'],
  state: (options: SidebarOptions): SidebarState => ({
    open: options.open ?? options.defaultOpen ?? true,
    openMobile: options.openMobile ?? false,
    width: options.width ?? options.defaultWidth ?? 256,
    side: 'left',
    mobile: options.mobile ?? false,
    minWidth: options.minWidth ?? 200,
    maxWidth: Math.max(options.minWidth ?? 200, options.maxWidth ?? 420),
  }),
  sync: (options) => ({
    mobile: options.mobile ?? false,
    minWidth: options.minWidth ?? 200,
    maxWidth: Math.max(options.minWidth ?? 200, options.maxWidth ?? 420),
    ...(options.open === undefined ? {} : { open: options.open }),
    ...(options.openMobile === undefined ? {} : { openMobile: options.openMobile }),
    ...(options.width === undefined ? {} : { width: options.width }),
  }),
  api: (context) => {
    const change = createChange(context)
    let root: HTMLElement | null = null

    const limits = () => {
      const { minWidth, maxWidth } = context.store.get()
      return { min: minWidth, max: maxWidth }
    }
    const clamp = (width: number) => {
      const { min, max } = limits()
      return Math.round(Math.min(max, Math.max(min, width)))
    }
    const setOpen = (open: boolean, reason: SidebarReason = 'imperative', event?: Event) =>
      change('open', open, { reason, event })
    const setOpenMobile = (open: boolean, reason: SidebarReason = 'imperative', event?: Event) =>
      change('openMobile', open, { reason, event })
    const setWidth = (width: number, reason: SidebarReason = 'imperative', event?: Event) =>
      change('width', clamp(width), { reason, event })
    const toggle = (reason: SidebarReason = 'imperative', event?: Event) => {
      const state = context.store.get()
      return state.mobile
        ? setOpenMobile(!state.openMobile, reason, event)
        : setOpen(!state.open, reason, event)
    }

    const items = (): SidebarItem[] =>
      root
        ? [...root.querySelectorAll<HTMLElement>(ITEM)].map((el) => {
            const label = nameOf(el)
            return { value: label, label, current: el.getAttribute('aria-current') === 'page' }
          })
        : []

    return {
      setOpen,
      setOpenMobile,
      /** Called by the Sidebar part; not an agent action. */
      setSide(side: 'left' | 'right') {
        if (context.store.get().side !== side) context.store.set({ side })
      },
      setWidth,
      toggle,
      /** Opens a section by its label, as if someone pressed it. */
      navigate(label: string) {
        const name = label.trim().toLowerCase()
        const all = root ? [...root.querySelectorAll<HTMLElement>(ITEM)] : []
        const named = all.map((el) => ({ el, name: nameOf(el).toLowerCase() }))
        const target = (
          named.find((item) => item.name === name) ?? named.find((item) => item.name.startsWith(name))
        )?.el
        if (!target) {
          const names = [...new Set(named.map((item) => item.name).filter(Boolean))]
          throw new Error(`No item named "${label}" in this sidebar. Its items: ${names.join(', ')}.`)
        }
        // An item in a closed submenu: open the submenu first, so people see where they went.
        const trigger = target
          .closest('.c-sidebar-collapsible')
          ?.querySelector<HTMLElement>('[data-sidebar="menu-button"][aria-expanded="false"]')
        trigger?.click()
        target.click()
        return true
      },
      items,
      bindRoot(el: HTMLElement) {
        root = el
        const onKey = (event: KeyboardEvent) => {
          const shortcut = context.options().shortcut ?? 'mod+b'
          if (!shortcut || event.defaultPrevented || !matchesShortcut(event, shortcut)) return
          event.preventDefault()
          toggle('keyboard-shortcut', event)
        }
        window.addEventListener('keydown', onKey)
        return () => {
          window.removeEventListener('keydown', onKey)
          if (root === el) root = null
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      state: (state) => ({
        open: state.open,
        openMobile: state.openMobile,
        width: state.width,
      }),
      // shadcn's slot names: the provider's element is the wrapper, the panel is the sidebar.
      attrs: (state) => ({
        'data-slot': 'sidebar-wrapper',
        'data-state': state.open ? 'expanded' : 'collapsed',
        'data-mobile': state.mobile ? '' : undefined,
        style: `--sidebar-width: ${state.width}px`,
      }),
      bind: (el, { api }) => api.bindRoot(el),
    }),
    panel: slot({
      attrs: (state) => ({
        'data-slot': 'sidebar',
        'data-state': state.open ? 'expanded' : 'collapsed',
      }),
    }),
    trigger: slot({
      role: 'button',
      focus: 'native',
      press: ({ api }) => {
        api.toggle('trigger-press')
      },
      attrs: (state) => ({
        type: 'button',
        'aria-expanded': String(state.mobile ? state.openMobile : state.open),
        'data-sidebar': 'trigger',
        'data-side': state.side,
      }),
    }),
    // Like shadcn's: a click folds or unfolds it. It stays out of the tab order,
    // since the trigger and mod+B already do the same from the keyboard.
    rail: slot({
      role: 'button',
      focus: 'native',
      press: ({ api }) => {
        api.toggle('rail-press')
      },
      attrs: () => ({
        type: 'button',
        tabindex: '-1',
        'data-sidebar': 'rail',
      }),
    }),
  }),
  agent: {
    actions: ['setOpen', 'toggle', 'navigate'],
    items: (api) => api.items(),
  },
})

export type { SidebarItem, SidebarOptions, SidebarReason, SidebarState }
export { SIDEBAR_COOKIE, sidebar }
