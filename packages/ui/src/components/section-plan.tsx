'use client'

import { cn } from '@cpq-platform/ui/lib/cn'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

// The plan of a product as an architect draws it (F3.8.2): cut by a level plane and seen from above, in scale and
// filling its sheet. What the plane cuts is outlined in the ink over the card's tint, a see-through piece (glass) is
// one line in the subtle ink, the scenery around it (a wall) in the muted tint up to the sheet's edge, the arc each
// turning leaf sweeps dashed, the way a sliding one goes as an arrow in the accent. Under it the width between two
// ticks, beside it the depth, both in the accent; the height, which a plan does not show, goes in the caption.

type SectionPlanShape = { points: [number, number][]; material: string; scenery: boolean }
type SectionPlanSwing = { pivot: [number, number]; closed: [number, number]; open: [number, number]; sweep: 0 | 1 }
type SectionPlanSlide = { from: [number, number]; to: [number, number] }

type SectionPlanProps = {
  /** The cut, in millimetres: x to the right, y towards the viewer (drawn downwards, the room's side below). */
  bounds: { min: [number, number]; max: [number, number] }
  /** The depth the quote measures (a window's frame, not the handle), in millimetres; the bounds' when left out. */
  depth?: [number, number]
  shapes: SectionPlanShape[]
  swings?: SectionPlanSwing[]
  slides?: SectionPlanSlide[]
  /** Materials drawn as a single line, being see-through. */
  seeThrough?: readonly string[]
  widthLabel: string
  depthLabel: string
  caption?: ReactNode
  note?: ReactNode
  /** What the drawing shows, for assistive tech. */
  label: string
  className?: string
}

/** The sheet before it has been measured; after, its size on screen, so the words keep their size on a phone too. */
const FIRST = { w: 560, h: 360 }

function SectionPlan({
  bounds,
  shapes,
  swings = [],
  slides = [],
  seeThrough = [],
  depth,
  widthLabel,
  depthLabel,
  caption,
  note,
  label,
  className,
}: SectionPlanProps) {
  const clip = useId()
  const ref = useRef<SVGSVGElement>(null)
  const [SHEET, setSheet] = useState(FIRST)
  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const measure = () => {
      const r = svg.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setSheet({ w: Math.round(r.width), h: Math.round(r.height) })
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(svg)
    return () => watch.disconnect()
  }, [])
  // Room round the drawing: the depth's quote on the right, the width's and the caption below; on a narrow sheet
  // (a phone) the caption and the note go one under the other.
  const narrow = SHEET.w < 520
  // The same room on either side, so the wall shows as wide left and right of the window (Luca, 2026-12-22).
  const side = narrow ? 80 : 96
  const AREA = { x: side, y: 16, w: Math.max(SHEET.w - 2 * side, 40), h: Math.max(SHEET.h - 16 - (narrow ? 86 : 72), 40) }
  // What has to fit: the product and the arcs its leaves sweep.
  const xs = [bounds.min[0], bounds.max[0], ...swings.flatMap((s) => [s.open[0], s.pivot[0]])]
  const ys = [bounds.min[1], bounds.max[1], ...swings.flatMap((s) => [s.open[1], s.pivot[1]])]
  for (const s of swings) {
    const r = Math.hypot(s.closed[0] - s.pivot[0], s.closed[1] - s.pivot[1])
    ys.push(s.pivot[1] - r)
  }
  const x0 = Math.min(...xs)
  const x1 = Math.max(...xs)
  const z0 = Math.min(...ys)
  const z1 = Math.max(...ys)
  const scale = Math.min(AREA.w / Math.max(x1 - x0, 1), AREA.h / Math.max(z1 - z0, 1))
  // Centred on the sheet; the room's side (z negative) below.
  const ox = AREA.x + (AREA.w - (x1 - x0) * scale) / 2
  const oy = AREA.y + (AREA.h - (z1 - z0) * scale) / 2
  const px = (x: number) => ox + (x - x0) * scale
  const py = (z: number) => oy + (z1 - z) * scale
  const path = (points: [number, number][]) => `${points.map(([x, z], i) => `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(z).toFixed(1)}`).join(' ')} Z`
  const glass = new Set(seeThrough)
  const left = px(bounds.min[0])
  const right = px(bounds.max[0])
  const top = py(depth?.[1] ?? bounds.max[1])
  const bottom = py(depth?.[0] ?? bounds.min[1])
  const dims = Math.max(bottom, ...swings.map((s) => py(s.open[1]))) + 22
  return (
    <svg
      data-slot="section-plan"
      role="img"
      aria-label={label}
      ref={ref}
      viewBox={`0 0 ${SHEET.w} ${SHEET.h}`}
      className={cn('block size-full bg-(--card)', className)}
    >
      <defs>
        <clipPath id={clip}>
          <rect x={10} y={AREA.y - 10} width={SHEET.w - 20} height={dims - AREA.y} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`} className="fill-muted stroke-border" strokeWidth={1}>
        {shapes
          .filter((s) => s.scenery)
          .map((s, i) => (
            <path key={`scenery-${i}`} d={path(s.points)} />
          ))}
      </g>
      <g className="fill-card stroke-foreground" strokeWidth={1} strokeLinejoin="round">
        {shapes
          .filter((s) => !s.scenery && !glass.has(s.material))
          .map((s, i) => (
            <path key={`cut-${i}`} d={path(s.points)} />
          ))}
      </g>
      <g fill="none" className="stroke-subtle-foreground" strokeWidth={1.5}>
        {shapes
          .filter((s) => !s.scenery && glass.has(s.material))
          .map((s, i) => (
            <path key={`glass-${i}`} d={path(s.points)} />
          ))}
      </g>
      <g fill="none" className="stroke-subtle-foreground" strokeWidth={1} strokeDasharray="4 3">
        {swings.map((s) => {
          const r = Math.hypot(s.closed[0] - s.pivot[0], s.closed[1] - s.pivot[1]) * scale
          // y runs downwards on the sheet: the turn's direction flips.
          const flag = s.sweep === 1 ? 1 : 0
          return (
            <g key={`${s.pivot[0]}-${s.pivot[1]}`}>
              <line x1={px(s.pivot[0])} y1={py(s.pivot[1])} x2={px(s.open[0])} y2={py(s.open[1])} />
              <path d={`M${px(s.closed[0])} ${py(s.closed[1])} A${r} ${r} 0 0 ${flag} ${px(s.open[0])} ${py(s.open[1])}`} />
            </g>
          )
        })}
      </g>
      <g className="fill-primary stroke-primary" strokeWidth={1.5}>
        {slides.map((s) => {
          const x1 = px(s.from[0])
          const x2 = px(s.to[0])
          const y = py(s.from[1]) + 14
          const d = Math.sign(x2 - x1) || 1
          return (
            <g key={`${s.from[0]}-${s.to[0]}`}>
              <line x1={x1} y1={y} x2={x2} y2={y} />
              <path d={`M${x2} ${y} l${-8 * d} -4 v8 Z`} stroke="none" />
            </g>
          )
        })}
      </g>
      <g className="fill-primary stroke-primary font-mono" strokeWidth={1} fontSize={11}>
        <line x1={left} y1={dims} x2={right} y2={dims} />
        <line x1={left} y1={dims - 6} x2={left} y2={dims + 6} />
        <line x1={right} y1={dims - 6} x2={right} y2={dims + 6} />
        <text x={(left + right) / 2} y={dims + 18} textAnchor="middle" stroke="none">
          {widthLabel}
        </text>
        {(() => {
          // On the right, in the room kept for it: never cut off by the sheet's edge.
          const x = right + 24
          return (
            <>
              <line x1={x} y1={top} x2={x} y2={bottom} />
              <line x1={x - 6} y1={top} x2={x + 6} y2={top} />
              <line x1={x - 6} y1={bottom} x2={x + 6} y2={bottom} />
              <text x={x + 10} y={(top + bottom) / 2 + 4} stroke="none">
                {depthLabel}
              </text>
            </>
          )
        })()}
      </g>
      <g className="fill-muted-foreground font-mono" fontSize={10}>
        {caption ? (
          <text x={28} y={SHEET.h - (narrow && note ? 22 : 8)}>
            {caption}
          </text>
        ) : null}
        {note ? (
          <text x={narrow ? 28 : SHEET.w - 28} y={SHEET.h - 8} textAnchor={narrow ? 'start' : 'end'}>
            {note}
          </text>
        ) : null}
      </g>
    </svg>
  )
}

export type { SectionPlanProps, SectionPlanShape, SectionPlanSlide, SectionPlanSwing }
export { SectionPlan }
