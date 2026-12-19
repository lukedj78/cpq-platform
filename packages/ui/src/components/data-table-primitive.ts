import { definePrimitive } from '@ui-sdk/core'

type Direction = 'asc' | 'desc' | 'none'

/** Where a column is pinned: the start (left), the end (right), or not at all. */
type PinSide = 'start' | 'end' | 'none'

/**
 * A column filter's value: text the cells contain, a number range as
 * `[min, max]` (either may be null), or a list of exact values.
 */
type FilterValue = string | number | [number | null, number | null] | string[]

/** The parts of a TanStack table this needs, so the primitive stays free of its generics. */
type TableHandle = {
  columns: () => {
    id: string
    label: string
    sortable: boolean
    filterable: boolean
    resizable?: boolean
    pinnable?: boolean
    movable?: boolean
    width?: number
  }[]
  sort: (columnId: string, direction: Direction) => void
  /** Filters the table: one column by id, or, without one, the table's own search. */
  filter: (value: FilterValue, columnId?: string) => boolean
  rows: () => { id: string; label: string; selected: boolean; text: string }[]
  allRows: () => { id: string; text: string }[]
  setSelected: (ids: string[], selected: boolean) => void
  clearSelection: () => void
  page: (index: number) => boolean
  resize?: (columnId: string, width: number) => number
  move?: (columnId: string, to: 'left' | 'right' | number) => void
  pin?: (columnId: string, side: PinSide) => void
  expandable?: () => string[]
  setExpanded?: (ids: string[] | 'all' | 'none', expanded: boolean) => void
}

type DataTableOptions = {
  getTable?: () => TableHandle | undefined
  /** A line that sums up the view, like "Sorted by Words, descending · page 1 of 3 · 2 selected". */
  summary?: string
}

type DataTableState = { summary: string }

/** Everything an agent may do with a table; each table offers the ones its people have. */
type DataTableAction = 'sort' | 'filter' | 'select' | 'page' | 'resizeColumn' | 'moveColumn' | 'pinColumn' | 'expand'

const ACTIONS: DataTableAction[] = ['sort', 'filter', 'select', 'page', 'resizeColumn', 'moveColumn', 'pinColumn', 'expand']

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

const SIDES: Record<string, PinSide> = { left: 'start', start: 'start', right: 'end', end: 'end', none: 'none', unpin: 'none' }

function createDataTablePrimitive(actions: DataTableAction[]) {
  return definePrimitive({
    name: 'data-table',
    options: { getTable: 'callback', summary: 'string' },
    // Controlled, so the agent's snapshot reports it like a value.
    controlled: ['summary'],
    state: (options: DataTableOptions): DataTableState => ({ summary: options.summary ?? '' }),
    sync: (options) => ({ summary: options.summary ?? '' }),
    api: (context) => {
      const table = () => context.options().getTable?.()
      const column = (name: string) =>
        table()
          ?.columns()
          .find((c) => normalize(c.id) === normalize(name) || normalize(c.label) === normalize(name))
      // A column for a new action, or an error that lists the ones that can.
      const columnFor = (name: string, can: 'resizable' | 'pinnable' | 'movable', what: string) => {
        const columns = table()?.columns() ?? []
        const found = column(name)
        if (found?.[can]) return found
        const names = columns.filter((c) => c[can]).map((c) => c.label)
        throw new Error(
          `${found ? `The ${found.label} column can't ${what}.` : `No column "${name}".`} Columns that can: ${names.join(', ') || 'none'}.`,
        )
      }
      // Rows by any of their text: "Night buses" finds the row whose title it is.
      const matching = (names: string[]) => {
        const rows = table()?.allRows() ?? []
        return names.flatMap((name) => {
          const wanted = name.trim().toLowerCase()
          const byId = rows.filter((row) => row.id === name)
          if (byId.length) return byId.map((row) => row.id)
          const exact = rows.filter((row) => row.text.toLowerCase().split(' · ').includes(wanted))
          return (exact.length ? exact : rows.filter((row) => row.text.toLowerCase().includes(wanted))).map(
            (row) => row.id,
          )
        })
      }
      const needs = (action: DataTableAction) => {
        if (!actions.includes(action)) throw new Error(`This table takes no ${action}.`)
        const handle = table()
        if (!handle) throw new Error('The table is not on the page.')
        return handle
      }
      return {
        /** Sorts by a column, named by its id or its header: "asc", "desc" or "none". */
        sort(columnName: string, direction: Direction = 'asc') {
          const found = column(columnName)
          if (!found?.sortable) return false
          table()?.sort(found.id, direction)
          return true
        },
        /**
         * Shows only the rows that match. Without a column, the table's search box
         * (every column, or the one it filters); with one, that column's filter:
         * text, a range as [min, max] or "10-50", or a list of values. An empty
         * value clears it.
         */
        filter(value: FilterValue, columnName?: string) {
          const handle = table()
          if (!handle) return false
          if (columnName === undefined || columnName === '') return handle.filter(value)
          const found = column(columnName)
          if (!found?.filterable) {
            const names = handle.columns().filter((c) => c.filterable).map((c) => c.label)
            throw new Error(`${found ? `The ${found.label} column doesn't filter.` : `No column "${columnName}".`} Columns that filter: ${names.join(', ') || 'none'}.`)
          }
          return handle.filter(value, found.id)
        },
        /** Selects rows by their text, "all", or "none". */
        select(rows: string[] | 'all' | 'none') {
          const handle = table()
          if (!handle) return false
          if (rows === 'none') {
            handle.clearSelection()
            return true
          }
          const ids = rows === 'all' ? handle.allRows().map((row) => row.id) : matching(rows)
          if (!ids.length) return false
          handle.setSelected(ids, true)
          return true
        },
        /** Goes to a page, counted from 1. */
        page(number: number) {
          if (!actions.includes('page')) throw new Error('This table shows every row on one page.')
          return table()?.page(number - 1) ?? false
        },
        /** Sets a column's width in pixels, within its limits; returns the width it took. */
        resizeColumn(columnName: string, width: number) {
          const handle = needs('resizeColumn')
          const found = columnFor(columnName, 'resizable', 'resize')
          if (!Number.isFinite(Number(width))) throw new Error('A width is a number of pixels, like 240.')
          return handle.resize!(found.id, Number(width))
        },
        /** Moves a column one place "left" or "right", or to a position counted from 1. */
        moveColumn(columnName: string, to: 'left' | 'right' | number) {
          const handle = needs('moveColumn')
          const found = columnFor(columnName, 'movable', 'move')
          const where = typeof to === 'string' && /^\d+$/.test(to) ? Number(to) : to
          if (where !== 'left' && where !== 'right' && typeof where !== 'number') {
            throw new Error('Move a column "left", "right", or to a position like 2.')
          }
          handle.move!(found.id, where)
          return true
        },
        /** Pins a column to the "left" or "right" edge, where it stays while the rest scrolls, or "none". */
        pinColumn(columnName: string, side: 'left' | 'right' | 'none' = 'left') {
          const handle = needs('pinColumn')
          const found = columnFor(columnName, 'pinnable', 'pin')
          const to = SIDES[String(side).toLowerCase()]
          if (!to) throw new Error('Pin a column "left", "right", or "none".')
          handle.pin!(found.id, to)
          return true
        },
        /**
         * Opens a row by its text, or "all", or "none"; `false` closes the row named. One row a step, as ui-sdk's
         * `expand` takes one item (since 0.1.0-beta.21 the bridge refuses a list before it gets here).
         */
        expand(row: string, expanded = true) {
          const handle = needs('expand')
          if (row === 'all' || row === 'none') {
            handle.setExpanded!(row, row === 'all')
            return true
          }
          const can = new Set(handle.expandable?.() ?? [])
          const ids = matching([row]).filter((id) => can.has(id))
          if (!ids.length) throw new Error(`No row that opens matches ${JSON.stringify(row)}.`)
          handle.setExpanded!(ids, expanded)
          return true
        },
        /** The rows on the current page, read out cell by cell. */
        items: () =>
          (table()?.rows() ?? []).map((row) => ({
            value: row.id,
            label: row.selected ? `${row.label} (selected)` : row.label,
          })),
      }
    },
    slots: (slot) => ({
      root: slot({
        role: 'region',
        state: (state) => ({ summary: state.summary }),
        attrs: () => ({ 'data-slot': 'data-table' }),
      }),
    }),
    agent: {
      actions: [...actions],
      items: (api) => api.items(),
    },
  })
}

/** Today's table: sort, filter, select and page. */
const dataTable = createDataTablePrimitive(['sort', 'filter', 'select', 'page'])

const made = new Map<string, typeof dataTable>([['sort,filter,select,page', dataTable]])

/** The primitive for a table that offers these actions, made once per set. */
function dataTableWith(actions: DataTableAction[]) {
  const list = ACTIONS.filter((action) => actions.includes(action))
  const key = list.join(',')
  let primitive = made.get(key)
  if (!primitive) {
    primitive = createDataTablePrimitive(list)
    made.set(key, primitive)
  }
  return primitive
}

export type { DataTableAction, DataTableOptions, Direction, FilterValue, PinSide, TableHandle }
export { dataTable, dataTableWith }
