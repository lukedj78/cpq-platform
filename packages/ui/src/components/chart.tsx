'use client'

import { type ChartRow, chart } from '@cpq-platform/ui/components/chart-primitive'
import { cn } from '@cpq-platform/ui/lib/cn'
// shadcn's Chart over Recharts v3: ChartContainer gives every series a
// --color-<key> variable from the config, and the tooltip and legend read the
// config's labels and icons. Two additions: colors may come from the design's
// --chart-1 … --chart-5 tokens, and the figure registers on the agent bridge
// with its data, so an agent can read the numbers behind the picture.
import { createParts } from '@ui-sdk/react/primitive'
import {
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  createContext,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type RefObject,
  use,
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
} from 'react'
import * as Recharts from 'recharts'

type ChartConfig = Record<
  string,
  {
    label?: ReactNode
    icon?: ComponentType
  } & (
    | { color?: string; theme?: never }
    /** A color for light designs and one for dark ones, picked by the design's color-scheme. */
    | { color?: never; theme: { light: string; dark: string } }
  )
>

const parts = createParts(chart, { root: 'div' })

const chartClass = [
  'c-chart flex justify-center aspect-[16/9] w-full text-muted-foreground text-caption',
  // A round chart (pie, radar, radial) keeps a square, centered and no taller than the card wants; a chart across a
  // whole row takes a set height instead of 16:9; a half ring needs only the top half of the square.
  'data-[shape=square]:aspect-square data-[shape=square]:max-h-[250px] data-[shape=square]:mx-auto data-[shape=wide]:aspect-auto data-[shape=wide]:h-[250px]',
  'data-[shape=half]:aspect-[2/1] data-[shape=half]:max-w-[250px] data-[shape=half]:mx-auto',
  // Recharts' own pieces, in the design's tokens.
  '[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-polar-angle-axis-tick_text]:fill-muted-foreground [&_.recharts-label]:fill-muted-foreground',
  '[&_.recharts-cartesian-grid_line]:stroke-border-muted [&_.recharts-polar-grid_:is(line,polygon,circle)]:stroke-border-muted',
  '[&_.recharts-cartesian-axis-line]:stroke-border [&_.recharts-reference-line_line]:stroke-border [&_.recharts-curve.recharts-tooltip-cursor]:stroke-border [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-accent',
  '[&_.recharts-radial-bar-background-sector]:fill-(--track)',
  '[&_:is(.recharts-layer,.recharts-sector):focus]:outline-none [&_.recharts-surface:focus:not(:focus-visible)]:outline-none',
  '[&_.recharts-surface:focus-visible]:outline-2 [&_.recharts-surface:focus-visible]:outline-solid [&_.recharts-surface:focus-visible]:outline-(--ring) [&_.recharts-surface:focus-visible]:outline-offset-2 [&_.recharts-surface:focus-visible]:rounded-(--radius-sm)',
  // A value printed on the chart in the text color; inside a bar, in the bar's text color. Labels around a pie, and
  // a number in the middle of a donut or a ring.
  '[&_.c-chart-label]:fill-foreground [&_text.c-chart-label]:fill-foreground [&_.c-chart-label-inside]:fill-[var(--chart-1-foreground,var(--background))] [&_text.c-chart-label-inside]:fill-[var(--chart-1-foreground,var(--background))]',
  '[&_.recharts-pie-label-text]:fill-foreground [&_.c-chart-center-value]:fill-foreground [&_.c-chart-center-value]:text-[30px] [&_.c-chart-center-value]:font-label [&_.c-chart-center-label]:fill-muted-foreground',
  // A ring behind a radial bar: the track, then the card's color inside it. A radar grid tinted with the first
  // series. Stacked radial bars part with a line in the card's color.
  '[&_.recharts-polar-grid-concentric>.c-chart-ring]:stroke-none [&_.recharts-polar-grid-concentric>.c-chart-ring:first-child]:fill-(--track) [&_.recharts-polar-grid-concentric>.c-chart-ring:last-child]:fill-(--card)',
  '[&_.c-chart-grid-fill]:fill-(--chart-1) [&_.c-chart-grid-fill]:[fill-opacity:0.2] [&_.c-chart-gap_.recharts-sector]:stroke-(--card) [&_.c-chart-gap_.recharts-sector]:stroke-2',
  // Labels on the series colors, in order: each in its series' text color (--chart-N-fg), or the page color.
  // Recharts puts the class on the group of labels (radial bars) or on each label (pie).
  '[&_:is(.c-chart-on-series>:nth-child(5n+1),.c-chart-on-series:nth-child(5n+1))]:fill-[var(--chart-1-foreground,var(--background))]',
  '[&_:is(.c-chart-on-series>:nth-child(5n+2),.c-chart-on-series:nth-child(5n+2))]:fill-[var(--chart-2-foreground,var(--background))]',
  '[&_:is(.c-chart-on-series>:nth-child(5n+3),.c-chart-on-series:nth-child(5n+3))]:fill-[var(--chart-3-foreground,var(--background))]',
  '[&_:is(.c-chart-on-series>:nth-child(5n+4),.c-chart-on-series:nth-child(5n+4))]:fill-[var(--chart-4-foreground,var(--background))]',
  '[&_:is(.c-chart-on-series>:nth-child(5n+5),.c-chart-on-series:nth-child(5n+5))]:fill-[var(--chart-5-foreground,var(--background))]',
  // A pie's slices part with a line in the card's color, not Recharts' white (which shows in a dark design).
  '[&_.recharts-pie-sector_.recharts-sector]:stroke-(--card)',
  // Keyframery's chart coming in, in CSS so it follows the motion style and reduced motion (turn Recharts' own off
  // with isAnimationActive={false}, or the two add up): the grid and the axes fade in (560ms); each bar grows from
  // its base, 26ms after the one before (720ms, glide); a bar laid across grows from its start (.c-chart-bar-x on
  // the Bar); an area or a line is drawn from left to right (1100ms); a pie or a ring sweeps round (900ms); a radar
  // opens from its middle; the number in a donut rises (360ms).
  '[&_:is(.recharts-cartesian-grid,.recharts-cartesian-axis,.recharts-polar-grid,.recharts-polar-angle-axis)]:[--kit-rise-y:0px] [&_:is(.recharts-cartesian-grid,.recharts-cartesian-axis,.recharts-polar-grid,.recharts-polar-angle-axis)]:[--kit-rise-blur:0px] [&_:is(.recharts-cartesian-grid,.recharts-cartesian-axis,.recharts-polar-grid,.recharts-polar-angle-axis)]:animate-[kit-rise_calc(560ms*var(--motion-speed))_var(--ease-out)_backwards]',
  '[&_.recharts-bar-rectangle]:[transform-box:fill-box] [&_.recharts-bar-rectangle]:origin-bottom [&_.recharts-bar-rectangle]:animate-[kit-grow-y_calc(720ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),24)-1)*26ms*var(--motion-speed))_backwards]',
  '[&_.c-chart-bar-x_.recharts-bar-rectangle]:origin-left [&_.c-chart-bar-x_.recharts-bar-rectangle]:animate-[kit-grow-x_calc(720ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),24)-1)*26ms*var(--motion-speed))_backwards]',
  '[&_:is(.recharts-area,.recharts-line)]:animate-[kit-chart-draw_calc(1100ms*var(--motion-speed))_var(--ease-glide)_backwards]',
  '[&_.recharts-pie]:[mask-image:conic-gradient(#000_var(--kit-chart-sweep),transparent_0)] [&_.recharts-pie]:[mask-mode:alpha] [&_.recharts-pie]:animate-[kit-chart-sweep_calc(900ms*var(--motion-speed))_var(--ease-glide)_both]',
  '[&_.recharts-radar]:[transform-box:fill-box] [&_.recharts-radar]:origin-center [&_.recharts-radar]:[--kit-pop-from:0.4] [&_.recharts-radar]:animate-[kit-pop_calc(720ms*var(--motion-speed))_var(--ease-glide)_backwards]',
  '[&_:is(.c-chart-center-value,.c-chart-center-label)]:[--kit-rise-y:6px] [&_:is(.c-chart-center-value,.c-chart-center-label)]:[--kit-rise-blur:3px] [&_:is(.c-chart-center-value,.c-chart-center-label)]:animate-[kit-rise_calc(360ms*var(--motion-speed))_var(--ease-glide)_calc(300ms*var(--motion-speed))_backwards]',
  // A bar below zero grows down from the line (a Cell with .c-chart-bar-down); a reference line fades in with the
  // axes; labels on the marks rise once their marks are in (500ms on).
  '[&_.recharts-bar-rectangle:has(.c-chart-bar-down)]:origin-top',
  '[&_.recharts-reference-line]:[--kit-rise-y:0px] [&_.recharts-reference-line]:[--kit-rise-blur:0px] [&_.recharts-reference-line]:animate-[kit-rise_calc(560ms*var(--motion-speed))_var(--ease-out)_calc(300ms*var(--motion-speed))_backwards]',
  '[&_:is(.recharts-label-list,.recharts-pie-labels)]:[--kit-rise-y:4px] [&_:is(.recharts-label-list,.recharts-pie-labels)]:[--kit-rise-blur:2px] [&_:is(.recharts-label-list,.recharts-pie-labels)]:animate-[kit-rise_calc(360ms*var(--motion-speed))_var(--ease-glide)_calc(500ms*var(--motion-speed))_backwards]',
  // A forecast (approved board C5): the line ahead of today dashed (.c-chart-forecast on the Line), its range a band in
  // the series' color at 16% with no edge (.c-chart-band on an Area whose value is [low, high]). Both come in once the
  // actual line is drawn.
  '[&_.c-chart-forecast_.recharts-line-curve]:[stroke-dasharray:5_4] [&_.c-chart-band_.recharts-area-area]:[fill-opacity:0.16] [&_.c-chart-band_.recharts-area-curve]:stroke-none',
  '[&_:is(.c-chart-forecast.recharts-line,.c-chart-band.recharts-area)]:[animation-delay:calc(700ms*var(--motion-speed))]',
  // Half a ring sweeps from its left end over the top (the ring's centre is the middle of its base).
  'data-[shape=half]:[&_.recharts-pie]:[mask-image:conic-gradient(from_-90deg_at_50%_100%,#000_calc(var(--kit-chart-sweep)/2),transparent_0)]',
  // A radial bar fills round from the top, as the pie (its track is drawn at once).
  '[&_.recharts-radial-bar-sectors]:[mask-image:conic-gradient(#000_var(--kit-chart-sweep),transparent_0)] [&_.recharts-radial-bar-sectors]:animate-[kit-chart-sweep_calc(900ms*var(--motion-speed))_var(--ease-glide)_both]',
  // A scatter's dots pop in, 20ms apart; a funnel's steps come down one after another (90ms); a treemap's blocks
  // settle in, 50ms apart.
  '[&_.recharts-scatter-symbol]:[transform-box:fill-box] [&_.recharts-scatter-symbol]:origin-center [&_.recharts-scatter-symbol]:[--kit-pop-from:0.2] [&_.recharts-scatter-symbol]:animate-[kit-pop_calc(420ms*var(--motion-speed))_var(--ease-bounce)_calc((min(sibling-index(),40)-1)*20ms*var(--motion-speed))_backwards]',
  '[&_.recharts-funnel-trapezoid]:[--kit-rise-y:-8px] [&_.recharts-funnel-trapezoid]:[--kit-rise-blur:4px] [&_.recharts-funnel-trapezoid]:animate-[kit-rise_calc(520ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),12)-1)*90ms*var(--motion-speed))_backwards]',
  '[&_.recharts-treemap-depth-1]:[transform-box:fill-box] [&_.recharts-treemap-depth-1]:origin-center [&_.recharts-treemap-depth-1]:[--kit-pop-from:0.92] [&_.recharts-treemap-depth-1]:[--kit-pop-blur:4px] [&_.recharts-treemap-depth-1]:animate-[kit-pop_calc(520ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),24)-1)*50ms*var(--motion-speed))_backwards]',
  'motion-reduce:[&_:is(.recharts-cartesian-grid,.recharts-cartesian-axis,.recharts-polar-grid,.recharts-polar-angle-axis,.recharts-bar-rectangle,.recharts-area,.recharts-line,.recharts-pie,.recharts-radar,.c-chart-center-value,.c-chart-center-label,.recharts-reference-line,.recharts-label-list,.recharts-pie-labels,.recharts-radial-bar-sectors,.recharts-scatter-symbol,.recharts-funnel-trapezoid,.recharts-treemap-depth-1)]:animate-none!',
  // Keyframery's chart: the tooltip glides to the next point in 420ms (Recharts sets the transition only while it
  // animates); the cursor fades in over 200ms and glides between points in 380ms; the dot on the hovered point pops
  // from 0.4 in 320ms on the bounce, fades in over 180ms and glides along with the cursor.
  'motion-safe:[&_.recharts-tooltip-wrapper[style*=transition]]:[transition:transform_calc(420ms*var(--motion-speed))_var(--ease-glide)]! motion-reduce:[&_.recharts-tooltip-wrapper]:transition-none!',
  // Its first showing lands in place (useTooltipLanding) and fades in, 4px up out of a 3px blur (220ms).
  '[&_.recharts-tooltip-wrapper[data-landing][data-landing]]:transition-none!',
  '[&_.recharts-tooltip-wrapper[data-shown]>*]:[--kit-rise-y:4px] [&_.recharts-tooltip-wrapper[data-shown]>*]:[--kit-rise-blur:3px] [&_.recharts-tooltip-wrapper[data-shown]>*]:animate-[kit-rise_calc(220ms*var(--motion-speed))_var(--ease-out)_backwards] motion-reduce:[&_.recharts-tooltip-wrapper>*]:animate-none!',
  '[&_.recharts-tooltip-cursor]:[--kit-rise-y:0px] [&_.recharts-tooltip-cursor]:[--kit-rise-blur:0px] [&_.recharts-tooltip-cursor]:animate-[kit-rise_calc(200ms*var(--motion-speed))_var(--ease-out)_backwards]',
  '[&_.recharts-tooltip-cursor]:[transition:d_calc(380ms*var(--motion-speed))_var(--ease-glide)]',
  '[&_.recharts-active-dot>*]:[transform-box:fill-box] [&_.recharts-active-dot>*]:origin-center [&_.recharts-active-dot>*]:[--kit-scale-from:0.4] [&_.recharts-active-dot>*]:[--kit-rise-y:0px] [&_.recharts-active-dot>*]:[--kit-rise-blur:0px]',
  '[&_.recharts-active-dot>*]:[animation:kit-scale-in_calc(320ms*var(--motion-speed))_var(--ease-bounce)_backwards,kit-rise_calc(180ms*var(--motion-speed))_var(--ease-out)_backwards]',
  '[&_.recharts-active-dot>*]:[transition:cx_calc(380ms*var(--motion-speed))_var(--ease-glide),cy_calc(380ms*var(--motion-speed))_var(--ease-glide)]',
  'motion-reduce:[&_:is(.recharts-tooltip-cursor,.recharts-active-dot>*)]:animate-none! motion-reduce:[&_:is(.recharts-tooltip-cursor,.recharts-active-dot>*)]:transition-none!',
].join(' ')

const tooltipClass = [
  'c-chart-tooltip grid gap-1.5 min-w-[8rem] py-2 px-2.5 border border-halo rounded-(--radius-sm) bg-popover shadow-popup text-foreground text-caption',
  'data-wide:min-w-[11rem]',
  // The parts a formatter draws too: a value with its unit, a swatch, a total.
  '[&_.c-chart-tooltip-name]:text-muted-foreground [&_.c-chart-tooltip-value]:ms-auto [&_.c-chart-tooltip-value]:ps-(--space-16) [&_.c-chart-tooltip-value]:font-[family-name:var(--font-mono)] [&_.c-chart-tooltip-value]:tabular-nums [&_.c-chart-tooltip-value]:font-label',
  '[&_.c-chart-tooltip-unit]:ms-0.5 [&_.c-chart-tooltip-unit]:text-muted-foreground [&_.c-chart-tooltip-unit]:font-[family-name:var(--font-sans)] [&_.c-chart-tooltip-unit]:[font-weight:normal]',
  '[&_.c-chart-swatch]:flex-none [&_.c-chart-swatch]:size-2.5 [&_.c-chart-swatch]:rounded-[calc(var(--radius-sm)/3)] [&_.c-chart-swatch]:bg-(--swatch)',
  '[&_.c-chart-tooltip-total]:flex [&_.c-chart-tooltip-total]:basis-full [&_.c-chart-tooltip-total]:items-baseline [&_.c-chart-tooltip-total]:mt-1 [&_.c-chart-tooltip-total]:pt-1.5 [&_.c-chart-tooltip-total]:border-t [&_.c-chart-tooltip-total]:border-border-muted [&_.c-chart-tooltip-total]:font-label',
  // Keyframery's tooltip opens from 0.86 in 320ms on the bounce while it fades in out of a 5px blur, from the corner
  // nearest the pointer.
  'origin-[var(--chart-tooltip-x,left)_var(--chart-tooltip-y,top)] [.recharts-tooltip-wrapper-left_&]:[--chart-tooltip-x:right] [.recharts-tooltip-wrapper-top_&]:[--chart-tooltip-y:bottom]',
  '[--kit-scale-from:0.86] [--kit-rise-y:0px] [--kit-rise-blur:5px]',
  '[animation:kit-scale-in_calc(320ms*var(--motion-speed))_var(--ease-bounce)_backwards,kit-rise_calc(220ms*var(--motion-speed))_var(--ease-out)_backwards] motion-reduce:animate-none!',
].join(' ')

const indicatorClass = {
  dot: 'size-2.5 rounded-(--radius-check) bg-(--indicator-color)',
  line: 'w-1 h-3.5 rounded-(--radius-check) bg-(--indicator-color)',
  dashed: 'w-0 h-3.5 border-s-2 border-dashed border-(--indicator-color) bg-transparent',
}

const colorOf = (entry: ChartConfig[string]) =>
  entry.theme ? `light-dark(${entry.theme.light}, ${entry.theme.dark})` : entry.color

function chartVariables(config: ChartConfig) {
  return Object.fromEntries(
    Object.entries(config)
      .filter(([, entry]) => colorOf(entry))
      .map(([key, entry]) => [`--color-${key}`, colorOf(entry)]),
  ) as CSSProperties
}

/** The same variables as a style rule, for charts styled from outside, like shadcn's. */
function ChartStyle({ id, config }: { id: string; config: ChartConfig }) {
  const rules = Object.entries(chartVariables(config))
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ')
  return rules ? <style>{`[data-chart="${id}"] { ${rules} }`}</style> : null
}

const labelText = (label: ReactNode, key: string) =>
  typeof label === 'string' || typeof label === 'number' ? String(label) : key

type ChartContainerProps = Omit<ComponentProps<'div'>, 'children'> & {
  config: ChartConfig
  /** One Recharts chart. Its `data` is what the agent reads, unless you pass `data`. */
  children: ReactElement
  data?: ChartRow[]
  /**
   * The frame's shape: 16:9 by default; square for a round chart (pie, radar, radial), at most 250px tall; wide for a
   * chart across a whole row, 250px tall; half for a half ring, the top half of a 250px square.
   */
  shape?: 'default' | 'square' | 'wide' | 'half'
  /** The size the chart draws at before its frame is measured, so the first paint isn't empty (shadcn's 320×200). */
  initialDimension?: { width: number; height: number }
}

const INITIAL_DIMENSION = { width: 320, height: 200 } as const

/** The frame for one chart: it sizes it, colors its series and names it. Give it aria-label. */
/**
 * Recharts shows its tooltip and moves it in one change, so the glide between points also flew it in from the
 * chart's corner the first time. When the tooltip goes from hidden to shown, this marks it for two frames
 * (data-landing: no transition, it lands where it belongs) and until it hides (data-shown: it fades in in place);
 * between points it glides as before.
 */
function useTooltipLanding(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = root.current
    if (!element) return
    const shown = new WeakMap<Element, boolean>()
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        const wrapper = record.target as HTMLElement
        if (!wrapper.classList?.contains('recharts-tooltip-wrapper')) continue
        const visible = wrapper.style.visibility !== 'hidden'
        const before = shown.get(wrapper) ?? false
        shown.set(wrapper, visible)
        if (visible && !before) {
          wrapper.setAttribute('data-landing', '')
          wrapper.setAttribute('data-shown', '')
          requestAnimationFrame(() => requestAnimationFrame(() => wrapper.removeAttribute('data-landing')))
        } else if (!visible) wrapper.removeAttribute('data-shown')
      }
    })
    observer.observe(element, { subtree: true, attributes: true, attributeFilter: ['style'] })
    return () => observer.disconnect()
  }, [root])
}

function ChartContainer({
  id,
  config,
  data,
  shape,
  initialDimension = INITIAL_DIMENSION,
  className,
  style,
  children,
  ...props
}: ChartContainerProps) {
  const root = useRef<HTMLDivElement>(null)
  useTooltipLanding(root)
  const uid = useId()
  const chartId = `chart-${id ?? uid.replace(/:/g, '')}`
  const rows =
    data ??
    (isValidElement<{ data?: ChartRow[] }>(children) ? children.props.data : undefined) ??
    []
  const series = Object.entries(config).map(([key, entry]) => ({
    key,
    label: labelText(entry.label, key),
  }))
  return (
    <ChartConfigContext value={config}>
      <parts.Root
        data-shape={shape === 'default' ? undefined : shape}
        {...props}
        ref={root}
        data={rows}
        series={series}
        data-chart={chartId}
        className={cn(chartClass, className)}
        style={{ ...chartVariables(config), ...(style as CSSProperties) }}
      >
        <Recharts.ResponsiveContainer initialDimension={initialDimension}>
          {children}
        </Recharts.ResponsiveContainer>
      </parts.Root>
    </ChartConfigContext>
  )
}

// --- The design's corner radius, for bars ------------------------------------------

const radiusFromDesign = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--radius-sm')) || 0
const watchDesign = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => observer.disconnect()
}

/**
 * The design's small radius in pixels (--radius-sm), for a Bar's `radius` prop: Recharts
 * draws bar corners into the path, where CSS can't reach. Follows the design as it changes.
 */
function useChartRadius(fallback = 4) {
  return useSyncExternalStore(watchDesign, radiusFromDesign, () => fallback)
}

// --- Config context for the tooltip and legend --------------------------------

const ChartConfigContext = createContext<ChartConfig>({})

function useChart() {
  return { config: use(ChartConfigContext) }
}

type PayloadItem = {
  name?: string | number
  dataKey?: string | number | ((row: unknown) => unknown)
  value?: unknown
  color?: string
  fill?: string
  payload?: Record<string, unknown>
  /** Recharts marks a series kept out of the tooltip with `type: "none"`. */
  type?: string
}

/**
 * A series' config entry, found as shadcn's getPayloadConfigFromPayload finds it: the key, or the string the item (or
 * its row) holds under the key, when the config has an entry by that name.
 */
function configFromPayload(config: ChartConfig, item: PayloadItem, key: string) {
  const own = (item as Record<string, unknown>)[key]
  const fromRow = item.payload?.[key]
  const named = typeof own === 'string' ? own : typeof fromRow === 'string' ? fromRow : key
  return named in config ? config[named] : config[key]
}

/** A tooltip row's series, as shadcn's: by `nameKey`, then the item's name, then its dataKey. */
function entryFor(config: ChartConfig, item: PayloadItem, nameKey?: string) {
  const name = `${nameKey ?? item.name ?? item.dataKey ?? 'value'}`
  return { name, entry: configFromPayload(config, item, name) }
}

// A value as the tooltip writes it: a number in the reader's format, a range ([low, high], a band) as "low–high".
const valueText = (value: unknown): string => {
  if (Array.isArray(value) && value.length === 2) return value[0] === value[1] ? valueText(value[0]) : `${valueText(value[0])}–${valueText(value[1])}`
  return typeof value === 'number' ? value.toLocaleString() : String(value)
}

const ChartTooltip = Recharts.Tooltip

type ChartTooltipContentProps = {
  active?: boolean
  payload?: readonly PayloadItem[]
  label?: ReactNode
  className?: string
  indicator?: 'dot' | 'line' | 'dashed'
  /** At least 11rem wide, for rows that hold a name, a value and a total. */
  wide?: boolean
  hideLabel?: boolean
  hideIndicator?: boolean
  labelKey?: string
  nameKey?: string
  /** The label's classes, as shadcn's. */
  labelClassName?: string
  /** One colour for every row's indicator, in place of each series' own (as shadcn's). */
  color?: string
  /** Draws the whole row, as in shadcn: the indicator is the formatter's to draw. */
  formatter?: (value: unknown, name: string, item: PayloadItem, index: number, payload: readonly PayloadItem[]) => ReactNode
  labelFormatter?: (label: ReactNode, payload: readonly PayloadItem[]) => ReactNode
}

/** The tooltip box: the label, then one row per series with its color, name and value. */
function ChartTooltipContent({
  active,
  payload,
  label,
  className,
  labelClassName,
  color,
  indicator = 'dot',
  wide,
  hideLabel = false,
  hideIndicator = false,
  labelKey,
  nameKey,
  formatter,
  labelFormatter,
}: ChartTooltipContentProps) {
  const { config } = useChart()
  if (!active || !payload?.length) return null

  // The label as shadcn's finds it: a string label named in the config takes its label; with labelKey, the config
  // entry that key (or the row's value under it) names. Where that finds nothing, the kit shows the row's own value
  // under labelKey, which shadcn leaves out.
  const first = payload[0]!
  const labelEntry = configFromPayload(config, first, `${labelKey ?? first.dataKey ?? first.name ?? 'value'}`)
  const rowValue = labelKey ? first.payload?.[labelKey] : undefined
  const shownLabel: ReactNode =
    !labelKey && typeof label === 'string'
      ? (config[label]?.label ?? label)
      : (labelEntry?.label ?? (labelKey ? (rowValue as ReactNode) : label))
  const rows = payload.filter((item) => item.type !== 'none')

  return (
    <div className={cn(tooltipClass, className)} data-indicator={indicator} data-wide={wide || undefined}>
      {!hideLabel && (labelFormatter || (shownLabel !== undefined && shownLabel !== null && shownLabel !== '')) && (
        <div className={cn('font-label', labelClassName)}>
          {labelFormatter ? labelFormatter(shownLabel, payload) : shownLabel}
        </div>
      )}
      <div className="grid gap-1">
        {rows.map((item, index) => {
          const { name, entry } = entryFor(config, item, nameKey)
          const indicatorColor = color ?? item.payload?.fill ?? item.color ?? item.fill
          const Icon = entry?.icon
          if (formatter && item.value !== undefined) {
            return (
              <div key={`${name}-${index}`} className="flex flex-wrap items-center gap-(--space-8) [&_svg]:size-3 [&_svg]:[--icon-size:12px] [&_svg]:text-muted-foreground">
                {formatter(item.value, name, item, index, payload)}
              </div>
            )
          }
          return (
            <div key={`${name}-${index}`} className="flex flex-wrap items-center gap-(--space-8) [&_svg]:size-3 [&_svg]:[--icon-size:12px] [&_svg]:text-muted-foreground">
              {Icon ? (
                <Icon />
              ) : (
                !hideIndicator && (
                  <span
                    className={cn('flex-none', indicatorClass[indicator])}
                    data-indicator={indicator}
                    style={{ '--indicator-color': indicatorColor } as CSSProperties}
                  />
                )
              )}
              <span className="c-chart-tooltip-name">{entry?.label ?? item.name}</span>
              {item.value !== undefined && (
                <span className="c-chart-tooltip-value">
                  {valueText(item.value)}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

const ChartLegend = Recharts.Legend

type ChartLegendContentProps = {
  payload?: readonly (PayloadItem & { value?: unknown })[]
  className?: string
  style?: CSSProperties
  hideIcon?: boolean
  nameKey?: string
  verticalAlign?: 'top' | 'middle' | 'bottom'
  /** `quiet`: a key set at the start in the quiet caption, 16px apart, right under what it names (a card's chart). */
  variant?: 'default' | 'quiet'
}

/** The legend: a swatch or the config's icon, and the series label. */
function ChartLegendContent({ payload, className, style, hideIcon = false, nameKey, verticalAlign = 'bottom', variant = 'default' }: ChartLegendContentProps) {
  const { config } = useChart()
  if (!payload?.length) return null
  // In the config's order, which is the order the series were described in.
  const order = Object.keys(config)
  const rank = (item: PayloadItem) => {
    const index = order.indexOf(entryFor(config, item, nameKey).name)
    return index === -1 ? order.length : index
  }
  const items = [...payload].sort((a, b) => rank(a) - rank(b))
  return (
    <ul
      className={cn(
        'flex flex-wrap items-center justify-center gap-x-(--space-16) gap-y-(--space-8) m-0 pt-(--space-8) px-0 pb-0 list-none data-[align=top]:pt-0 data-[align=top]:pb-(--space-8)',
        variant === 'quiet' && 'justify-start gap-4 pt-0 text-muted-foreground text-caption [&>li]:text-inherit',
        className,
      )}
      style={style}
      data-align={verticalAlign}
    >
      {items.map((item, index) => {
        const { name, entry } = entryFor(config, item, nameKey)
        const Icon = entry?.icon
        return (
          <li key={`${name}-${index}`} className="c-chart-legend-item flex items-center gap-1.5 text-foreground [&_svg]:size-3 [&_svg]:[--icon-size:12px]">
            {Icon && !hideIcon ? (
              <Icon />
            ) : (
              <span
                className={cn('flex-none', indicatorClass.dot)}
                data-indicator="dot"
                style={{ '--indicator-color': item.color } as CSSProperties}
              />
            )}
            {entry?.label ?? String(item.value ?? name)}
          </li>
        )
      })}
    </ul>
  )
}

// What the chart examples put on their card, outside the chart's own root.
/** The line under a chart: how the numbers moved, and over what. */
const chartFooter = 'c-chart-footer grid gap-1.5 text-sm'
const chartTrend = 'm-0 inline-flex items-center gap-(--space-8) font-label leading-none [&_svg]:size-4 [&_svg]:[--icon-size:16px]'
const chartNote = 'm-0 text-muted-foreground leading-none'
/** A series switch that shows its total, as in the interactive bar chart. */
const chartTotal = 'grid! h-auto! justify-items-start gap-0.5 py-1.5! text-start [&_strong]:text-foreground [&_strong]:text-body [&_strong]:font-label'
/** Round charts center their card's title and footer, as shadcn's do. */
const chartCardCenter = '[&_.c-card-header]:grid-cols-1 [&_.c-card-header]:justify-items-center [&_.c-card-header]:text-center [&_.c-chart-footer]:justify-items-center [&_.c-chart-footer]:text-center'

export type { ChartConfig, ChartContainerProps }
export {
  ChartConfigContext as ChartContext,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
  ChartTooltip,
  ChartTooltipContent,
  chartCardCenter,
  chartFooter,
  chartNote,
  chartTotal,
  chartTrend,
  useChart,
  useChartRadius,
}
