'use client'

import { Button } from '@cpq-platform/ui/components/button'
import { Checkbox } from '@cpq-platform/ui/components/checkbox'
import {
  type DataTableAction,
  type Direction,
  dataTableWith,
  type FilterValue,
  type PinSide,
  type TableHandle,
} from '@cpq-platform/ui/components/data-table-primitive'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@cpq-platform/ui/components/dropdown-menu'
import { Field, FieldLabel } from '@cpq-platform/ui/components/field'
import { Icon } from '@cpq-platform/ui/components/icon'
import { Input } from '@cpq-platform/ui/components/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@cpq-platform/ui/components/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@cpq-platform/ui/components/table'
import { cn } from '@cpq-platform/ui/lib/cn'
// shadcn's Data Table on TanStack Table v9, as the shadcn guide builds it:
// sorting, a text filter, column visibility, row selection and pagination,
// with its reusable parts (DataTableColumnHeader, DataTablePagination,
// DataTableViewOptions). In addition, the table registers on the agent bridge,
// so an agent can sort, filter, select and turn pages by name.
//
// Opt-in, each on its TanStack feature: `density`, filters on several columns
// (`filterColumn` as a list, or `DataTableFilter` in `toolbar`), a search across
// every column (`globalFilter`), column resizing, pinning and reordering, rows
// that open (`renderExpanded`, `getSubRows`), and a pagination you replace or
// hide. Every control the table draws is named after the table, like
// "Article archive · Rows per page", so a page can hold several tables.
import {
  type Column,
  type ColumnDef,
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  constructFilterFn,
  createColumnHelper,
  createExpandedRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_arrIncludesSome,
  filterFn_equalsString,
  filterFn_includesString,
  filterFn_inNumberRange,
  globalFilteringFeature,
  type ReactTable,
  type Row,
  type RowData,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { bindDrag } from '@ui-sdk/core'
import { createParts } from '@ui-sdk/react/primitive'
import {
  type ComponentProps,
  type CSSProperties,
  createContext,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

const isRange = (value: unknown): value is [number | null, number | null] =>
  Array.isArray(value) && value.length === 2 && value.every((v) => v === null || typeof v === 'number')

const isEmptyFilter = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.every((v) => v === null || v === undefined || v === ''))

/**
 * The table's own filter: text the cell contains (as before), a number range
 * `[min, max]` (either may be null), or a list of exact values, any of which matches.
 */
const filterFn_dataTable = constructFilterFn({
  filter: (dataValue: unknown, filterValue: unknown) => {
    if (isRange(filterValue)) {
      const number = typeof dataValue === 'number' ? dataValue : Number.parseFloat(String(dataValue))
      if (Number.isNaN(number)) return false
      const [min, max] = filterValue
      return (min === null || number >= min) && (max === null || number <= max)
    }
    if (Array.isArray(filterValue)) {
      const cell = String(dataValue ?? '').toLowerCase()
      return filterValue.some((value) => String(value).toLowerCase() === cell)
    }
    if (typeof filterValue === 'number') return dataValue === filterValue
    return String(dataValue ?? '')
      .toLowerCase()
      .includes(String(filterValue).toLowerCase())
  },
  autoRemove: isEmptyFilter,
})

const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnOrderingFeature,
  columnPinningFeature,
  columnResizingFeature,
  columnSizingFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  expandedRowModel: createExpandedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
    inNumberRange: filterFn_inNumberRange,
    equalsString: filterFn_equalsString,
    arrIncludesSome: filterFn_arrIncludesSome,
    dataTable: filterFn_dataTable,
  },
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
})

type DataTableFeatures = typeof dataTableFeatures

/** shadcn's column helper, typed for this table's features: `createDataTableColumns<Article>()`. */
const createDataTableColumns = <TData extends RowData>() => createColumnHelper<DataTableFeatures, TData>()

// Columns filter with the table's own filter unless they name another; widths stay sensible.
const dataTableClass = [
  'grid gap-(--space-16) min-w-0',
  // One line per cell, like shadcn's whitespace-nowrap: a narrow table scrolls sideways.
  '[&_:is([data-slot=table-head],[data-slot=table-cell])]:whitespace-nowrap [&_:is([data-slot=table-head],[data-slot=table-cell])]:align-middle',
  // Wrapping cells read from the row's top, as a list of records with lines under their names does.
  'data-wrap:[&_[data-slot=table-cell]]:whitespace-normal data-wrap:[&_[data-slot=table-cell]]:align-top',
  '[&_[data-slot=table-row][data-state=selected]]:bg-accent [&_[data-column=select]]:w-11 [&_[data-column=expand]]:w-11',
  'data-[density=compact]:[&_:is([data-slot=table-head],[data-slot=table-cell])]:py-1 data-[density=comfortable]:[&_:is([data-slot=table-head],[data-slot=table-cell])]:py-5',
  // After Keyframery's data table: a new density glides the rows to their height (320ms), and the rows come in a
  // little slower than a plain table's (420ms, each 28ms after the one above).
  '[&_:is([data-slot=table-head],[data-slot=table-cell])]:[transition:padding_calc(320ms*var(--motion-speed))_var(--ease-glide)] motion-reduce:[&_:is([data-slot=table-head],[data-slot=table-cell])]:transition-none!',
  '[&_[data-slot=table-body]>tr]:animate-[kit-rise_calc(420ms*var(--motion-speed))_var(--ease-glide)_calc((min(sibling-index(),16)-1)*28ms*var(--motion-speed))_backwards]',
  // Resizable or pinned columns take their widths from the table, which is never narrower than its frame.
  'data-sized:[&_.c-table]:w-(--data-table-width) data-sized:[&_.c-table]:min-w-full data-sized:[&_.c-table]:table-fixed data-sized:[&_[data-slot=table-head]]:w-(--data-table-size)',
  'data-sized:[&_:is([data-slot=table-head],[data-slot=table-cell])]:overflow-hidden data-sized:[&_:is([data-slot=table-head],[data-slot=table-cell])]:text-ellipsis',
  '[&_[data-slot=table-head]:has(>.c-data-table-resize)]:relative',
  // Pinned columns stay put while the rest scrolls.
  '[&_[data-pinned]]:sticky [&_[data-pinned]]:z-1 [&_[data-pinned]]:bg-(--card) [&_[data-pinned=start]]:start-(--data-table-pin) [&_[data-pinned=end]]:end-(--data-table-pin)',
  '[&_[data-pinned=start][data-pin-edge]]:shadow-[inset_-1px_0_0_var(--border-muted)] [&_[data-pinned=end][data-pin-edge]]:shadow-[inset_1px_0_0_var(--border-muted)]',
  '[&_:is([data-slot=table-row][data-state=selected],[data-slot=table-body]>[data-slot=table-row]:hover)>[data-pinned]]:[background:linear-gradient(var(--accent),var(--accent)),var(--card)]',
  // Sub-rows indent their first data cell by their depth.
  '[&_[data-depth]>[data-slot=table-cell]:nth-child(2)]:ps-[calc(var(--data-table-depth)*var(--space-24))]',
].join(' ')

const filterField = 'grid gap-(--space-8) min-w-[10rem]'

// The grip on a header's right edge.
const resizeHandle = [
  'c-data-table-resize absolute inset-y-0 end-0 w-(--space-8) cursor-col-resize touch-none select-none',
  'focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-(--ring) focus-visible:-outline-offset-2',
  "after:content-[''] after:absolute after:inset-y-[25%] after:end-0 after:w-0.5 after:bg-border-muted",
  'after:transition-[background-color] after:duration-[calc(150ms*var(--motion-speed))] after:ease-out motion-reduce:after:transition-none',
  'hover:after:bg-border data-resizing:after:bg-border',
].join(' ')

const MIN_WIDTH = 48
const MAX_WIDTH = 800
const defaultColumn = { filterFn: 'dataTable', minSize: MIN_WIDTH, maxSize: MAX_WIDTH } as const

// One set of parts per set of agent actions, so each table offers only what its people can do.
const partsByPrimitive = new Map<ReturnType<typeof dataTableWith>, ReturnType<typeof makeParts>>()
const makeParts = (primitive: ReturnType<typeof dataTableWith>) => createParts(primitive, { root: 'div' })
function partsFor(actions: DataTableAction[]) {
  const primitive = dataTableWith(actions)
  let parts = partsByPrimitive.get(primitive)
  if (!parts) {
    parts = makeParts(primitive)
    partsByPrimitive.set(primitive, parts)
  }
  return parts
}

// --- The table's name, for its controls ---------------------------------------------

type FilterKind = 'text' | 'range' | 'select'

type DataTableContextValue = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: ReactTable<DataTableFeatures, any>
  /** The table's name, its aria-label. */
  label: string
  /** A control's name, prefixed with the table's: "Article archive · Rows per page". */
  name: (text: string) => string
  /** Whether "Move left" and "Move right" show in the column menus. */
  reorderable: boolean
  /** The kind of filter each column shows, so the agent's `filter` fills it the same way. */
  filters: Map<string, { kind: FilterKind; options?: string[] }>
}

const DataTableContext = createContext<DataTableContextValue | null>(null)

const plain = (text: string) => text

/** The name a control takes inside a table, or the bare text outside one. */
function useControlName() {
  return useContext(DataTableContext)?.name ?? plain
}

/**
 * The table around a part: its TanStack table, its name, and `name(text)`, which
 * prefixes a control's name with the table's. For a custom toolbar, cell or pagination:
 * `aria-label={name('Go to page 3')}`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a part reads the table whatever its rows are
function useDataTable<TData extends RowData = any>() {
  const context = useContext(DataTableContext)
  if (!context) throw new Error('useDataTable() works inside a DataTable.')
  return context as Omit<DataTableContextValue, 'table'> & { table: ReactTable<DataTableFeatures, TData> }
}

/** Visible text with the table's name before it, for screen readers and agents only. */
function Prefixed({ children }: { children: string }) {
  const context = useContext(DataTableContext)
  if (!context) return children
  return (
    <>
      <span className="sr-only">{`${context.label} ·`}</span> {children}
    </>
  )
}

// --- Reusable parts -------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyColumn = Column<DataTableFeatures, any, any>

/** A column that "Move left" and "Move right" can move: one with data, in the same pinned region. */
const canMove = <TData extends RowData>(column: Column<DataTableFeatures, TData, unknown>) => Boolean(column.accessorFn)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function movableNeighbours<TData extends RowData>(table: ReactTable<DataTableFeatures, TData>, column: Column<DataTableFeatures, TData, unknown>) {
  const side = column.getIsPinned()
  return table.getVisibleLeafColumns().filter((c) => canMove(c) && c.getIsPinned() === side)
}

/**
 * Moves a column among the visible columns that can move, in its pinned region:
 * one place `left` or `right`, or to a position counted from 1.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function moveColumn<TData extends RowData>(table: ReactTable<DataTableFeatures, TData>, columnId: string, to: 'left' | 'right' | number) {
  const column = table.getColumn(columnId)
  if (!column) throw new Error(`No column "${columnId}".`)
  const shown = movableNeighbours(table, column)
  const from = shown.findIndex((c) => c.id === columnId)
  const index = to === 'left' ? from - 1 : to === 'right' ? from + 1 : to - 1
  if (from < 0 || index < 0 || index >= shown.length) {
    throw new Error(
      to === 'left' || to === 'right'
        ? `The ${labelOf(column)} column is already the ${to === 'left' ? 'first' : 'last'} one.`
        : `Columns move to a position from 1 to ${shown.length}.`,
    )
  }
  if (index === from) return
  const target = shown[index]!.id
  const leaves = table.getAllLeafColumns().map((c) => c.id)
  const current = table.store.state.columnOrder ?? []
  const order = [...current.filter((id) => leaves.includes(id)), ...leaves.filter((id) => !current.includes(id))].filter(
    (id) => id !== columnId,
  )
  order.splice(order.indexOf(target) + (index > from ? 1 : 0), 0, columnId)
  table.setColumnOrder(order)
}

/**
 * A header that sorts its column: a menu with Asc, Desc and Hide. Where the
 * table pins columns it adds Pin left, Pin right and Unpin, and where it reorders
 * them, Move left and Move right. A column with none of these shows only its title.
 */
function DataTableColumnHeader<TData extends RowData, TValue>({
  column,
  title,
  className,
}: {
  column: Column<DataTableFeatures, TData, TValue>
  title: string
  className?: string
}) {
  const context = useContext(DataTableContext)
  const name = context?.name ?? plain
  const sortable = column.getCanSort()
  const pinnable = column.getCanPin()
  const movable = Boolean(context?.reorderable) && canMove(column as AnyColumn)
  if (!sortable && !pinnable && !movable) return <span className={className}>{title}</span>
  const sorted = column.getIsSorted()
  const pinned = column.getIsPinned()
  const neighbours = movable && context ? movableNeighbours(context.table, column as AnyColumn) : []
  const position = neighbours.findIndex((c) => c.id === column.id)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        variant="ghost"
        size="sm"
        className={cn(
          // A sortable header reads like any other header: same size, colour and case; only the arrow differs.
          '-ms-3 px-3 text-muted-foreground text-caption leading-label font-label [text-transform:var(--label-transform)] tracking-(--tracking-label) hover:text-foreground',
          className,
        )}
        aria-label={name(
          sortable
            ? `${title}, ${sorted === 'asc' ? 'sorted ascending' : sorted === 'desc' ? 'sorted descending' : 'not sorted'}`
            : `${title} column`,
        )}
      >
        {title}
        {/* After Keyframery's: once sorted, one arrow that turns over between ascending and descending (420ms, glide),
            fading in where the up-and-down mark was. */}
        {sortable && sorted ? (
          <Icon
            key="sorted"
            name="arrow-up"
            className={cn(
              '[transition:rotate_calc(420ms*var(--motion-speed))_var(--ease-glide),opacity_calc(420ms*var(--motion-speed))_var(--ease-out)] starting:opacity-0 motion-reduce:transition-none!',
              sorted === 'desc' && 'rotate-180',
            )}
          />
        ) : (
          <Icon key="unsorted" name={sortable ? 'chevrons-up-down' : 'chevron-down'} className="[transition:opacity_calc(420ms*var(--motion-speed))_var(--ease-out)] starting:opacity-0 motion-reduce:transition-none!" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {sortable && (
          <>
            <DropdownMenuItem value="asc" onClick={() => column.toggleSorting(false)}>
              Asc
            </DropdownMenuItem>
            <DropdownMenuItem value="desc" onClick={() => column.toggleSorting(true)}>
              Desc
            </DropdownMenuItem>
          </>
        )}
        {pinnable && (
          <>
            {sortable && <DropdownMenuSeparator />}
            {pinned !== 'start' && (
              <DropdownMenuItem value="pin-left" onClick={() => column.pin('start')}>
                Pin left
              </DropdownMenuItem>
            )}
            {pinned !== 'end' && (
              <DropdownMenuItem value="pin-right" onClick={() => column.pin('end')}>
                Pin right
              </DropdownMenuItem>
            )}
            {pinned && (
              <DropdownMenuItem value="unpin" onClick={() => column.pin(false)}>
                Unpin
              </DropdownMenuItem>
            )}
          </>
        )}
        {movable && context && (
          <>
            {(sortable || pinnable) && <DropdownMenuSeparator />}
            <DropdownMenuItem
              value="move-left"
              disabled={position <= 0}
              onClick={() => moveColumn(context.table, column.id, 'left')}
            >
              Move left
            </DropdownMenuItem>
            <DropdownMenuItem
              value="move-right"
              disabled={position < 0 || position >= neighbours.length - 1}
              onClick={() => moveColumn(context.table, column.id, 'right')}
            >
              Move right
            </DropdownMenuItem>
          </>
        )}
        {column.getCanHide() && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem value="hide" onClick={() => column.toggleVisibility(false)}>
              Hide
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** "View": a menu of checkboxes that show and hide the columns that can hide. */
function DataTableViewOptions<TData extends RowData>({ table }: { table: ReactTable<DataTableFeatures, TData> }) {
  const name = useControlName()
  const columns = table
    .getAllColumns()
    .filter((column) => typeof column.accessorFn !== 'undefined' && column.getCanHide())
  return (
    <DropdownMenu>
      <DropdownMenuTrigger variant="outline" size="sm" className="ms-auto" aria-label={name('View')}>
        <Icon name="sliders-horizontal" />
        View
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
          {columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              value={column.id}
              checked={column.getIsVisible()}
              onCheckedChange={(checked) => column.toggleVisibility(Boolean(checked))}
            >
              {labelOf(column)}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const PAGE_SIZES = ['10', '20', '25', '30', '40', '50']

/** "N of M row(s) selected", rows per page, "Page X of Y", and first, previous, next and last. */
function DataTablePagination<TData extends RowData>({
  table,
  pageSizes = PAGE_SIZES,
  pageSizeLabel = 'Rows per page',
}: {
  table: ReactTable<DataTableFeatures, TData>
  pageSizes?: string[]
  /** The words beside the page size, like "Results per page". */
  pageSizeLabel?: string
}) {
  const name = useControlName()
  const { pageIndex, pageSize } = table.state.pagination
  const pages = Math.max(table.getPageCount(), 1)
  return (
    <div className="flex flex-wrap items-center justify-between gap-(--space-16) text-sm">
      <p className="m-0 text-muted-foreground" aria-live="polite">
        {table.getFilteredSelectedRowModel().rows.length} of {table.getFilteredRowModel().rows.length}{' '}
        row(s) selected.
      </p>
      <div className="flex flex-wrap items-center gap-[var(--space-16)_var(--space-24)]">
        <Field orientation="horizontal" className="whitespace-nowrap [&_.c-select-trigger]:min-w-[5rem]">
          <FieldLabel>
            <Prefixed>{pageSizeLabel}</Prefixed>
          </FieldLabel>
          <Select
            value={String(pageSize)}
            onValueChange={(value) => value && table.setPageSize(Number(value))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {pageSizes.map((size) => (
                <SelectItem key={size} value={size}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <p className="m-0 font-label whitespace-nowrap">
          Page {pageIndex + 1} of {pages}
        </p>
        <div className="flex gap-(--space-8)">
          <Button
            variant="outline"
            size="icon"
            className="max-lg:hidden"
            aria-label={name('Go to first page')}
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.setPageIndex(0)}
          >
            <Icon name="chevron-first" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={name('Go to previous page')}
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <Icon name="chevron-left" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={name('Go to next page')}
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <Icon name="chevron-right" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="max-lg:hidden"
            aria-label={name('Go to last page')}
            disabled={!table.getCanNextPage()}
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
          >
            <Icon name="chevron-last" />
          </Button>
        </div>
      </div>
    </div>
  )
}

/**
 * The checkbox column from shadcn's example: one box per row, and one in the
 * header for the whole page (mixed while some are checked). `rowLabel` names
 * each row's box, like "Select The quarry issue".
 */
function selectColumn<TData extends RowData>(rowLabel: (row: TData) => string): ColumnDef<DataTableFeatures, TData> {
  return createDataTableColumns<TData>().display({
    id: 'select',
    header: ({ table }) => <SelectAllBox table={table} />,
    cell: ({ row }) => <SelectRowBox row={row} label={rowLabel(row.original)} />,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    enablePinning: false,
    size: 44,
  }) as ColumnDef<DataTableFeatures, TData>
}

function SelectAllBox({
  table,
}: {
  table: {
    getIsAllPageRowsSelected: () => boolean
    getIsSomePageRowsSelected: () => boolean
    toggleAllPageRowsSelected: (value?: boolean) => void
  }
}) {
  const name = useControlName()
  return (
    <Checkbox
      aria-label={name('Select all rows on this page')}
      checked={
        table.getIsAllPageRowsSelected() ? true : table.getIsSomePageRowsSelected() ? 'indeterminate' : false
      }
      onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked === true)}
    />
  )
}

function SelectRowBox({
  row,
  label,
}: {
  row: { getIsSelected: () => boolean; toggleSelected: (value?: boolean) => void }
  label: string
}) {
  const name = useControlName()
  return (
    <Checkbox
      aria-label={name(`Select ${label}`)}
      checked={row.getIsSelected()}
      onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
    />
  )
}

/**
 * A column of buttons that open a row: its sub-rows, or what `renderExpanded`
 * shows under it. `rowLabel` names each button, like "Show members of Design".
 */
function expandColumn<TData extends RowData>(rowLabel: (row: TData) => string): ColumnDef<DataTableFeatures, TData> {
  return createDataTableColumns<TData>().display({
    id: 'expand',
    header: () => null,
    cell: ({ row }) => <ExpandButton row={row} label={rowLabel(row.original)} />,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    enablePinning: false,
    size: 44,
  }) as ColumnDef<DataTableFeatures, TData>
}

function ExpandButton({
  row,
  label,
}: {
  row: { getCanExpand: () => boolean; getIsExpanded: () => boolean; toggleExpanded: (value?: boolean) => void }
  label: string
}) {
  const name = useControlName()
  if (!row.getCanExpand()) return null
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn(
        '[&_svg]:[transition:transform_calc(260ms*var(--motion-speed))_var(--ease-glide)] motion-reduce:[&_svg]:transition-none!',
        'aria-expanded:[&_svg]:[transform:rotate(90deg)] rtl:not-aria-expanded:[&_svg]:[transform:scaleX(-1)]',
      )}
      aria-label={name(label)}
      aria-expanded={row.getIsExpanded()}
      onClick={() => row.toggleExpanded()}
    >
      <Icon name="chevron-right" />
    </Button>
  )
}

const RANGE_TEXT = /^\s*(-?\d+(?:\.\d+)?)?\s*(?:-|–|—|\.\.|to)\s*(-?\d+(?:\.\d+)?)?\s*$/i

/** A range from what an agent sends: [min, max], a number, or text like "10-50". */
function toRange(value: FilterValue): [number | null, number | null] | undefined {
  if (isRange(value)) return value
  if (typeof value === 'number') return [value, value]
  if (Array.isArray(value)) return undefined
  if (value.trim() === '') return [null, null]
  const match = RANGE_TEXT.exec(value)
  if (match) return [match[1] ? Number(match[1]) : null, match[2] ? Number(match[2]) : null]
  const number = Number(value)
  return Number.isNaN(number) ? undefined : [number, number]
}

/** The values a column holds, for a select filter. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function valuesOf(table: ReactTable<DataTableFeatures, any>, columnId: string) {
  const values = new Set<string>()
  for (const row of table.getCoreRowModel().flatRows) {
    const value = row.getValue(columnId)
    if (value !== null && value !== undefined && value !== '') values.add(String(value))
  }
  return [...values].sort((a, b) => a.localeCompare(b))
}

const ALL = 'all'

/**
 * One column's filter, for a control of your own in the table's `toolbar`, like
 * a minimum and a maximum in NumberInputs: its value, a setter, the column's
 * label and `name()`. `kind` tells the agent's `filter` how to fill it: `text`
 * (the cells contain it), `range` (`[min, max]`, either may be null) or `select`
 * (one of `options`, the column's own values by default).
 */
function useDataTableFilter(columnId: string, kind: FilterKind = 'text', options?: string[]) {
  const { table, name, filters } = useDataTable()
  const column = table.getColumn(columnId)
  const values = kind === 'select' ? (options ?? valuesOf(table, columnId)) : undefined
  const valuesKey = values?.join('\u0000')
  useEffect(() => {
    filters.set(columnId, { kind, options: values })
    return () => {
      filters.delete(columnId)
    }
    // valuesKey stands for values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, columnId, kind, valuesKey])
  return {
    column,
    label: column ? labelOf(column) : columnId,
    value: column?.getFilterValue() as FilterValue | undefined,
    setValue: (value: FilterValue | undefined) => column?.setFilterValue(isEmptyFilter(value) ? undefined : value),
    options: values,
    name,
  }
}

/**
 * A labelled filter on one column, for the table's `toolbar`: `text` (the cells
 * contain it) or `select` (one of the column's values, or `options`, with All).
 * Its label is the column's, and its control takes the table's name before its own.
 * For a range, build the control with `useDataTableFilter(column, 'range')`.
 */
function DataTableFilter({
  column: columnId,
  kind = 'text',
  label,
  placeholder,
  options,
  className,
}: {
  column: string
  kind?: 'text' | 'select'
  /** The visible label; the column's header by default. */
  label?: string
  placeholder?: string
  /** For `select`: the values to choose from; the column's own by default. */
  options?: string[]
  className?: string
}) {
  const filter = useDataTableFilter(columnId, kind, options)
  if (!filter.column) return null
  const title = label ?? filter.label
  const { value } = filter

  if (kind === 'select') {
    const values = filter.options ?? []
    const chosen = Array.isArray(value) && typeof value[0] === 'string' ? value[0] : ALL
    return (
      <Field className={cn(filterField, className)}>
        <FieldLabel>
          <Prefixed>{title}</Prefixed>
        </FieldLabel>
        <Select
          value={chosen}
          items={[{ value: ALL, label: 'All' }, ...values.map((v) => ({ value: v, label: v }))]}
          onValueChange={(next) => filter.setValue(next && next !== ALL ? [next] : undefined)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All</SelectItem>
            {values.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    )
  }

  return (
    <Field className={cn(filterField, className)}>
      <FieldLabel>
        <Prefixed>{title}</Prefixed>
      </FieldLabel>
      <Input
        placeholder={placeholder ?? `Filter ${title.toLowerCase()}…`}
        value={typeof value === 'string' ? value : ''}
        onChange={(event) => filter.setValue(event.currentTarget.value)}
      />
    </Field>
  )
}

/**
 * The grip on a header's edge that resizes its column: drag it, or focus it and
 * use the arrows (Shift for bigger steps), Home and End; a double click goes back
 * to the starting width.
 */
function ResizeHandle<TData extends RowData>({ column }: { column: Column<DataTableFeatures, TData, unknown> }) {
  const { table, name } = useDataTable()
  const stop = useRef<(() => void) | undefined>(undefined)
  useEffect(() => () => stop.current?.(), [])
  const min = column.columnDef.minSize ?? MIN_WIDTH
  const max = column.columnDef.maxSize ?? MAX_WIDTH
  const set = (width: number) =>
    table.setColumnSizing((old) => ({ ...old, [column.id]: Math.round(Math.min(max, Math.max(min, width))) }))

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    event.preventDefault()
    const el = event.currentTarget
    const direction = getComputedStyle(el).direction === 'rtl' ? -1 : 1
    const startX = event.clientX
    const start = column.getSize()
    stop.current?.()
    el.setAttribute('data-resizing', '')
    stop.current = bindDrag(el, event.nativeEvent, {
      cancelOnEscape: true,
      onMove: ({ x }) => set(start + (x - startX) * direction),
      onEnd: (_event, canceled) => {
        if (canceled) set(start)
        el.removeAttribute('data-resizing')
      },
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 50 : 10
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl'
    const keys: Record<string, number | undefined> = {
      ArrowLeft: rtl ? step : -step,
      ArrowRight: rtl ? -step : step,
      ArrowDown: -step,
      ArrowUp: step,
    }
    if (event.key === 'Home') set(min)
    else if (event.key === 'End') set(max)
    else if (event.key in keys) set(column.getSize() + (keys[event.key] ?? 0))
    else return
    event.preventDefault()
  }

  const size = column.getSize()
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={name(`Resize the ${labelOf(column)} column`)}
      aria-valuenow={size}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={`${size} pixels`}
      tabIndex={0}
      className={resizeHandle}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => column.resetSize()}
    />
  )
}

// --- The table -----------------------------------------------------------------

function labelOf(column: { id: string; columnDef: { meta?: unknown; header?: unknown } }) {
  const meta = column.columnDef.meta as { label?: string } | undefined
  if (meta?.label) return meta.label
  if (typeof column.columnDef.header === 'string') return column.columnDef.header
  return column.id.charAt(0).toUpperCase() + column.id.slice(1)
}

const text = (value: unknown) =>
  value === null || value === undefined ? '' : typeof value === 'number' ? value.toLocaleString('en') : String(value)

/** How a filter reads in the table's summary. */
function describeFilter(label: string, value: unknown) {
  if (isRange(value)) {
    const [min, max] = value
    if (min !== null && max !== null) return `${label} ${text(min)}–${text(max)}`
    return min !== null ? `${label} ≥ ${text(min)}` : `${label} ≤ ${text(max)}`
  }
  if (Array.isArray(value)) return `${label}: ${value.join(', ')}`
  return `${label} contains "${text(value)}"`
}

/** Row heights: `compact`, `standard` (the default), `comfortable`, or `snug` (Table's: even 52px rows, a 40px header). */
type DataTableDensity = 'compact' | 'standard' | 'comfortable' | 'snug'

type DataTableProps<TData extends RowData> = {
  // Each column has its own value type: TanStack's own advice is `any` here, or the array won't accept them together.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<DataTableFeatures, TData, any>[]
  data: TData[]
  /** Names the table for screen readers and agents, and prefixes the names of its controls. */
  'aria-label': string
  /** The column the search box filters, by id; a list gives each its own box. */
  filterColumn?: string | string[]
  /** The single search box's placeholder, which also names it. */
  filterPlaceholder?: string
  /** A search box across every column, instead of or beside the column filters. */
  globalFilter?: boolean
  globalFilterPlaceholder?: string
  /** More controls for the toolbar, like `DataTableFilter`s or an Export menu. */
  toolbar?: ReactNode
  /** The "View" menu that shows and hides columns. On by default. */
  viewOptions?: boolean
  /** Row heights. */
  density?: DataTableDensity
  /** Cells wrap their words and sit at the row's top, for a wide table that must fit its frame instead of scrolling. */
  wrap?: boolean
  /** The table's frame and lines, as Table's `appearance` (`card` inside a small Card, edge to edge). */
  appearance?: ComponentProps<typeof Table>['appearance']
  /** Columns resize from a grip on their header's edge. */
  columnResizing?: boolean
  /** Columns pin to the left or right edge from their menu; an object pins some from the start. */
  columnPinning?: boolean | { start?: string[]; end?: string[] }
  /** "Move left" and "Move right" in the column menus. */
  columnOrdering?: boolean
  /** What opens under a row; with `expandColumn()`, each row gets a button for it. */
  renderExpanded?: (row: Row<DataTableFeatures, TData>) => ReactNode
  /** Which rows open; all of them when `renderExpanded` is given. */
  getRowCanExpand?: (row: Row<DataTableFeatures, TData>) => boolean
  /** Rows nested under a row, shown when it opens. */
  getSubRows?: (row: TData, index: number) => TData[] | undefined
  /** A stable id per row, instead of its index. */
  getRowId?: (row: TData, index: number) => string
  /**
   * The pagination under the table: DataTablePagination by default, your own
   * node or `(table) => node` in its place, or `false` for none, which shows
   * every row.
   */
  pagination?: false | ReactNode | ((table: ReactTable<DataTableFeatures, TData>) => ReactNode)
  pageSize?: number
  pageSizes?: string[]
  empty?: ReactNode
  className?: string
}

/** A table with sorting, a filter, column visibility, selection and pagination. */
function DataTable<TData extends RowData>({
  columns,
  data,
  'aria-label': label,
  filterColumn,
  filterPlaceholder = 'Filter…',
  globalFilter = false,
  globalFilterPlaceholder = 'Search all columns…',
  toolbar,
  viewOptions = true,
  density,
  wrap = false,
  appearance,
  columnResizing = false,
  columnPinning = false,
  columnOrdering = false,
  renderExpanded,
  getRowCanExpand,
  getSubRows,
  getRowId,
  pagination,
  pageSize = 10,
  pageSizes,
  empty = 'No results.',
  className,
}: DataTableProps<TData>) {
  const paginated = pagination !== false
  const pinning = columnPinning !== false
  const expandable = Boolean(renderExpanded || getSubRows || getRowCanExpand)
  const table = useTable({
    features: dataTableFeatures,
    data,
    columns,
    defaultColumn,
    getRowId,
    getSubRows,
    getRowCanExpand: getRowCanExpand ?? (renderExpanded ? () => true : undefined),
    enableExpanding: expandable,
    enableColumnResizing: columnResizing,
    enableColumnPinning: pinning,
    enableGlobalFilter: globalFilter,
    manualPagination: !paginated,
    initialState: {
      pagination: { pageIndex: 0, pageSize },
      columnPinning: {
        start: typeof columnPinning === 'object' ? (columnPinning.start ?? []) : [],
        end: typeof columnPinning === 'object' ? (columnPinning.end ?? []) : [],
      },
    },
  })

  const textFilters = filterColumn === undefined ? [] : Array.isArray(filterColumn) ? filterColumn : [filterColumn]
  // The single search box filters this column; with a list, the first.
  const primaryFilter = textFilters[0]
  const [filters] = useState(() => new Map<string, { kind: FilterKind; options?: string[] }>())
  const name = (control: string) => `${label} · ${control}`

  // The agent reaches the table through this handle; it reads the latest table on every call.
  const tableRef = useRef(table)
  const primaryFilterRef = useRef(primaryFilter)
  // Kept after each commit: the agent's calls come after the render that drew the table they read.
  useLayoutEffect(() => {
    tableRef.current = table
    primaryFilterRef.current = primaryFilter
  })
  const handle = useRef<TableHandle>({
    columns: () =>
      tableRef.current.getAllLeafColumns().map((column) => ({
        id: column.id,
        label: labelOf(column),
        sortable: column.getCanSort(),
        filterable: column.getCanFilter() && Boolean(column.accessorFn),
        resizable: column.getCanResize(),
        pinnable: column.getCanPin(),
        movable: canMove(column) && column.getIsVisible(),
        width: column.getSize(),
      })),
    sort: (columnId: string, direction: Direction) => {
      const column = tableRef.current.getColumn(columnId)
      if (!column) return
      if (direction === 'none') column.clearSorting()
      else column.toggleSorting(direction === 'desc')
    },
    filter: (value: FilterValue, columnId?: string) => {
      const t = tableRef.current
      if (columnId === undefined) {
        // The table's own search box: across every column, or the column it filters.
        if (t.options.enableGlobalFilter) {
          t.setGlobalFilter(text(value) || undefined)
          return true
        }
        const column = primaryFilterRef.current ? t.getColumn(primaryFilterRef.current) : undefined
        if (!column) return false
        column.setFilterValue(text(value) || undefined)
        return true
      }
      const column = t.getColumn(columnId)
      if (!column) return false
      const kind = filters.get(columnId)
      const numeric = typeof t.getCoreRowModel().flatRows[0]?.getValue(columnId) === 'number'
      if (kind?.kind === 'range' || (!kind && numeric && (Array.isArray(value) || typeof value !== 'string' || RANGE_TEXT.test(value)))) {
        const range = toRange(value)
        if (!range) throw new Error(`The ${labelOf(column)} filter takes a range, like [10, 50] or "10-50".`)
        column.setFilterValue(isEmptyFilter(range) ? undefined : range)
        return true
      }
      if (kind?.kind === 'select') {
        const wanted = (Array.isArray(value) ? value : [value]).map(String).filter((v) => v !== '' && v.toLowerCase() !== ALL)
        const options = kind.options ?? []
        const chosen = wanted.map((v) => options.find((option) => option.toLowerCase() === v.toLowerCase()))
        if (chosen.some((v) => v === undefined)) {
          throw new Error(`The ${labelOf(column)} filter takes one of: All, ${options.join(', ')}.`)
        }
        column.setFilterValue(chosen.length ? chosen.slice(0, 1) : undefined)
        return true
      }
      column.setFilterValue(Array.isArray(value) ? value : text(value) || undefined)
      return true
    },
    rows: () =>
      tableRef.current.getRowModel().rows.map((row) => {
        const cells = row
          .getVisibleCells()
          .filter((cell) => cell.column.id !== 'select' && cell.column.id !== 'expand')
          .map((cell) => text(cell.getValue()))
          .filter(Boolean)
        return { id: row.id, label: cells.join(' · '), selected: row.getIsSelected(), text: cells.join(' · ') }
      }),
    allRows: () =>
      tableRef.current.getCoreRowModel().flatRows.map((row) => ({
        id: row.id,
        text: row
          .getAllCells()
          .map((cell) => text(cell.getValue()))
          .filter(Boolean)
          .join(' · '),
      })),
    setSelected: (ids: string[], selected: boolean) => {
      for (const id of ids) tableRef.current.getRow(id, true)?.toggleSelected(selected)
    },
    clearSelection: () => tableRef.current.resetRowSelection(),
    page: (index: number) => {
      if (index < 0 || index >= tableRef.current.getPageCount()) return false
      tableRef.current.setPageIndex(index)
      return true
    },
    resize: (columnId: string, width: number) => {
      const column = tableRef.current.getColumn(columnId)
      if (!column) return 0
      const min = column.columnDef.minSize ?? MIN_WIDTH
      const max = column.columnDef.maxSize ?? MAX_WIDTH
      const size = Math.round(Math.min(max, Math.max(min, width)))
      tableRef.current.setColumnSizing((old) => ({ ...old, [columnId]: size }))
      return size
    },
    move: (columnId, to) => moveColumn(tableRef.current, columnId, to),
    pin: (columnId: string, side: PinSide) => tableRef.current.getColumn(columnId)?.pin(side === 'none' ? false : side),
    expandable: () =>
      tableRef.current
        .getCoreRowModel()
        .flatRows.filter((row) => row.getCanExpand())
        .map((row) => row.id),
    setExpanded: (ids, expanded) => {
      const t = tableRef.current
      if (ids === 'all' || ids === 'none') t.toggleAllRowsExpanded(ids === 'all')
      else for (const id of ids) t.getRow(id, true)?.toggleExpanded(expanded)
    },
  })

  const actions: DataTableAction[] = ['sort', 'filter', 'select']
  if (paginated) actions.push('page')
  if (columnResizing) actions.push('resizeColumn')
  if (columnOrdering) actions.push('moveColumn')
  if (pinning) actions.push('pinColumn')
  if (expandable) actions.push('expand')
  const parts = partsFor(actions)

  const sorting = table.state.sorting[0]
  const sortedLabel = sorting
    ? `Sorted by ${labelOf(table.getColumn(sorting.id) ?? { id: sorting.id, columnDef: {} })}, ${sorting.desc ? 'descending' : 'ascending'}`
    : 'Not sorted'
  const columnFilters = table.state.columnFilters
  const search = table.state.globalFilter as string | undefined
  const summary = [
    sortedLabel,
    search ? `searching "${search}"` : undefined,
    ...columnFilters.map((filter) =>
      filter.id === primaryFilter && typeof filter.value === 'string' && textFilters.length === 1
        ? `filtered by "${filter.value}"`
        : describeFilter(labelOf(table.getColumn(filter.id) ?? { id: filter.id, columnDef: {} }), filter.value),
    ),
    paginated ? `page ${table.state.pagination.pageIndex + 1} of ${Math.max(table.getPageCount(), 1)}` : undefined,
    `${table.getFilteredSelectedRowModel().rows.length} selected`,
  ]
    .filter(Boolean)
    .join(' · ')

  // Pinned or resizable columns take their widths from the table, so pinned ones know where to stick.
  const sized = columnResizing || pinning
  const pinAttrs = (column: Column<DataTableFeatures, TData, unknown>) => {
    const side = column.getIsPinned()
    if (!side) return { style: undefined }
    const edge = side === 'start' ? column.getIsLastColumn('start') : column.getIsFirstColumn('end')
    return {
      'data-pinned': side,
      'data-pin-edge': edge || undefined,
      style: { '--data-table-pin': pinOffset(column) } as CSSProperties,
    }
  }
  // How far a pinned column sits from its edge, for --data-table-pin.
  const pinOffset = (column: Column<DataTableFeatures, TData, unknown>) => {
    const side = column.getIsPinned()
    if (!side) return undefined
    return `${side === 'start' ? column.getStart('start') : column.getAfter('end')}px`
  }
  const visibleCount = table.getVisibleLeafColumns().length
  const autoHeader = pinning || columnOrdering

  // The parts read the table whatever its rows are; TanStack's types don't widen TData to any on their own.
  const context: DataTableContextValue = { table: table as ReactTable<DataTableFeatures, any>, label, name, reorderable: columnOrdering, filters }

  const pager =
    pagination === false ? null : pagination === undefined ? (
      <DataTablePagination table={table} pageSizes={pageSizes} />
    ) : typeof pagination === 'function' ? (
      pagination(table)
    ) : (
      pagination
    )

  const hasToolbar = textFilters.length > 0 || globalFilter || toolbar !== undefined || viewOptions
  return (
    <DataTableContext value={context}>
      <parts.Root
        aria-label={label}
        getTable={() => handle.current}
        summary={summary}
        className={cn(dataTableClass, className)}
        data-density={density}
        data-wrap={wrap || undefined}
        data-sized={sized || undefined}
      >
        {hasToolbar && (
          <div className="flex flex-wrap items-center justify-between gap-(--space-16)">
            {globalFilter && (
              <Input
                aria-label={name(globalFilterPlaceholder.replace(/…$/, ''))}
                placeholder={globalFilterPlaceholder}
                value={search ?? ''}
                onChange={(event) => table.setGlobalFilter(event.currentTarget.value || undefined)}
                className="max-w-[20rem]"
              />
            )}
            {textFilters.map((columnId) => {
              const column = table.getColumn(columnId)
              if (!column) return null
              const placeholder =
                textFilters.length === 1 ? filterPlaceholder : `Filter ${labelOf(column).toLowerCase()}…`
              const value = column.getFilterValue()
              return (
                <Input
                  key={columnId}
                  aria-label={name(placeholder.replace(/…$/, ''))}
                  placeholder={placeholder}
                  value={typeof value === 'string' ? value : ''}
                  onChange={(event) => column.setFilterValue(event.currentTarget.value || undefined)}
                  className="max-w-[20rem]"
                />
              )
            })}
            {toolbar}
            {viewOptions && <DataTableViewOptions table={table} />}
          </div>
        )}
        <div className="min-w-0">
          <Table
            appearance={appearance}
            density={density === 'snug' ? 'snug' : undefined}
            style={sized ? ({ '--data-table-width': `${table.getTotalSize()}px` } as CSSProperties) : undefined}
          >
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id}>
                  {group.headers.map((header) => {
                    const pin = pinAttrs(header.column)
                    const header_ = header.column.columnDef.header
                    return (
                      <TableHead
                        key={header.id}
                        data-column={header.column.id}
                        aria-sort={
                          header.column.getIsSorted() === 'asc'
                            ? 'ascending'
                            : header.column.getIsSorted() === 'desc'
                              ? 'descending'
                              : undefined
                        }
                        data-pinned={pin['data-pinned']}
                        data-pin-edge={pin['data-pin-edge']}
                        style={
                          {
                            '--data-table-pin': pinOffset(header.column),
                            '--data-table-size': sized ? `${header.getSize()}px` : undefined,
                          } as CSSProperties
                        }
                      >
                        {header.isPlaceholder ? null : autoHeader && typeof header_ === 'string' ? (
                          <DataTableColumnHeader column={header.column} title={labelOf(header.column)} />
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                        {columnResizing && !header.isPlaceholder && header.column.getCanResize() && (
                          <ResizeHandle column={header.column} />
                        )}
                      </TableHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <RowWithDetail key={row.id} row={row} visibleCount={visibleCount} renderExpanded={renderExpanded}>
                    <TableRow
                      data-state={row.getIsSelected() ? 'selected' : undefined}
                      data-expanded={row.getIsExpanded() || undefined}
                      data-depth={row.depth || undefined}
                      style={row.depth ? ({ '--data-table-depth': row.depth } as CSSProperties) : undefined}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} data-column={cell.column.id} {...pinAttrs(cell.column)}>
                          <table.FlexRender cell={cell} />
                        </TableCell>
                      ))}
                    </TableRow>
                  </RowWithDetail>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={visibleCount} className="h-24 text-muted-foreground text-center">
                    {empty}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {pager}
      </parts.Root>
    </DataTableContext>
  )
}

/** A row, and under it, while it's open, what `renderExpanded` shows. */
function RowWithDetail<TData extends RowData>({
  row,
  visibleCount,
  renderExpanded,
  children,
}: {
  row: Row<DataTableFeatures, TData>
  visibleCount: number
  renderExpanded?: (row: Row<DataTableFeatures, TData>) => ReactNode
  children: ReactNode
}) {
  return (
    <>
      {children}
      {renderExpanded && row.getIsExpanded() && (
        <TableRow
          className="[&>[data-slot=table-cell]]:py-(--space-16) [&>[data-slot=table-cell]]:bg-accent [&>[data-slot=table-cell]]:whitespace-normal!"
          data-detail=""
        >
          <TableCell colSpan={visibleCount}>{renderExpanded(row)}</TableCell>
        </TableRow>
      )}
    </>
  )
}

export type { DataTableDensity, DataTableFeatures, DataTableProps, FilterValue as DataTableFilterValue }
export {
  createDataTableColumns,
  DataTable,
  DataTableColumnHeader,
  DataTableFilter,
  DataTablePagination,
  DataTableViewOptions,
  dataTableFeatures,
  expandColumn,
  selectColumn,
  useDataTable,
  useDataTableFilter,
}
