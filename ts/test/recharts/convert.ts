// Turns a recorded Recharts chart into a Sanguine chart with the same data,
// plot, and axis ranges.

type Row = Readonly<Record<string, unknown>>
type Point = { readonly x: number; readonly y: number }
type Rect = Point & { readonly height: number; readonly width: number }

export type Axis = {
  readonly axis: 'x' | 'y'
  readonly bandwidth: number | null
  readonly dataKey: string | null
  readonly domain: readonly (number | string)[]
  readonly id: number | string
  readonly range: readonly [number, number]
  readonly reversed: boolean
  readonly scale: string
  readonly type: 'category' | 'number'
}

type Placed = { readonly row: number; readonly value: unknown }

/** One recorded mark. A field that the kind does not use is missing. */
export type Mark = {
  readonly baseLinePath?: string | undefined
  readonly baseValue?: string | undefined
  readonly barSize?: number | null | undefined
  readonly connectNulls?: boolean | undefined
  readonly curve?: unknown
  readonly data?: readonly Row[] | undefined
  readonly dataKey?: string | null | undefined
  /** The direction of an error bar. */
  readonly direction?: 'x' | 'y' | undefined
  readonly geometry?: Readonly<Record<string, unknown>> | undefined
  readonly kind: string
  readonly line?: string | undefined
  readonly maxBarSize?: number | null | undefined
  readonly minPointSize?: number | undefined
  readonly path?: string | undefined
  readonly points?:
    | readonly (
        | (Partial<Placed & Point> & { readonly size?: number | undefined })
        | null
      )[]
    | undefined
  readonly props?: Readonly<Record<string, unknown>> | undefined
  readonly rects?: readonly (Placed & Rect)[] | undefined
  readonly rowOffset?: number | undefined
  /**
   * The lines of an error bar: the two short ones at its ends, and the long
   * one.
   */
  readonly segments?:
    | readonly Readonly<Record<'x1' | 'x2' | 'y1' | 'y2', number>>[]
    | undefined
  readonly stackId?: string | null | undefined
  readonly symbol?: string | undefined
  readonly values?: readonly unknown[] | undefined
  /** Half of the length of the short lines of an error bar. */
  readonly width?: number | undefined
  readonly xAxisId?: number | string | undefined
  readonly yAxisId?: number | string | undefined
}

export type Chart = {
  readonly axes: readonly Axis[]
  readonly barCategoryGap: number | string
  readonly barGap: number
  readonly data: readonly Row[]
  readonly height: number
  readonly layout: 'horizontal' | 'vertical'
  readonly marks: readonly Mark[]
  readonly plot: Rect
  readonly stackOffset: string
  readonly width: number
}

/**
 * The kinds that a chart of this milestone can draw from the recorded values.
 */
export const kinds = [
  'area',
  'bar',
  'error',
  'line',
  'referenceArea',
  'referenceDot',
  'referenceLine',
  'scatter',
]

/** Returns the axis of a mark. The first axis of a direction is the default. */
export function axisOf(chart: Chart, mark: Mark, side: 'x' | 'y'): Axis {
  const id =
    (side === 'x' ? mark.xAxisId : mark.yAxisId) ??
    mark.props?.[`${side}AxisId`] ??
    0
  const axes = chart.axes.filter((axis) => axis.axis === side)
  const axis = axes.find((axis) => axis.id === id) ?? axes[0]
  if (!axis) throw new Error(`The chart has no ${side} axis.`)
  return axis
}

function nameOf(chart: Chart, axis: Axis): string {
  const axes = chart.axes.filter((other) => other.axis === axis.axis)
  const index = axes.indexOf(axis)
  return index === 0 ? axis.axis : `${axis.axis}${index + 1}`
}

/**
 * Returns the position of a row on an axis. Recharts counts the rows when a
 * name repeats.
 */
function place(axis: Axis, rows: readonly Row[], index: number): unknown {
  const value = axis.dataKey === null ? index : rows[index]?.[axis.dataKey]
  if (axis.type === 'number') return value
  const isNamed = axis.domain.includes(value as number | string)
  return isNamed ? String(value) : `${value} #${index}`
}

/** Returns what the author wrote for a row, before any stacking. */
function valueOf(chart: Chart, mark: Mark, placed: Placed): unknown {
  const rows = mark.data ?? chart.data
  if (mark.values) return mark.values[placed.row]
  if (typeof mark.dataKey === 'string') return rows[placed.row]?.[mark.dataKey]
  return placed.value
}

function convertAxis(chart: Chart, axis: Axis): Row {
  const start = axis.axis === 'x' ? chart.plot.x : chart.plot.y
  const length = axis.axis === 'x' ? chart.plot.width : chart.plot.height
  const [from, to] = [Math.min(...axis.range), Math.max(...axis.range)]
  const [low, high] = [from - start, start + length - to]
  const isFlipped = axis.range[0] > axis.range[1]
  // An upright axis of numbers grows upward, and an upright axis of names goes
  // down.
  const isUsual =
    axis.axis === 'x' || axis.type === 'category' ? !isFlipped : isFlipped
  return {
    grid: false,
    hidden: true,
    padding: isFlipped ? [high, low] : [low, high],
    reverse: !isUsual,
    ...(axis.type === 'category'
      ? { type: 'category' }
      : { domain: axis.domain, type: axis.scale === 'log' ? 'log' : 'linear' }),
  }
}

function convertSeries(chart: Chart, mark: Mark, curve: unknown): Row {
  const isLevel = chart.layout === 'horizontal'
  const [base, value] = isLevel ? (['x', 'y'] as const) : (['y', 'x'] as const)
  const axis = axisOf(chart, mark, base)
  const rows = mark.data ?? chart.data
  const placed: (Placed | null)[] = rows.map((_, row) => {
    const items = mark.kind === 'bar' ? mark.rects : mark.points
    const found = items?.find((item) => item?.row === row)
    return { row, value: found?.value }
  })
  // Recharts draws nothing for a field of names, and the line then has an axis
  // alone.
  const isEmpty =
    !!mark.points?.length && mark.points.every((point) => point === null)
  const values = placed.map((item) =>
    item && !isEmpty ? valueOf(chart, mark, item) : null,
  )
  // An area that hangs from the top of its axis is a range with a fixed end.
  const top =
    mark.baseValue === 'dataMax' ? axisOf(chart, mark, value).domain[1] : null
  if (top)
    for (const [row, value] of values.entries()) values[row] = [top, value]
  const isRange = values.some((value) => Array.isArray(value))
  const data = rows.map((_, index) => {
    const at = place(axis, rows, index)
    const pair = values[index]
    if (!isRange) return { at, value: pair ?? null }
    return Array.isArray(pair)
      ? { at, from: pair[0], to: pair[1] }
      : { at, from: null, to: null }
  })
  const offsets: Record<string, string> = {
    expand: 'percent',
    none: 'zero',
    silhouette: 'center',
  }
  return {
    [base]: 'at',
    axis: [
      nameOf(chart, axisOf(chart, mark, 'x')),
      nameOf(chart, axisOf(chart, mark, 'y')),
    ],
    data,
    type: mark.kind,
    ...(isRange
      ? { [`${value}1`]: 'from', [`${value}2`]: 'to' }
      : { [value]: 'value' }),
    ...(mark.stackId
      ? { offset: offsets[chart.stackOffset] ?? chart.stackOffset }
      : {}),
    stack: mark.stackId ?? false,
    ...(mark.kind === 'bar'
      ? convertBar(chart, mark, axis)
      : {
          connect: mark.connectNulls ?? false,
          curve,
          points: false,
          ...(mark.kind === 'area'
            ? { line: mark.line !== undefined && !top }
            : {}),
        }),
  }
}

/**
 * Counts the bars that lie beside each other. The parts of a stack share one
 * place.
 */
function countSlots(chart: Chart, mark: Mark): number {
  const bars = chart.marks.filter(
    (other) => other.kind === 'bar' && other.xAxisId === mark.xAxisId,
  )
  const stacks = bars.map((bar, index) => bar.stackId ?? `bar ${index}`)
  return new Set(stacks).size
}

/** Gives a bar the share of its band that Recharts uses by default. */
function convertBar(chart: Chart, mark: Mark, axis: Axis): Row {
  const own = { gap: chart.barGap, min_length: mark.minPointSize ?? 0 }
  if (mark.barSize) return { ...own, size: mark.barSize }
  const slots = countSlots(chart, mark)
  const gap = chart.barCategoryGap
  const share =
    typeof gap === 'string'
      ? Number.parseFloat(gap) / 100
      : gap / (axis.bandwidth ?? 1)
  const inner = (axis.bandwidth ?? 0) * (1 - 2 * share)
  const width = (inner - chart.barGap * (slots - 1)) / slots
  // Recharts rounds the width of a bar to a whole pixel, and it keeps the start
  // of the group.
  const size = Math.min(
    Math.round(width),
    mark.maxBarSize ?? Number.POSITIVE_INFINITY,
  )
  return width > 1 ? { ...own, size } : { ...own, width: 1 - 2 * share }
}

function convertScatter(chart: Chart, mark: Mark): Row {
  const [x, y] = [axisOf(chart, mark, 'x'), axisOf(chart, mark, 'y')]
  const rows = mark.data ?? chart.data
  const data = (mark.points ?? []).flatMap((point) => {
    const row = rows[point?.row ?? -1]
    if (!point || !row || point.y === undefined) return []
    // Recharts sizes a dot by its area.
    const size = 2 * Math.sqrt((point.size ?? 64) / Math.PI)
    const at = place(x, rows, point.row ?? 0)
    const value =
      typeof mark.dataKey === 'string'
        ? row[mark.dataKey]
        : place(y, rows, point.row ?? 0)
    return [{ size, x: at, y: value }]
  })
  const sizes = data.map((row) => row.size)
  const range = [Math.min(...sizes), Math.max(...sizes)]
  const isEven = range[0] === range[1]
  return {
    axis: [nameOf(chart, x), nameOf(chart, y)],
    data: data.map((row) => ({ ...row, size: row.size ** 2 })),
    size: isEven ? range[0] : 'size',
    size_range: range,
    type: 'dot',
    x: 'x',
    y: 'y',
  }
}

/**
 * Turns an error bar into a rule between two values. Recharts keeps the
 * distances from the value of the bar or of the dot that has the error bar.
 */
function convertError(chart: Chart, mark: Mark): Row {
  const owner = chart.marks.find(
    ({ kind }) => kind === 'bar' || kind === 'scatter',
  )!
  const rows = owner.data ?? chart.data
  const isUpright = mark.direction === 'y'
  const base = isUpright ? 'x' : 'y'
  const value = isUpright ? 'y' : 'x'
  const data = rows.map((_, index) => {
    const placed = valueOf(chart, owner, { row: index, value: undefined })
    const own =
      owner.kind === 'bar'
        ? placed
        : place(axisOf(chart, owner, value), rows, index)
    // The distances of a range count from its upper end.
    const middle = Number(Array.isArray(own) ? own[1] : own)
    const error = mark.values![index]
    const [less, more] = (Array.isArray(error) ? error : [error, error]) as [
      number,
      number,
    ]
    return {
      at: place(axisOf(chart, owner, base), rows, index),
      from: middle - less,
      to: middle + more,
    }
  })
  return {
    [base]: 'at',
    axis: [
      nameOf(chart, axisOf(chart, mark, 'x')),
      nameOf(chart, axisOf(chart, mark, 'y')),
    ],
    cap: mark.width! * 2,
    data,
    type: 'rule',
    [`${value}1`]: 'from',
    [`${value}2`]: 'to',
  }
}

/**
 * Returns an option of a reference mark. Text needs an object. A plain string
 * is a field.
 */
function fixed(value: unknown): unknown {
  return typeof value === 'string' ? { value } : value
}

function convertReference(chart: Chart, mark: Mark): Row {
  const props = mark.props ?? {}
  const axis = [
    nameOf(chart, axisOf(chart, mark, 'x')),
    nameOf(chart, axisOf(chart, mark, 'y')),
  ]
  const type = {
    referenceArea: 'cell',
    referenceDot: 'dot',
    referenceLine: 'rule',
  }[mark.kind]
  const segment = props['segment'] as readonly Point[] | undefined
  const sides = segment
    ? {
        x1: segment[0]?.x,
        x2: segment[1]?.x,
        y1: segment[0]?.y,
        y2: segment[1]?.y,
      }
    : {
        x: props['x'],
        x1: props['x1'],
        x2: props['x2'],
        y: props['y'],
        y1: props['y1'],
        y2: props['y2'],
      }
  const places = Object.entries(sides).filter(
    ([, value]) => value !== undefined && value !== null,
  )
  return {
    axis,
    type,
    ...Object.fromEntries(places.map(([key, value]) => [key, fixed(value)])),
    ...(type === 'dot' ? { size: Number(props['r']) * 2 } : {}),
    ...(type === 'rule' ? { align: props['position'] ?? 'middle' } : {}),
  }
}

/**
 * Converts the marks that `kinds` lists. `curves` holds the curve of each line
 * and area.
 */
export function convert(recorded: Chart): Row {
  const used = recorded.marks.flatMap((mark) => [
    axisOf(recorded, mark, 'x'),
    axisOf(recorded, mark, 'y'),
  ])
  const chart = {
    ...recorded,
    axes: recorded.axes.filter((axis) => used.includes(axis)),
  }
  const marks = chart.marks
    .filter((mark) => kinds.includes(mark.kind))
    .flatMap((mark) => {
      if (mark.kind === 'scatter') return convertScatter(chart, mark)
      if (mark.kind === 'error') return convertError(chart, mark)
      if (mark.kind.startsWith('reference'))
        return convertReference(chart, mark)
      const series = convertSeries(chart, mark, mark.curve ?? 'linear')
      if (mark.baseValue === undefined) return series
      const edge = convertSeries(
        chart,
        { ...mark, baseValue: undefined, kind: 'line' },
        mark.curve,
      )
      return [series, edge]
    })
  return {
    axes: Object.fromEntries(
      chart.axes.map((axis) => [nameOf(chart, axis), convertAxis(chart, axis)]),
    ),
    height: chart.height,
    legend: false,
    margin: {
      bottom: chart.height - chart.plot.y - chart.plot.height,
      left: chart.plot.x,
      right: chart.width - chart.plot.x - chart.plot.width,
      top: chart.plot.y,
    },
    marks,
    width: chart.width,
  }
}
