import { cn } from '@cpq-platform/ui/lib/cn'
import type { RenderProp } from '@ui-sdk/react/primitive'
import { cloneElement, createElement, isValidElement, type ReactElement } from 'react'

/**
 * Renders `tag` with `props`, or what `render` makes of them, the way shadcn's `render` prop (ui-sdk's
 * `RenderProp`, in place of `asChild`) swaps the element:
 * - an element, `<Item render={<a href="/settings" />}>`: the props are merged in; the element's own props win,
 *   class names join, and its children replace the part's;
 * - a function, `<Item render={(props) => <Link {...props} href="/settings" />}>`: it gets the part's props and
 *   returns the element.
 */
// An element a server component hands to a client part (`<Item render={<Link />}>` in a page) reaches it as React's
// lazy wrapper, not as the element: isValidElement says no and the part used to fall back to its own tag, so the row
// was no link. Unwrapping it the way React does (its init returns the element, or suspends until it arrives) gives
// the element back.
const LAZY = Symbol.for('react.lazy')
type Lazy = { $$typeof: symbol; _payload: unknown; _init: (payload: unknown) => unknown }
const isLazy = (value: unknown): value is Lazy =>
  typeof value === 'object' && value !== null && (value as Lazy).$$typeof === LAZY

function renderAs(
  tag: string,
  given: RenderProp | undefined,
  props: Record<string, unknown> & { className?: string },
) {
  let render: unknown = given
  while (isLazy(render)) render = render._init(render._payload)
  if (typeof render === 'function') return (render as Exclude<RenderProp, ReactElement>)(props, {})
  if (render && isValidElement(render)) {
    const own = render.props as Record<string, unknown> & { className?: string }
    return cloneElement(render, {
      ...props,
      ...own,
      className: cn(props.className, own.className),
      children: own.children ?? props.children,
    } as Record<string, unknown>)
  }
  return createElement(tag, props)
}

export type { RenderProp }
export { renderAs }
