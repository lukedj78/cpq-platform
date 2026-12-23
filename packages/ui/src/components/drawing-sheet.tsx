'use client'

import { useSheetSize } from '@cpq-platform/ui/hooks/use-sheet-size'
import { cn } from '@cpq-platform/ui/lib/cn'
import { type ReactNode, useRef } from 'react'

// A technical drawing on its sheet (F3.8.2, boards D20 and G2): shapes in millimetres from the top left corner, in
// scale and filling the room there is, with their quotes in the accent outside (across under the drawing, down on its
// right, one beside the other on a line when they do not overlap) and a caption under it. The same shapes always give
// the same drawing. It knows no product: what is drawn comes worked out from the engine.

type DrawingTone = 'solid' | 'muted' | 'accent' | 'dashed'
type DrawingSheetShape = (
  | { k: 'rect'; x: number; y: number; w: number; h: number }
  | { k: 'circle'; x: number; y: number; d: number }
  | { k: 'line'; x1: number; y1: number; x2: number; y2: number }
  | { k: 'text'; x: number; y: number; text: string }
) & { item: number; tone?: DrawingTone; label?: string }
type DrawingSheetDimension = { item: number; along: 'x' | 'y'; from: number; length: number }

type DrawingSheetProps = {
  /** The product's own size in this view, in millimetres. */
  size: { w: number; h: number }
  shapes: DrawingSheetShape[]
  dimensions?: DrawingSheetDimension[]
  /** A measure as it is written on the drawing. */
  measure: (millimetres: number) => string
  caption?: ReactNode
  note?: ReactNode
  /** What the drawing shows, for assistive tech. */
  label: string
  /** The item whose shapes stand out from the others. */
  active?: number | null
  /** Pressing a shape gives its item: a shortcut, whoever uses it says the same in another way. */
  onPick?: (item: number) => void
  className?: string
}

const FIRST = { w: 560, h: 360 }
/** Between a quote and the next one out. */
const ROW = 30
const TONE: Record<DrawingTone | 'line', string> = {
  line: 'fill-transparent stroke-foreground',
  solid: 'fill-foreground stroke-foreground',
  muted: 'fill-transparent stroke-subtle-foreground',
  accent: 'fill-primary stroke-primary',
  dashed: 'fill-transparent stroke-subtle-foreground',
}
const round = (n: number) => Number(n.toFixed(1))

/** Each quote on the first line out where it has room; a quote said twice is drawn once. */
function rowsOf(all: DrawingSheetDimension[]): DrawingSheetDimension[][] {
  const rows: DrawingSheetDimension[][] = []
  // The short ones inside, the overall one outside.
  const ordered = [...all].sort((a, b) => a.length - b.length || a.from - b.from)
  for (const d of ordered) {
    if (rows.some((r) => r.some((o) => o.from === d.from && o.length === d.length))) continue
    const row = rows.find((r) => r.every((o) => d.from >= o.from + o.length || d.from + d.length <= o.from))
    if (row) row.push(d)
    else rows.push([d])
  }
  return rows
}

function DrawingSheet({
  size,
  shapes,
  dimensions = [],
  measure,
  caption,
  note,
  label,
  active = null,
  onPick,
  className,
}: DrawingSheetProps) {
  const ref = useRef<SVGSVGElement>(null)
  const sheet = useSheetSize(ref, FIRST)
  const narrow = sheet.w < 520
  const across = rowsOf(dimensions.filter((d) => d.along === 'x'))
  const down = rowsOf(dimensions.filter((d) => d.along === 'y'))
  // The mono face is 6.6 units a letter at the quotes' size.
  const letters = Math.max(0, ...(down.at(-1) ?? []).map((d) => measure(d.length).length))
  const words = down.length ? 34 + letters * 6.6 + (down.length - 1) * ROW : 0
  const pad = narrow ? 16 : 40
  // The same room on either side, so the product stands in the middle of the sheet.
  const side = Math.max(pad, words)
  const top = 28
  const foot = (across.length ? 28 + across.length * ROW : 16) + (caption || note ? (narrow && caption && note ? 36 : 24) : 0)
  const area = { w: Math.max(sheet.w - 2 * side, 40), h: Math.max(sheet.h - top - foot, 40) }

  // Everything has to fit, what goes past the product's own edges too.
  const xs = [0, size.w]
  const ys = [0, size.h]
  for (const s of shapes) {
    if (s.k === 'line') {
      xs.push(s.x1, s.x2)
      ys.push(s.y1, s.y2)
    } else if (s.k === 'text') {
      xs.push(s.x)
      ys.push(s.y)
    } else {
      const [w, h, x, y] = s.k === 'rect' ? [s.w, s.h, s.x, s.y] : [s.d, s.d, s.x - s.d / 2, s.y - s.d / 2]
      xs.push(x, x + w)
      ys.push(y, y + h)
    }
  }
  const least = (ns: number[]) => ns.reduce((a, b) => Math.min(a, b))
  const most = (ns: number[]) => ns.reduce((a, b) => Math.max(a, b))
  const x0 = least(xs)
  const y0 = least(ys)
  const wide = Math.max(most(xs) - x0, 1)
  const high = Math.max(most(ys) - y0, 1)
  const scale = Math.min(area.w / wide, area.h / high)
  const ox = side + (area.w - wide * scale) / 2
  const oy = top + (area.h - high * scale) / 2
  const px = (x: number) => round(ox + (x - x0) * scale)
  const py = (y: number) => round(oy + (y - y0) * scale)
  const long = (n: number) => round(n * scale)
  const right = px(most(xs))
  const bottom = py(most(ys))

  return (
    <svg
      data-slot="drawing-sheet"
      role="img"
      aria-label={label}
      ref={ref}
      viewBox={`0 0 ${sheet.w} ${sheet.h}`}
      className={cn('block size-full bg-(--card)', onPick && '[&_[data-item]]:cursor-pointer', className)}
      onPointerUp={
        onPick
          ? (e) => {
              const at = (e.target as Element).closest('[data-item]')?.getAttribute('data-item')
              if (at) onPick(Number(at))
            }
          : undefined
      }
    >
      {shapes.map((s, i) => {
        const tone = s.tone ?? 'line'
        const chosen = active === s.item
        const own = {
          strokeWidth: chosen ? 3 : tone === 'line' ? 1.5 : 1,
          strokeDasharray: tone === 'dashed' ? '4 3' : undefined,
          className: chosen && tone !== 'accent' && tone !== 'solid' ? 'fill-transparent stroke-primary' : TONE[tone],
        }
        return (
          <g key={`${s.item}-${i}`} data-item={s.item} data-active={chosen || undefined}>
            {s.k === 'rect' ? <rect x={px(s.x)} y={py(s.y)} width={long(s.w)} height={long(s.h)} {...own} /> : null}
            {s.k === 'circle' ? <circle cx={px(s.x)} cy={py(s.y)} r={long(s.d / 2)} {...own} /> : null}
            {s.k === 'line' ? <line x1={px(s.x1)} y1={py(s.y1)} x2={px(s.x2)} y2={py(s.y2)} {...own} /> : null}
            {s.k === 'text' ? (
              <text
                x={px(s.x)}
                y={py(s.y)}
                fontSize={11}
                className={cn(
                  'font-mono',
                  tone === 'accent' || chosen ? 'fill-primary' : tone === 'muted' ? 'fill-muted-foreground' : 'fill-foreground',
                )}
              >
                {s.text}
              </text>
            ) : null}
          </g>
        )
      })}
      <g className="font-mono" fontSize={10} textAnchor="middle">
        {shapes.map((s, i) => {
          if (!s.label) return null
          const [x, y, w] =
            s.k === 'rect'
              ? [s.x + s.w / 2, s.y, s.w]
              : s.k === 'circle'
                ? [s.x, s.y - s.d / 2, s.d]
                : s.k === 'line'
                  ? [(s.x1 + s.x2) / 2, Math.min(s.y1, s.y2), Math.abs(s.x2 - s.x1)]
                  : [s.x, s.y, 0]
          // The mono face is 6 units a letter at this size.
          const reach = s.label.length * 3
          // In the middle of a shape with room for it, over the others.
          const tall = s.k === 'rect' ? long(s.h) : s.k === 'circle' ? long(s.d) : 0
          const inside = tall >= 24 && long(w) >= reach * 2 + 8
          const at = Math.min(Math.max(px(x), reach + 4), Math.max(sheet.w - reach - 4, reach + 4))
          return (
            <text
              key={`label-${s.item}-${i}`}
              x={at}
              y={inside ? py(y) + tall / 2 + 4 : py(y) - 6}
              className={
                inside && (s.tone === 'solid' || s.tone === 'accent')
                  ? 'fill-background'
                  : s.tone === 'accent'
                    ? 'fill-primary'
                    : 'fill-muted-foreground'
              }
            >
              {s.label}
            </text>
          )
        })}
      </g>
      <g className="fill-primary stroke-primary font-mono" strokeWidth={1} fontSize={11}>
        {across.map((row, r) =>
          row.map((d) => {
            const [a, b, y] = [px(d.from), px(d.from + d.length), bottom + 20 + r * ROW]
            return (
              <g key={`x-${d.from}-${d.length}`} data-item={d.item}>
                <line x1={a} y1={y} x2={b} y2={y} />
                <line x1={a} y1={y - 6} x2={a} y2={y + 6} />
                <line x1={b} y1={y - 6} x2={b} y2={y + 6} />
                <text x={(a + b) / 2} y={y + 17} textAnchor="middle" stroke="none">
                  {measure(d.length)}
                </text>
              </g>
            )
          }),
        )}
        {down.map((row, r) =>
          row.map((d) => {
            const [a, b, x] = [py(d.from), py(d.from + d.length), right + 20 + r * ROW]
            // Along its line where another one follows on the right, beside it on the last.
            const last = r === down.length - 1
            const middle = (a + b) / 2
            return (
              <g key={`y-${d.from}-${d.length}`} data-item={d.item}>
                <line x1={x} y1={a} x2={x} y2={b} />
                <line x1={x - 6} y1={a} x2={x + 6} y2={a} />
                <line x1={x - 6} y1={b} x2={x + 6} y2={b} />
                {last ? (
                  <text x={x + 10} y={middle + 4} stroke="none">
                    {measure(d.length)}
                  </text>
                ) : (
                  <text transform={`translate(${x + 14} ${middle}) rotate(-90)`} textAnchor="middle" stroke="none">
                    {measure(d.length)}
                  </text>
                )}
              </g>
            )
          }),
        )}
      </g>
      <g className="fill-muted-foreground font-mono" fontSize={10}>
        {caption ? (
          <text x={narrow ? pad : 28} y={sheet.h - (narrow && note ? 22 : 8)}>
            {caption}
          </text>
        ) : null}
        {note ? (
          <text x={narrow ? pad : sheet.w - 28} y={sheet.h - 8} textAnchor={narrow ? 'start' : 'end'}>
            {note}
          </text>
        ) : null}
      </g>
    </svg>
  )
}

export type { DrawingSheetDimension, DrawingSheetProps, DrawingSheetShape }
export { DrawingSheet }
