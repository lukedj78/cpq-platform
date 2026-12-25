'use client'

import { Button } from '@cpq-platform/ui/components/button'
import { Icon, type IconName } from '@cpq-platform/ui/components/icon'
import { cn } from '@cpq-platform/ui/lib/cn'
import { MapsIcon, Maximize01Icon, PanelRightIcon, ZoomInIcon, ZoomOutIcon } from '@hugeicons/core-free-icons'
import {
  Background,
  BaseEdge,
  type Edge,
  type EdgeProps,
  EdgeText,
  getBezierPath,
  Handle,
  MarkerType,
  MiniMap,
  type Node,
  type NodeProps,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useNodesInitialized,
  useNodesState,
  useReactFlow,
  useViewport,
} from '@xyflow/react'
import { type ComponentProps, createContext, type DragEvent, type ReactNode, use, useCallback, useEffect, useMemo, useRef, useState } from 'react'

// A map of linked nodes on React Flow (board D3, DESIGN.md "Flow node"): a dotted canvas to pan and zoom, its zoom
// bottom left, the whole map small bottom right. `Flow` draws what it is given where it is told to: the places of the
// nodes are the caller's. `FlowNode` is a node's card and `FlowNodeRow` a line in it; both are where edges start and
// end, on their sides, so an edge can reach one line of a node.

type FlowEdgeState = 'default' | 'active' | 'error' | 'dim' | 'added' | 'removed' | 'success' | 'warning'
/** Between two versions of what is mapped (board D40). */
/** `proposed`: what eve proposes and the person has not answered yet (board F1, F3.7.11), in the chosen node's edge. */
type FlowChange = 'added' | 'modified' | 'removed' | 'proposed'

/** The name of a column, over it. */
type FlowTitleItem = { id: string; x: number; y: number; width: number; title: ReactNode }
type FlowNodeItem = { id: string; x: number; y: number; width: number; height: number; children: ReactNode; /** Shown in the indigo on the small map: what is chosen. */ marked?: boolean }
type FlowEdgeItem = {
  id: string
  /** The node it leaves and, when it leaves one of its rows, the row's id. */
  from: { node: string; row?: string }
  to: { node: string; row?: string }
  /**
   * `forward` goes from a node's right side to the next one's left; `back` returns from a node's left side to the
   * right side of one before it (what a rule changes).
   */
  direction?: 'forward' | 'back'
  /**
   * Instead of a curve, a way the caller has kept clear: level out of a side of a node, along the lane at `lane` (x on
   * the map), level into a side of the other. `shift` lowers both ends, so two lines between the same nodes stay apart.
   */
  route?: { from: 'start' | 'end'; to: 'start' | 'end'; lane: number; shift?: number }
  dashed?: boolean
  state?: FlowEdgeState
  /** A word halfway along it: what the link does. */
  label?: string
  /** Among many, the word shows only while the pointer is on either of its ends; so does that of a line stepped back. */
  quietLabel?: boolean
  /** The end its arrow is at: the target, unless the link acts on what it comes from. */
  arrow?: 'start' | 'end'
  /** In a lane, the end its word stands beside: `to` when not said. */
  wordAt?: 'from' | 'to'
  /** A short word always in sight beside one of its ends, once for all the lines that say it there; gone while `label` shows. */
  cue?: { at: 'from' | 'to'; word: string }
}

type FlowLabels = {
  map: string
  zoomIn: string
  zoomOut: string
  fit: string
  overview: string
}

type FlowProps = {
  nodes: FlowNodeItem[]
  edges: FlowEdgeItem[]
  titles?: FlowTitleItem[]
  labels: FlowLabels
  /** Brings this node to the middle when it changes (chosen from a list beside the map). */
  focus?: { node: string } | null
  /**
   * What the map shows, by name: it is framed anew when this changes. A map that fits is shown whole; one that would
   * be too small to read opens on its top left corner, the rest a pan (or the "fit" button) away.
   */
  view?: string
  /** A click on the empty canvas. */
  onClear?: () => void
  /** Something dragged in from beside the map (`flowDrag` on what is dragged) is let go: on a node, or on the canvas. */
  onDropItem?: (item: string, node: string | null) => void
  /** A line is drawn by hand from a node, or a row of it, to another (the dot at its end shows under the pointer). */
  onLink?: (from: Spot, to: Spot) => void
  /** Over the map's top left corner: its legend. */
  legend?: ReactNode
  className?: string
}

const strokes: Record<FlowEdgeState, string> = {
  default: 'var(--border-strong)',
  active: 'var(--primary)',
  error: 'var(--invalid)',
  dim: 'var(--border)',
  added: 'var(--success)',
  removed: 'var(--invalid)',
  success: 'var(--success)',
  warning: 'var(--warning)',
}

/** Lines that only say how things stand are thinner than the ones to follow. */
const quiet = new Set<FlowEdgeState>(['default', 'dim', 'success'])
const layer = (e: FlowEdgeItem) => (e.state === 'dim' ? 0 : quiet.has(e.state ?? 'default') ? 1 : 2)

type ItemNode = Node<{ children: ReactNode; marked?: boolean; title?: boolean }, 'item'>
const ItemNodeView = ({ data }: NodeProps<ItemNode>) => data.children
const nodeTypes = { item: ItemNodeView }

type Lane = { lane: number; shift: number }
type LaneEdge = Edge<Lane, 'lane'>
const CORNER = 6

function LaneEdgeView({ sourceX, sourceY, targetX, targetY, data, markerStart, markerEnd, style }: EdgeProps<LaneEdge>) {
  const lane = data?.lane ?? (sourceX + targetX) / 2
  const from = sourceY + (data?.shift ?? 0)
  const to = targetY + (data?.shift ?? 0)
  const down = Math.sign(to - from)
  const corner = Math.min(CORNER, Math.abs(to - from) / 2)
  const out = Math.sign(lane - sourceX)
  const into = Math.sign(targetX - lane)
  const path = `M${sourceX},${from} H${lane - out * corner} Q${lane},${from} ${lane},${from + down * corner} V${to - down * corner} Q${lane},${to} ${lane + into * corner},${to} H${targetX}`
  return <BaseEdge path={path} markerStart={markerStart} markerEnd={markerEnd} style={style} />
}

/** A line's word is drawn on its own, after all the lines: none of them strikes it through. */
type WordEdge = Edge<{ at: 'from' | 'to'; lane?: Lane }, 'word'>
/** From the edge of a node to the middle of its word, and from its line to the word's. */
const BESIDE = 58
const OFF = 16

function WordEdgeView({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, data, label }: EdgeProps<WordEdge>) {
  let [, x, y] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition })
  if (data?.lane) {
    const { lane, shift } = data.lane
    // Out and back in close to the nodes: it stands on the lane. Else beside the end it speaks for: what a Rule reads
    // over the line, what it does under it.
    const hook = Math.max(Math.abs(sourceX - lane), Math.abs(targetX - lane)) < 48
    const [endX, endY] = data.at === 'from' ? [sourceX, sourceY] : [targetX, targetY]
    x = hook ? lane : endX + Math.sign(lane - endX) * BESIDE
    y = hook ? (sourceY + targetY) / 2 : endY + shift + (data.at === 'from' ? OFF : -OFF)
  }
  return (
    <EdgeText
      x={x}
      y={y}
      label={label}
      labelStyle={{ fill: 'var(--muted-foreground)', fontFamily: 'var(--font-mono)', fontSize: 10 }}
      labelBgStyle={{ fill: 'var(--card)', stroke: 'var(--border)' }}
      labelBgPadding={[8, 3]}
      labelBgBorderRadius={9}
    />
  )
}

/** From the edge of a node to its cue, and from the line to the cue's baseline: over what it reads, under what it does. */
const NEAR = 8
const OVER = -7
const UNDER = 15

type CueEdge = Edge<{ at: 'from' | 'to'; shift: number }, 'cue'>
function CueEdgeView({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, data, label }: EdgeProps<CueEdge>) {
  const from = data?.at === 'from'
  const right = (from ? sourcePosition : targetPosition) === Position.Right
  return (
    <text
      data-slot="flow-cue"
      x={(from ? sourceX : targetX) + (right ? NEAR : -NEAR)}
      y={(from ? sourceY : targetY) + (data?.shift ?? 0) + (data?.shift ? UNDER : OVER)}
      textAnchor={right ? 'start' : 'end'}
      className="pointer-events-none fill-muted-foreground text-caption font-medium"
    >
      {label}
    </text>
  )
}
const edgeTypes = { lane: LaneEdgeView, word: WordEdgeView, cue: CueEdgeView }

const DRAGGED = 'application/x-flow-item'
/** Makes what it is spread on (a Button in the column beside) something to drag onto the map. */
const flowDrag = (item: string) => ({
  draggable: true,
  onDragStart: (e: DragEvent) => {
    e.dataTransfer.setData(DRAGGED, item)
    e.dataTransfer.effectAllowed = 'copy'
  },
})

/** The room round the map, and the zooms: under the first its words are too small, the second opens a map that big. */
const EDGE = 24
const TOP = 72
const BOTTOM = 72
const READABLE = 0.7
const OPENING = 0.8
/** A map laid out in lanes opens with its three columns in sight, down to this zoom: what is chosen then comes nearer. */
const WIDE = 0.5

/** Past this many nodes only those in sight are drawn. */
const MANY = 60

/** The node, or the row of it, a pointer or the keyboard is on. */
type Spot = { node: string; row?: string }
const spotOf = (target: EventTarget): Spot | null => {
  const at = target instanceof Element ? target : null
  const node = at?.closest<HTMLElement>('.react-flow__node')?.dataset.id
  return node ? { node, row: at?.closest<HTMLElement>('[data-row]')?.dataset.row } : null
}
const touches = (e: FlowEdgeItem, spot: Spot | null) =>
  spot !== null && [e.from, e.to].some((end) => end.node === spot.node && (!spot.row || end.row === spot.row))

const minimapColor = (n: ItemNode) =>
  n.data.title ? 'transparent' : n.data.marked ? 'color-mix(in srgb, var(--primary) 40%, var(--card))' : 'var(--border)'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const toNode = (n: FlowNodeItem): ItemNode => ({
  id: n.id,
  type: 'item',
  position: { x: n.x, y: n.y },
  width: n.width,
  // Its buttons are what a person clicks; the node itself is not selected or dragged.
  style: { pointerEvents: 'all' },
  data: { children: n.children, marked: n.marked },
})

const NO_TITLES: FlowTitleItem[] = []
const titleNode = (t: FlowTitleItem): ItemNode => ({
  id: `title:${t.id}`,
  type: 'item',
  position: { x: t.x, y: t.y },
  width: t.width,
  data: {
    title: true,
    children: (
      <span data-slot="flow-title" className="flex h-7 items-center font-mono text-mono-label uppercase text-muted-foreground">
        {t.title}
      </span>
    ),
  },
})

function FlowCanvas({ nodes, edges, titles = NO_TITLES, labels, focus, view, onClear, onDropItem, onLink, legend, className }: FlowProps) {
  const [items, setItems, onNodesChange] = useNodesState<ItemNode>([...titles.map(titleNode), ...nodes.map(toNode)])
  const { setCenter, setViewport, getViewport, getZoom, viewportInitialized } = useReactFlow()
  const box = useRef<HTMLDivElement>(null)
  const ready = useNodesInitialized()
  useEffect(() => {
    // The sizes React Flow measured stay with the nodes that are still there.
    setItems((previous) => {
      const measured = new Map(previous.map((n) => [n.id, n.measured]))
      return [...titles.map(titleNode), ...nodes.map(toNode)].map((n) => ({ ...n, measured: measured.get(n.id) }))
    })
  }, [nodes, titles, setItems])

  const laned = edges.some((e) => e.route)
  /** Frames the map; `whole`: only if all of it comes in sight, else it stays where it is and the answer is false. */
  const frame = useCallback((only?: 'whole') => {
    if (!box.current || nodes.length === 0) return false
    const { clientWidth: w, clientHeight: h } = box.current
    const left = Math.min(...nodes.map((n) => n.x))
    const top = Math.min(...[...nodes, ...titles].map((n) => n.y))
    const wide = Math.max(...nodes.map((n) => n.x + n.width)) - left
    const tall = Math.max(...nodes.map((n) => n.y + n.height)) - top
    // The legend stands over the top edge and the zoom over the bottom one: a whole map keeps clear of both.
    const fit = Math.min(1, (w - 2 * EDGE) / wide, (h - TOP - BOTTOM) / tall)
    const across = (w - 2 * EDGE) / wide
    const zoom = fit >= READABLE ? fit : laned || titles.length ? Math.min(OPENING, Math.max(WIDE, across)) : OPENING
    const whole = zoom <= fit
    if (only && !whole) return false
    void setViewport({
      // Laid out in lanes it stands in the middle even when it runs on below.
      x: (whole || laned ? Math.max(EDGE, (w - wide * zoom) / 2) : EDGE) - left * zoom,
      y: whole ? TOP + Math.max(0, (h - TOP - BOTTOM - tall * zoom) / 2) - top * zoom : TOP - top * zoom,
      zoom,
    })
    return whole
  }, [nodes, titles, laned, setViewport])
  const marked = nodes.find((n) => n.marked)
  const chosen = useRef(marked)
  chosen.current = marked
  // biome-ignore lint/correctness/useExhaustiveDependencies: a redraw of the same view keeps the person's place in it
  useEffect(() => {
    if (!viewportInitialized) return
    const whole = frame()
    const n = chosen.current
    // From a part of the model back to all of it: what is chosen stays in sight.
    if (!whole && n) void setCenter(n.x + n.width / 2, n.y + n.height / 2, { zoom: OPENING })
  }, [viewportInitialized, view])

  const target = focus ? nodes.find((n) => n.id === focus.node) : undefined
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new focus moves the map, not a redraw of its nodes
  useEffect(() => {
    // All in sight, there is nothing to go to.
    if (!ready || !target || frame('whole')) return
    void setCenter(target.x + target.width / 2, target.y + target.height / 2, {
      zoom: Math.max(getZoom(), 0.8),
      duration: calm() ? 0 : 300,
    })
  }, [focus, ready, Boolean(target)])

  // When the map gets narrower (a panel opens beside it) what is chosen slides back into sight.
  useEffect(() => {
    const el = box.current
    if (!el) return
    let width = el.clientWidth
    const watch = new ResizeObserver(() => {
      const narrower = el.clientWidth < width
      width = el.clientWidth
      const n = chosen.current
      if (!narrower || !n) return
      const { x, y, zoom } = getViewport()
      const over = (n.x + n.width) * zoom + x + EDGE - width
      if (over > 0) void setViewport({ x: x - over, y, zoom }, { duration: calm() ? 0 : 200 })
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [getViewport, setViewport])

  const from = useRef<Spot | null>(null)
  const [drawing, setDrawing] = useState(false)
  // The small map covers the corner it stands in: whoever works there puts it away.
  const [small, setSmall] = useState(true)
  const [spot, setSpot] = useState<Spot | null>(null)
  const look = (target: EventTarget) => {
    const next = spotOf(target)
    setSpot((now) => (now?.node === next?.node && now?.row === next?.row ? now : next))
  }

  const lines = useMemo<Edge[]>(() => {
      // All under the nodes, whose words they would strike through; the ones that say something over the others.
      const drawn = [...edges].sort((a, b) => Number(touches(a, spot)) - Number(touches(b, spot)) || layer(a) - layer(b))
      const ends = (e: FlowEdgeItem) => {
        const back = e.direction === 'back'
        return {
          source: e.from.node,
          target: e.to.node,
          sourceHandle: `${e.route?.from ?? (back ? 'start' : 'end')}-out${e.from.row ? `:${e.from.row}` : ''}`,
          targetHandle: `${e.route?.to ?? (back ? 'end' : 'start')}-in${e.to.row ? `:${e.to.row}` : ''}`,
        }
      }
      const laneOf = (e: FlowEdgeItem) => e.route && { lane: e.route.lane, shift: e.route.shift ?? 0 }
      const said = (e: FlowEdgeItem) => Boolean(e.label) && ((!e.quietLabel && e.state !== 'dim') || touches(e, spot))
      const cueOf = (e: FlowEdgeItem) => e.cue && `cue:${e.cue.at === 'from' ? e.from.node : e.to.node} ${e.cue.word}`
      // Where a line says all it has to, its cue would say it twice.
      const told = new Set(drawn.filter(said).map(cueOf))
      const cues = new Map(
        drawn.flatMap((e): [string, Edge][] => {
          const id = cueOf(e)
          if (!e.cue || !id || e.state === 'dim' || told.has(id)) return []
          const data = { at: e.cue.at, shift: e.route?.shift ?? 0 }
          return [[id, { id, ...ends(e), type: 'cue', label: e.cue.word, data }]]
        }),
      )
      const words = drawn.flatMap((e): Edge[] =>
        said(e)
          ? [{ id: `word:${e.id}`, ...ends(e), type: 'word', label: e.label, data: { at: e.wordAt ?? 'to', lane: laneOf(e) } }]
          : [],
      )
      return [...drawn.map((e) => {
        const state = e.state ?? 'default'
        // Under the pointer it is drawn in ink, not in the indigo of what is chosen.
        const looked = quiet.has(state) && touches(e, spot)
        // The others step back meanwhile.
        const stroke = looked ? 'var(--foreground)' : strokes[spot && state === 'default' ? 'dim' : state]
        return {
          id: e.id,
          ...ends(e),
          ...(e.route ? { type: 'lane', data: laneOf(e) } : {}),
          style: {
            stroke,
            strokeWidth: quiet.has(state) ? 1.5 : 2,
            strokeDasharray: e.dashed ? '5 4' : undefined,
          },
          // The arrow says which way it reads; a line that steps back loses it.
          [e.arrow === 'start' ? 'markerStart' : 'markerEnd']:
            looked || state !== 'dim' ? { type: MarkerType.ArrowClosed, color: stroke, width: 14, height: 14 } : undefined,
        }
      }), ...cues.values(), ...words]
  }, [edges, spot])

  return (
    <div
      ref={box}
      className="size-full"
      onPointerOver={(e) => look(e.target)}
      onPointerLeave={() => setSpot(null)}
      onFocus={(e) => look(e.target)}
      onBlur={() => setSpot(null)}
      onDragOver={
        onDropItem
          ? (e) => {
              if (e.dataTransfer.types.includes(DRAGGED)) e.preventDefault()
            }
          : undefined
      }
      onDrop={
        onDropItem
          ? (e) => {
              const item = e.dataTransfer.getData(DRAGGED)
              if (!item) return
              e.preventDefault()
              onDropItem(item, spotOf(e.target)?.node ?? null)
            }
          : undefined
      }
    >
    <ReactFlow
      data-slot="flow"
      data-drawing={drawing || undefined}
      aria-label={labels.map}
      className={cn('bg-canvas', className)}
      nodes={items}
      edges={lines}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      // 008: a line that comes back with its row (an undo) waits one frame for the row to be measured; it is then drawn.
      onError={(code, message) => (code === '008' ? undefined : console.warn(message))}
      onPaneClick={onClear}
      nodesDraggable={false}
      nodesConnectable={Boolean(onLink)}
      // Let go anywhere on a card or on one of its rows, not on a dot to aim at.
      connectionRadius={0}
      connectionLineStyle={{ stroke: 'var(--primary)', strokeWidth: 2 }}
      onConnectStart={(_, { nodeId, handleId }) => {
        const row = handleId?.split(':')[1]
        from.current = nodeId ? { node: nodeId, ...(row ? { row } : {}) } : null
        setDrawing(true)
      }}
      onConnectEnd={(e) => {
        setDrawing(false)
        const start = from.current
        from.current = null
        const at = 'changedTouches' in e ? e.changedTouches[0] : e
        const under = at && document.elementFromPoint(at.clientX, at.clientY)
        const end = under && spotOf(under)
        // Back on its own card it was not meant.
        if (start && end && (end.node !== start.node || (end.row && end.row !== start.row))) onLink?.(start, end)
      }}
      nodesFocusable={false}
      edgesFocusable={false}
      elementsSelectable={false}
      deleteKeyCode={null}
      onlyRenderVisibleElements={nodes.length > MANY}
      minZoom={0.2}
      maxZoom={1.5}
    >
      <Background gap={16} size={1.5} color="var(--border-strong)" />
      {legend ? <Panel position="top-left" className="m-3.5!">{legend}</Panel> : null}
      <FlowZoom labels={labels} small={small} onSmall={setSmall} />
      {small ? <MiniMap
        pannable
        zoomable
        ariaLabel={labels.overview}
        className="m-4! overflow-hidden rounded-(--radius-surface) border border-border max-md:hidden"
        bgColor="var(--card)"
        nodeColor={minimapColor}
        nodeBorderRadius={16}
        maskColor="color-mix(in srgb, var(--canvas) 60%, transparent)"
        maskStrokeColor="var(--primary)"
        maskStrokeWidth={1.5}
      /> : null}
    </ReactFlow>
    </div>
  )
}

function FlowZoom({ labels, small, onSmall }: { labels: FlowLabels; small: boolean; onSmall: (on: boolean) => void }) {
  const { zoomIn, zoomOut, fitView } = useReactFlow()
  const { zoom } = useViewport()
  const duration = () => (calm() ? 0 : 200)
  return (
    <Panel
      position="bottom-left"
      className="m-4! flex items-center gap-0.5 rounded-(--radius-surface) border border-border bg-(--card) p-0.75"
    >
      <Button variant="ghost" size="icon" aria-label={labels.zoomOut} onClick={() => void zoomOut({ duration: duration() })}>
        <Icon name={ZoomOutIcon} />
      </Button>
      <span className="w-11 text-center font-mono text-caption text-foreground">{Math.round(zoom * 100)}%</span>
      <Button variant="ghost" size="icon" aria-label={labels.zoomIn} onClick={() => void zoomIn({ duration: duration() })}>
        <Icon name={ZoomInIcon} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={labels.fit}
        onClick={() => void fitView({ maxZoom: 1, padding: 0.06, duration: duration() })}
      >
        <Icon name={Maximize01Icon} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="max-md:hidden"
        aria-label={labels.overview}
        aria-pressed={small}
        onClick={() => onSmall(!small)}
      >
        <Icon name={MapsIcon} />
      </Button>
    </Panel>
  )
}

/** What the map's lines mean, over its corner. */
function FlowLegend({ items, className }: { items: { label: ReactNode; dashed?: boolean; change?: FlowChange; tone?: 'primary' | 'success' | 'warning' }[]; className?: string }) {
  return (
    <ul
      className={cn(
        'm-0 flex list-none items-center gap-3 rounded-(--radius-surface) border border-border bg-(--card) px-2.5 py-1.5 text-caption text-foreground',
        className,
      )}
    >
      {items.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a legend is a fixed list
        <li key={i} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" data-change={item.change}
            data-tone={item.tone}
            className={cn(
              'w-3.5 border-t-2 border-border-strong data-[change=added]:border-success data-[change=modified]:border-warning data-[change=removed]:border-invalid data-[tone=primary]:border-primary data-[tone=success]:border-success data-[tone=warning]:border-warning',
              item.dashed && 'border-dashed',
            )} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

/**
 * The column beside the map that tells about what is chosen on it. It opens when something is chosen and, if that is
 * what opened it, closes when nothing is any more; its button folds it to give the map the room, and brings it back.
 */
function FlowPanel({
  label,
  labels,
  chosen,
  defaultOpen = true,
  children,
}: {
  label: string
  labels: { open: string; close: string }
  /** The id of what is chosen on the map; null when nothing is. */
  chosen: string | null
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen || chosen !== null)
  const now = useRef(open)
  /** Opened by a choice, not by hand: it goes with the choice. */
  const lent = useRef(false)
  const turn = (next: boolean, byChoice: boolean) => {
    lent.current = next && byChoice
    now.current = next
    setOpen(next)
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new choice moves it
  useEffect(() => {
    if (chosen !== null && !now.current) turn(true, true)
    if (chosen === null && lent.current) turn(false, false)
  }, [chosen])
  const button = (
    <Button
      variant={open ? 'ghost' : 'outline'}
      size="icon-sm"
      aria-label={open ? labels.close : labels.open}
      aria-expanded={open}
      className="absolute end-3 top-3 z-10"
      onClick={() => turn(!open, false)}
    >
      <Icon name={PanelRightIcon} />
    </Button>
  )
  if (!open) return <div className="relative w-0 flex-none">{button}</div>
  return (
    <aside data-slot="flow-panel" aria-label={label} className="relative flex w-90 flex-none flex-col border-s border-border">
      {button}
      <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto p-5 [&>*]:flex-none [&>:first-child]:pe-8">{children}</div>
    </aside>
  )
}

/** Whether lines can be drawn by hand on this map: its nodes then show where one starts. */
const Linkable = createContext(false)

/** The map. It fills the box it is in, which needs a height. */
function Flow(props: FlowProps) {
  return (
    <ReactFlowProvider>
      <Linkable value={Boolean(props.onLink)}>
        <FlowCanvas {...props} />
      </Linkable>
    </ReactFlowProvider>
  )
}

/** The invisible points on both sides where edges leave and arrive. */
function FlowPorts({ row }: { row?: string }) {
  const id = (name: string) => (row ? `${name}:${row}` : name)
  const port = 'pointer-events-none! size-1! min-h-0! min-w-0! border-0! opacity-0'
  return (
    <>
      <Handle type="target" id={id('start-in')} position={Position.Left} className={port} />
      <Handle type="source" id={id('start-out')} position={Position.Left} className={port} />
      <Handle type="source" id={id('end-out')} position={Position.Right} className={port} />
      <Handle type="target" id={id('end-in')} position={Position.Right} className={port} />
      {use(Linkable) ? (
        <Handle
          type="source"
          id={id('draw')}
          position={Position.Right}
          data-slot="flow-draw"
          className="right-1! size-3! min-h-0! min-w-0! [transform:translate(0,-50%)]! rounded-full! border-2! border-(--card)! bg-(--primary)! opacity-0 group-hover/ports:opacity-100 max-md:hidden"
        />
      ) : null}
    </>
  )
}

/** The colour of a node's kind (its icon and its name in small capitals), the boards' own. */
type FlowTone = 'ink' | 'primary' | 'warning' | 'success'
const tones: Record<FlowTone, string> = {
  ink: 'text-foreground',
  primary: 'text-(--primary)',
  warning: 'text-(--warning)',
  success: 'text-(--success)',
}

type FlowNodeProps = Omit<ComponentProps<'div'>, 'title'> & {
  icon: IconName | ComponentProps<typeof Icon>['name']
  tone?: FlowTone
  /** What it is, in small capitals: «Regola · r_07». */
  kind: ReactNode
  /** At the end of the kind's line: a Badge. */
  status?: ReactNode
  title: ReactNode
  selected?: boolean
  /** The engine finds an error (red edge) or a warning (amber edge) in it, or that it holds (green edge): say which with `status` too. */
  state?: 'error' | 'warning' | 'success'
  /** What a version did to it: its edge and a light wash say it, with `status` in words; a removed one is struck out. */
  change?: FlowChange
  /** Not linked to what is chosen: it steps back. */
  dim?: boolean
  onSelect?: () => void
  /** Its title keeps to one line (a name), or has room for two (a sentence). */
  lines?: 1 | 2
}

// `data-chosen` and `data-finding`, not `data-selected` and `data-state`: other primitives look for those two with
// `:has()`, and the browser would restyle the whole page at every click (150 ms on a map of 200 nodes).
function FlowNode({ icon, tone = 'ink', kind, status, title, selected, state, change, dim, onSelect, lines = 2, className, children, ...props }: FlowNodeProps) {
  return (
      <div
        data-slot="flow-node"
        data-chosen={selected || undefined}
        data-finding={state}
        data-change={change}
        data-dim={dim || undefined}
        className={cn(
          'relative rounded-(--radius-surface) border border-border-strong bg-(--card) text-foreground transition-opacity duration-150 motion-reduce:transition-none',
          // Stepping back fades its words, not the card: the lines under it would show through.
          'data-dim:border-border data-dim:[&>*]:opacity-45 data-[finding=error]:border-invalid data-[finding=warning]:border-warning data-[finding=success]:border-success',
          'data-[change=added]:border-success data-[change=added]:bg-[color-mix(in_srgb,var(--success-soft)_45%,var(--card))] data-[change=modified]:border-warning data-[change=modified]:bg-[color-mix(in_srgb,var(--warning-soft)_45%,var(--card))] data-[change=removed]:border-dashed data-[change=removed]:border-invalid data-[change=removed]:bg-[color-mix(in_srgb,var(--destructive-soft)_45%,var(--card))]',
          'data-chosen:border-primary data-chosen:ring-3 data-chosen:ring-(--primary)/30',
          'data-[change=proposed]:border-primary data-[change=proposed]:ring-3 data-[change=proposed]:ring-(--primary)/30',
          // Where the line being drawn would arrive.
          '[[data-drawing]_&]:hover:border-primary [[data-drawing]_&]:hover:ring-3 [[data-drawing]_&]:hover:ring-(--primary)/30',
          className,
        )}
        {...props}
      >
        <div className="group/ports relative">
          <FlowPorts />
          <button
            type="button"
            aria-pressed={selected ?? false}
            onClick={onSelect}
            data-lines={lines}
            className="flex min-h-19 data-[lines=1]:min-h-14.5 w-full cursor-pointer flex-col gap-1.5 rounded-(--radius-surface) border-0 bg-transparent px-3 py-2.5 text-start outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring)"
          >
            <span className="flex h-5.5 w-full items-center gap-2">
              <span className={cn('inline-flex min-w-0 items-center gap-2 font-mono text-mono-label uppercase', tones[tone])}>
                <Icon name={icon} size={15} />
                <span className="truncate">{kind}</span>
              </span>
              {status ? <span className="ms-auto inline-flex flex-none gap-1">{status}</span> : null}
            </span>
            <span className={cn('w-full text-label font-medium leading-4.5', lines === 1 ? 'truncate' : 'line-clamp-2', change === 'removed' && 'line-through')}>{title}</span>
          </button>
        </div>
        {children}
      </div>
  )
}

/** A small node of one line, round at its ends: what nodes pass to one another (board D39). With `state`, nobody provides it. */
function FlowPill({
  icon,
  title,
  selected,
  state,
  dim,
  onSelect,
}: Pick<FlowNodeProps, 'icon' | 'title' | 'selected' | 'dim' | 'onSelect'> & { state?: 'error' }) {
  return (
    <div
      data-slot="flow-pill"
      data-chosen={selected || undefined}
      data-finding={state}
      data-dim={dim || undefined}
      className={cn(
        'relative rounded-full border border-success bg-(--success-soft) text-success transition-opacity duration-150 motion-reduce:transition-none',
        'data-[finding=error]:border-invalid data-[finding=error]:bg-(--destructive-soft) data-[finding=error]:text-invalid',
        'data-dim:border-border data-dim:bg-(--card) data-dim:[&>button]:opacity-45',
        'data-chosen:border-primary data-chosen:ring-3 data-chosen:ring-(--primary)/30',
      )}
    >
      <FlowPorts />
      <button
        type="button"
        aria-pressed={selected ?? false}
        onClick={onSelect}
        className="flex h-8.5 w-full cursor-pointer items-center gap-1.5 rounded-full border-0 bg-transparent px-3 text-start text-label font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring)"
      >
        <Icon name={icon} size={14} />
        <span className="truncate">{title}</span>
      </button>
    </div>
  )
}

/**
 * Where lines meet and become one (board D37): AND, OR, NOT in small capitals on a pill, 56 by 30px. Green when what
 * comes out of it is true, red when a part of it is wrong, ink while it is false or not known yet.
 */
function FlowJoint({
  state,
  selected,
  onSelect,
  children,
}: Pick<FlowNodeProps, 'selected' | 'onSelect'> & { state?: 'success' | 'error'; children: ReactNode }) {
  return (
    <div
      data-slot="flow-joint"
      data-chosen={selected || undefined}
      data-finding={state}
      className={cn(
        'relative rounded-full bg-foreground text-background data-[finding=error]:bg-invalid data-[finding=success]:bg-success',
        'data-chosen:ring-3 data-chosen:ring-(--primary)/30',
      )}
    >
      <FlowPorts />
      <button
        type="button"
        aria-pressed={selected ?? false}
        onClick={onSelect}
        className="flex h-7.5 w-full cursor-pointer items-center justify-center rounded-full border-0 bg-transparent font-mono text-mono-label outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ring)"
      >
        {children}
      </button>
    </div>
  )
}

/** A line of a node: a name and its value in mono over a hairline; with `id`, edges can reach it; with `onSelect`, it is chosen on its own. */
function FlowNodeRow({
  id,
  label,
  selected,
  state,
  change,
  onSelect,
  children,
}: {
  id?: string
  label: ReactNode
  selected?: boolean
  state?: 'error' | 'warning'
  change?: FlowChange
  onSelect?: () => void
  children?: ReactNode
}) {
  const line = cn(
    'flex h-7.5 w-full items-center justify-between gap-3 border-0 bg-transparent px-3 text-start text-caption text-foreground',
    selected && 'bg-(--primary-subtle)',
    state === 'error' && 'text-invalid',
    state === 'warning' && 'text-warning',
    change === 'added' && 'text-success',
    change === 'modified' && 'text-warning',
    change === 'removed' && 'text-invalid line-through',
  )
  const words = (
    <>
      <span className="max-w-3/5 flex-none truncate">{label}</span>
      <span className={cn('min-w-0 truncate font-mono', change ? 'text-current' : 'text-muted-foreground')}>{children}</span>
    </>
  )
  return (
    <div data-slot="flow-node-row" data-row={id} className="group/ports relative overflow-hidden border-t border-(--surface-sunken) last:rounded-b-(--radius-surface)">
      {id ? <FlowPorts row={id} /> : null}
      {onSelect ? (
        <button
          type="button"
          aria-pressed={selected ?? false}
          onClick={onSelect}
          className={cn(line, 'cursor-pointer outline-none hover:bg-accent [[data-drawing]_&]:hover:bg-(--primary-subtle) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--ring)')}
        >
          {words}
        </button>
      ) : (
        <span className={line}>{words}</span>
      )}
    </div>
  )
}

export type { FlowChange, FlowEdgeItem, FlowEdgeState, FlowLabels, FlowNodeItem, FlowTitleItem, FlowTone }
export { Flow, FlowJoint, FlowLegend, FlowNode, FlowNodeRow, FlowPanel, FlowPill, flowDrag }
