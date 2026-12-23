'use client'

import { type RefObject, useEffect, useState } from 'react'

/** A drawing's sheet: the size it has on screen, so its words keep theirs whatever the room; `first` before it is measured. */
export function useSheetSize(ref: RefObject<SVGSVGElement | null>, first: { w: number; h: number }) {
  const [size, setSize] = useState(first)
  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const measure = () => {
      const r = svg.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setSize({ w: Math.round(r.width), h: Math.round(r.height) })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(svg)
    return () => watch.disconnect()
  }, [ref])
  return size
}
