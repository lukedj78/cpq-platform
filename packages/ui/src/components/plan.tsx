import { cn } from '@cpq-platform/ui/lib/cn'
import type { ReactNode } from 'react'

// A rectangular structure drawn from above, as the engine describes it (board G2's "Disegno 2D"): its outline in the
// ink, a post in each place one stands (14 units square, the accent for one a rule put there, with its note), the
// members that run across it in the subtle ink, and its two measures in the accent, each between two ticks. It is a
// diagram, not to scale (as the board draws it): the outline always fills a 300 × 200 box on a 560 × 360 sheet, drawn
// 480 × 250 with its caption under it, and the measures say the real sizes; the words are in the mono face.

type PlanPost = {
  /** Where it stands, in the structure's units from the top left corner; kept inside the outline. */
  x: number
  y: number
  /** Put there by a rule: the accent colour, and its note beside it. */
  accent?: boolean
  label?: string
}

type PlanProps = {
  /** The structure's width and depth, in its units (mm). */
  width: number
  depth: number
  posts?: PlanPost[]
  /** How many members run across it, evenly spaced from front to back. */
  members?: number
  widthLabel: string
  depthLabel: string
  /** The caption's two ends: what the drawing is, and a detail. */
  caption?: ReactNode
  note?: ReactNode
  /** What the drawing shows, for assistive tech. */
  label: string
  /** `wide`: the sheet in an 860 × 260 box, from the start of its card (G8's request), the drawing in its middle. */
  size?: 'default' | 'wide'
  className?: string
}

const BOX = { x: 60, y: 40, w: 300, h: 200 }
const POST = 14

function Plan({ width, depth, posts = [], members = 0, widthLabel, depthLabel, caption, note, label, size = 'default', className }: PlanProps) {
  const sx = BOX.w / Math.max(width, 1)
  const sy = BOX.h / Math.max(depth, 1)
  const w = BOX.w
  const h = BOX.h
  const right = BOX.x + w
  const bottom = BOX.y + h
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)
  const step = members > 1 ? (h - 38) / (members - 1) : 0
  return (
    <svg
      data-slot="plan"
      role="img"
      aria-label={label}
      viewBox="0 0 560 360"
      data-size={size}
      className={cn('block flex-none bg-(--card)', size === 'wide' ? 'h-65 w-215' : 'h-62.5 w-120 max-w-full', className)}
    >
      <g fill="none" className="stroke-foreground" strokeWidth={1.5}>
        <rect x={BOX.x} y={BOX.y} width={w} height={h} />
        {Array.from({ length: members }, (_, i) => {
          const y = BOX.y + 20 + i * step
          return <line key={y} x1={BOX.x + POST} y1={y} x2={right - POST} y2={y} className="stroke-subtle-foreground" strokeWidth={1} />
        })}
        {posts.map((p) => {
          const x = clamp(BOX.x + p.x * sx - POST / 2, BOX.x, right - POST)
          const y = clamp(BOX.y + p.y * sy - POST / 2, BOX.y, bottom - POST)
          return (
            <rect
              key={`${p.x}-${p.y}`}
              x={x}
              y={y}
              width={POST}
              height={POST}
              className={p.accent ? 'fill-primary stroke-primary' : 'fill-foreground'}
            />
          )
        })}
      </g>
      <g className="fill-primary stroke-primary font-mono" strokeWidth={1} fontSize={11}>
        <line x1={BOX.x} y1={bottom + 30} x2={right} y2={bottom + 30} />
        <line x1={BOX.x} y1={bottom + 24} x2={BOX.x} y2={bottom + 36} />
        <line x1={right} y1={bottom + 24} x2={right} y2={bottom + 36} />
        <text x={BOX.x + w / 2 - 30} y={bottom + 50} stroke="none">
          {widthLabel}
        </text>
        <line x1={right + 30} y1={BOX.y} x2={right + 30} y2={bottom} />
        <line x1={right + 24} y1={BOX.y} x2={right + 36} y2={BOX.y} />
        <line x1={right + 24} y1={bottom} x2={right + 36} y2={bottom} />
        <text x={right + 40} y={BOX.y + h / 2 + 5} stroke="none">
          {depthLabel}
        </text>
        {posts
          .filter((p) => p.label)
          .map((p) => {
            const x = clamp(BOX.x + p.x * sx - POST / 2, BOX.x, right - POST)
            const y = clamp(BOX.y + p.y * sy - POST / 2, BOX.y, bottom - POST)
            return (
              <text key={`${p.x}-${p.y}-label`} x={x - 13} y={y - 4} stroke="none" fontSize={10}>
                {p.label}
              </text>
            )
          })}
      </g>
      <g className="fill-muted-foreground font-mono" fontSize={10}>
        {caption ? (
          <text x={BOX.x} y={330}>
            {caption}
          </text>
        ) : null}
        {note ? (
          <text x={420} y={330}>
            {note}
          </text>
        ) : null}
      </g>
    </svg>
  )
}

export type { PlanPost, PlanProps }
export { Plan }
