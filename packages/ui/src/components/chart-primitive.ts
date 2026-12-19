import { definePrimitive } from '@ui-sdk/core'

type ChartRow = Record<string, unknown>
type ChartSeries = { key: string; label: string }

type ChartOptions = {
  data?: ChartRow[]
  series?: ChartSeries[]
}

type ChartState = { data: ChartRow[]; series: ChartSeries[] }

// A value read out: a number in English format, a range ([low, high], a forecast's band) as "low–high".
const spoken = (value: unknown): string => {
  if (Array.isArray(value) && value.length === 2) return value[0] === value[1] ? spoken(value[0]) : `${spoken(value[0])}–${spoken(value[1])}`
  return typeof value === 'number' ? value.toLocaleString('en') : String(value)
}

const chart = definePrimitive({
  name: 'chart',
  options: { data: 'list', series: 'list' },
  state: (options: ChartOptions): ChartState => ({
    data: options.data ?? [],
    series: options.series ?? [],
  }),
  sync: (options) => ({ data: options.data ?? [], series: options.series ?? [] }),
  api: (context) => ({
    /**
     * Each data point as an item: its category as the value, and a line that
     * reads it out, like { value: "June", label: "June: Print 4,210, Digital 2,380" }.
     */
    items: () => {
      const { data, series } = context.store.get()
      const keys = new Set(series.map((s) => s.key))
      return data.map((row) => {
        const category = Object.keys(row).find((key) => !keys.has(key))
        const value = category ? String(row[category]) : ''
        const values = series
          .filter((s) => row[s.key] !== undefined && row[s.key] !== null)
          .map((s) => `${s.label} ${spoken(row[s.key])}`)
        return { value, label: `${value}: ${values.join(', ')}` }
      })
    },
  }),
  slots: (slot) => ({
    root: slot({
      role: 'figure',
      state: (state) => ({ series: state.series }),
      attrs: () => ({ 'data-slot': 'chart' }),
    }),
  }),
  agent: { items: (api) => api.items() },
})

export type { ChartOptions, ChartRow, ChartSeries }
export { chart }
