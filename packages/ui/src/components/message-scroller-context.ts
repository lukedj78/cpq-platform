'use client'

// The scroll state a Message Scroller's parts share (message-scroller.tsx), and shadcn's hooks that read and scroll it
// from anywhere inside its provider. Their shapes are @shadcn/react's (0.3); the behaviour is ui-sdk's Scroll Area.
import type { createScrollAreaController } from '@ui-sdk/react/scroll-area'
import { createContext, type RefObject, useContext, useEffect, useState } from 'react'

type ScrollAreaController = ReturnType<typeof createScrollAreaController>

/** Whether there's more past each edge. */
type MessageScrollerScrollable = { start: boolean; end: boolean }
type MessageScrollerScrollAlign = 'start' | 'center' | 'end' | 'nearest'
type MessageScrollerScrollOptions = { align?: MessageScrollerScrollAlign; behavior?: ScrollBehavior; scrollMargin?: number }
/** The messages in view, by `messageId`, and the reader's turn (`scrollAnchor`) the view is reading after. */
type MessageScrollerVisibilityState = { currentAnchorId: string | null; visibleMessageIds: string[] }

type ScrollerState = {
  controller: ScrollAreaController
  viewportRef: RefObject<HTMLDivElement | null>
  // False until the first render is on screen: anchors that mount with the conversation don't scroll it.
  ready: RefObject<boolean>
  scrollable: MessageScrollerScrollable
  setScrollable: (scrollable: MessageScrollerScrollable) => void
}

const ScrollerContext = createContext<ScrollerState | null>(null)

function useScroller(part: string) {
  const state = useContext(ScrollerContext)
  if (!state) throw new Error(`${part} must be inside a MessageScrollerProvider.`)
  return state
}

// The scroll area knows smooth and instant; the browser's "auto" is instant.
const kind = (behavior?: ScrollBehavior) => (behavior === undefined ? undefined : behavior === 'smooth' ? 'smooth' : 'instant')

const ITEM = '[data-slot="message-scroller-item"][data-message-id]'

/** Where `align` puts `item` in `viewport`, as a scrollTop; null when `nearest` finds it already in view. */
function topFor(viewport: HTMLElement, item: HTMLElement, align: MessageScrollerScrollAlign, margin: number) {
  const view = viewport.getBoundingClientRect()
  const box = item.getBoundingClientRect()
  const offset = box.top - view.top + viewport.scrollTop
  const start = offset - margin
  const end = offset + box.height - viewport.clientHeight + margin
  if (align === 'start') return start
  if (align === 'end') return end
  if (align === 'center') return offset + box.height / 2 - viewport.clientHeight / 2
  if (box.top < view.top + margin) return start
  if (box.bottom > view.bottom - margin) return end
  return null
}

/**
 * Scrolls the conversation from anywhere inside the provider: to either end, or to a message by its `messageId`
 * (`align`, `scrollMargin` in px). Each returns whether it could scroll there.
 */
function useMessageScroller() {
  const { controller, viewportRef } = useScroller('useMessageScroller')
  return {
    scrollToEnd({ behavior }: MessageScrollerScrollOptions = {}) {
      if (!viewportRef.current) return false
      controller.scrollToEnd({ behavior: kind(behavior) })
      return true
    },
    scrollToStart({ behavior }: MessageScrollerScrollOptions = {}) {
      if (!viewportRef.current) return false
      controller.scrollToStart({ behavior: kind(behavior) })
      return true
    },
    scrollToMessage(messageId: string, { align = 'start', behavior, scrollMargin = 0 }: MessageScrollerScrollOptions = {}) {
      const viewport = viewportRef.current
      const item = viewport?.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(messageId)}"]`)
      if (!viewport || !item) return false
      const top = topFor(viewport, item, align, scrollMargin)
      if (top !== null) viewport.scrollTo({ top, behavior })
      return true
    },
    isAtEnd: controller.isAtEnd,
    isAtStart: controller.isAtStart,
  }
}

/** Whether there's more past the start and past the end, for a control of your own. */
function useMessageScrollerScrollable(): MessageScrollerScrollable {
  return useScroller('useMessageScrollerScrollable').scrollable
}

/**
 * Which messages are in view (by `messageId`, in order) and the reader's turn the view is reading after: the last
 * `scrollAnchor` item at or above the top of the view, else the first one in view.
 */
function useMessageScrollerVisibility(): MessageScrollerVisibilityState {
  const { viewportRef } = useScroller('useMessageScrollerVisibility')
  const [state, setState] = useState<MessageScrollerVisibilityState>({ currentAnchorId: null, visibleMessageIds: [] })
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    let frame = 0
    const measure = () => {
      frame = 0
      const view = viewport.getBoundingClientRect()
      const visible: string[] = []
      let above: string | null = null
      let firstInView: string | null = null
      for (const item of viewport.querySelectorAll<HTMLElement>(ITEM)) {
        const id = item.dataset.messageId!
        const box = item.getBoundingClientRect()
        const inView = box.bottom > view.top && box.top < view.bottom
        if (inView) visible.push(id)
        if (item.dataset.scrollAnchor === undefined) continue
        if (box.top <= view.top) above = id
        else if (inView) firstInView ??= id
      }
      const currentAnchorId = above ?? firstInView
      setState((last) =>
        last.currentAnchorId === currentAnchorId && last.visibleMessageIds.join('\n') === visible.join('\n')
          ? last
          : { currentAnchorId, visibleMessageIds: visible },
      )
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    viewport.addEventListener('scroll', schedule, { passive: true })
    const resized = new ResizeObserver(schedule)
    resized.observe(viewport)
    const changed = new MutationObserver(schedule)
    changed.observe(viewport, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener('scroll', schedule)
      resized.disconnect()
      changed.disconnect()
    }
  }, [viewportRef])
  return state
}

export type { MessageScrollerScrollAlign, MessageScrollerScrollable, MessageScrollerScrollOptions, MessageScrollerVisibilityState, ScrollerState }
export { kind as scrollKind, ScrollerContext, useMessageScroller, useMessageScrollerScrollable, useMessageScrollerVisibility, useScroller }
