// Turns the recorded round, nested, and flow examples into Sanguine charts with
// the same data, plot, and ranges. Each entry follows the source of its
// example.

type Row = Readonly<Record<string, unknown>>

/**
 * A shape that Recharts drew. The kind of its element decides which key is
 * there.
 */
export type Shape = {
  readonly anchor?: string | undefined
  readonly at?: readonly [number, number] | undefined
  readonly circle?: readonly number[] | undefined
  readonly d?: string | undefined
  readonly fill?: string | undefined
  readonly fill_opacity?: number | undefined
  readonly line?: readonly number[] | undefined
  readonly middle?: readonly [number, number] | undefined
  /** The classes of the element and of the ones around it. */
  readonly of: string
  readonly rect?: readonly number[] | undefined
  readonly opacity?: number | undefined
  readonly stroke?: string | undefined
  readonly stroke_opacity?: number | undefined
  readonly stroke_width?: number | undefined
  readonly text?: string | undefined
  readonly transform?: string | undefined
}

/**
 * What the tooltip said while a pointer was at a place, and the shape below the
 * pointer.
 */
export type Hover = {
  readonly shape: number
  readonly tooltip: string
  readonly x: number
  readonly y: number
}

/** What a chart showed after a click at a place. */
export type Click = {
  /** The name of the branch that the click opened. */
  readonly crumbs: string | null
  readonly shapes: readonly Shape[]
  readonly x: number
  readonly y: number
}

export type Recorded = {
  readonly clicks?: readonly Click[] | undefined
  /** The data of the chart, or of each of its marks. */
  readonly data: readonly (readonly Row[] | Row)[]
  readonly height: number
  readonly hovers: readonly Hover[]
  /** What the tooltip said after the focus and after each key. */
  readonly keys: readonly { readonly key: string; readonly tooltip: string }[]
  readonly plot: readonly [x: number, y: number, width: number, height: number]
  readonly shapes: readonly Shape[]
  readonly width: number
}

/**
 * An example with several labels on one mark can become several charts. A mark
 * has one label.
 */
type Convert = (chart: Recorded) => Row | readonly Row[]

/**
 * Returns the frame of a chart. The plot has the place that Recharts gave it.
 */
export function frame({ height, plot, width }: Recorded): Row {
  const [x, y, w, h] = plot
  return {
    height,
    legend: false,
    margin: { bottom: height - y - h, left: x, right: width - x - w, top: y },
    width,
  }
}

/** The slices of a pie start on the right, and they run against the clock. */
const pie = {
  center: [0.5, 0.5],
  end: 360,
  gap: 0,
  inner: 0,
  label: false,
  outer: 0.8,
  start: 0,
}

const arc = (chart: Recorded, keys: Row, at = 0): Row => ({
  ...pie,
  data: chart.data[at],
  type: 'arc',
  value: 'value',
  ...keys,
})

const one =
  (keys: Row): Convert =>
  (chart) => ({ ...frame(chart), marks: [arc(chart, keys)] })

/** Recharts puts the value of a slice 20 pixels past its rim. */
const outside = { offset: 20, position: 'outside', text: '{value}' }

const centered: Convert = (chart) => ({
  ...frame(chart),
  marks: [
    arc(chart, { inner: 0.6 }),
    {
      text: { value: chart.shapes.find((shape) => shape.text)?.text ?? '' },
      type: 'text',
    },
  ],
})

/**
 * Returns the circle of a radar chart or of a radial bar chart. Its center
 * counts from the whole chart, and its radius counts from the plot.
 */
export function polar(chart: Recorded, keys: Row = {}, share = 0.5): Row {
  const [x, y, width, height] = chart.plot
  const center = [
    (chart.width * share - x) / width,
    (chart.height / 2 - y) / height,
  ]
  return {
    center,
    end: -270,
    inner: 0,
    outer: 0.8,
    start: 90,
    type: 'polar',
    ...keys,
  }
}

/**
 * Returns the axes of rings around the center. The first ring of Recharts is
 * the innermost one.
 */
const rings = (domain: readonly [number, number]): Row => ({
  axes: {
    x: { hidden: true, reverse: true },
    y: { domain, grid: false, hidden: true },
  },
})

const radar =
  (
    fields: readonly string[],
    domain: readonly number[],
    ticks: readonly number[],
  ): Convert =>
  (chart) => ({
    ...frame(chart),
    axes: { x: { grid: true }, y: { domain, ticks } },
    coordinates: polar(chart),
    data: chart.data[0],
    marks: fields.map((y) => ({
      line: false,
      points: false,
      type: 'area',
      x: 'subject',
      y,
    })),
  })

const tree = (chart: Recorded, keys: Row): Row => ({
  ...frame(chart),
  marks: [
    {
      aspect: 4 / 3,
      data: chart.data[0],
      gap: 0,
      header: false,
      label: false,
      sort: false,
      type: 'tree',
      ...keys,
    },
  ],
})

/** Returns the number of levels below a node. */
function depthOf(node: Row): number {
  const children = (node['children'] ?? []) as readonly Row[]
  return children.length === 0 ? 0 : 1 + Math.max(...children.map(depthOf))
}

/**
 * Returns the rings of a sunburst. Recharts leaves the outermost ring empty,
 * and it adds 2 pixels between two rings to its radius.
 */
function sunburst(
  chart: Recorded,
  inner: number,
  outer: number,
  keys: Row = {},
): Row {
  const levels = depthOf(chart.data[0] as Row)
  const most = Math.min(chart.plot[2], chart.plot[3]) / 2
  const thick = (outer - inner) / (levels + 1)
  const end = inner + thick * levels + 2 * (levels - 1)
  const circle = { center: [0.5, 0.5], inner: inner / most, outer: end / most }
  return tree(chart, {
    ...circle,
    end: 360,
    layout: 'sunburst',
    padding: 2,
    start: 0,
    ...keys,
  })
}

const positions: readonly (string | readonly [number, number])[] = [
  [120, 120],
  'center',
  'right',
  'inside_right',
  'left',
  'inside_left',
  'inside_top_left',
  'inside_bottom_left',
  'top',
  'inside_top',
  'inside_top_right',
  'inside_bottom_right',
  'bottom',
  'inside_bottom',
]

/** Turns `inside_top` into the name that Recharts gives the position. */
const toCamel = (name: string) =>
  name.replaceAll(/_(.)/g, (_, letter) => letter.toUpperCase())

const funnel =
  (keys: Row): Convert =>
  (chart) => ({
    ...frame(chart),
    marks: [
      {
        data: chart.data[0],
        end: 'point',
        gap: 0,
        label: { offset: 5, position: 'right', text: '{name}' },
        type: 'funnel',
        value: 'value',
        ...keys,
      },
    ],
  })

const rowsOf = (chart: Recorded) => chart.data[0] as readonly Row[]
const half = ({ height, width }: Recorded) => Math.min(height, width) / 2

const charts: Readonly<Record<string, Convert>> = {
  Cell__CellPieExample: one({ label: outside }),
  FunnelChart__FunnelChartExample: funnel({}),
  Funnel__FunnelExample: funnel({
    direction: 'up',
    label: { offset: 20, position: 'right', text: '{name}' },
  }),
  // Recharts takes 80% of the width from the left edge, and it does not center
  // the funnel.
  Label__LabelFunnelPositions: (chart) => ({
    ...frame({
      ...chart,
      plot: [0, chart.plot[1], chart.plot[2] * 0.8, chart.plot[3]],
    }),
    data: chart.data[0],
    marks: positions.map((position) => ({
      direction: 'up',
      end: 'point',
      label:
        typeof position === 'string'
          ? { offset: 5, position, text: toCamel(position) }
          : { anchor: 'end', position, text: 'custom' },
      type: 'funnel',
      value: 'value',
    })),
  }),
  Label__LabelPiePositions: (chart) => ({
    ...frame(chart),
    marks: ['center', 'inside', 'outside'].map((position) => {
      const label = { offset: 5, position, text: position }
      return arc(chart, { gap: 10, inner: 0.3, label, radius: 9, value: 'x' })
    }),
  }),
  Label__LabelRadialBarPositions: (chart) =>
    ['inside_start', 'inside_end', 'end'].map((position) => ({
      ...frame(chart),
      ...rings([0, 250]),
      coordinates: polar(chart, { angle: 'y', end: 360, inner: 0.3, start: 0 }),
      data: rowsOf(chart).map((row, i) => ({ ...row, i: `row ${i}` })),
      marks: [
        {
          label: { offset: 5, position, text: toCamel(position) },
          size: 42,
          type: 'bar',
          x: 'i',
          y: 'x',
        },
      ],
    })),
  PieChart__CustomActiveShapePieChart: one({ inner: 0.6 }),
  PieChart__NightingaleChart: (chart) => {
    const most = Math.max(...rowsOf(chart).map((row) => Number(row['value'])))
    const data = rowsOf(chart).map((row) => {
      return { ...row, rim: 0.25 + (Number(row['value']) / most) * 0.65 }
    })
    const keys = {
      end: -247.5,
      inner: 0.1,
      outer: 'rim',
      start: 112.5,
      weight: 'weight',
    }
    return { ...frame(chart), marks: [arc({ ...chart, data: [data] }, keys)] }
  },
  PieChart__PieChartInFlexbox: centered,
  PieChart__PieChartInGrid: centered,
  PieChart__PieChartWithCustomizedLabel: one({
    label: { position: 'inside', text: '{percent}' },
  }),
  PieChart__PieChartWithNeedle: (chart) => {
    // The example fixes its radii in pixels, and its center lies 100 pixels
    // inside the plot.
    const [, , width, height] = chart.plot
    const most = Math.min(width, height) / 2
    const circle = { center: [100 / width, 100 / height], end: 0, start: 180 }
    return {
      ...frame(chart),
      marks: [
        arc(chart, { ...circle, inner: 50 / most, outer: 100 / most }),
        { ...circle, outer: 75 / most, type: 'needle', value: 40 },
      ],
    }
  },
  PieChart__PieChartWithPaddingAngle: one({
    gap: 5,
    inner: 0.8,
    outer: 1,
    radius: 50,
  }),
  PieChart__PieWithGradient: one({ inner: 0.2, value: 'x' }),
  PieChart__StraightAnglePieChart: one({
    center: [0.5, 1],
    end: 0,
    label: outside,
    outer: 1.2,
    start: 180,
  }),
  PieChart__TwoLevelPieChart: (chart) => ({
    ...frame(chart),
    marks: [
      arc(chart, { fill: { color: '#8884D8' }, outer: 0.5 }),
      arc(chart, { fill: { color: '#82CA9D' }, inner: 0.6, label: outside }, 1),
    ],
  }),
  RadarChart__SimpleRadarChart: radar(['A'], [0, 120], [0, 30, 60, 90, 120]),
  RadarChart__SpecifiedDomainRadarChart: radar(
    ['A', 'B'],
    [0, 150],
    [0, 40, 80, 120, 150],
  ),
  RadialBarChart__RadialBarChartClickToFocusLegendExample: (chart) => ({
    ...frame(chart),
    ...rings([0, Math.max(...rowsOf(chart).map((row) => Number(row['x'])))]),
    coordinates: polar(chart, { angle: 'y', end: 360, start: 0 }),
    data: chart.data[0],
    marks: [
      {
        background: true,
        radius: 10,
        size: 13,
        type: 'bar',
        x: 'label',
        y: 'x',
      },
    ],
  }),
  RadialBarChart__SimpleRadialBarChart: (chart) => ({
    ...frame(chart),
    ...rings([0, Math.max(...rowsOf(chart).map((row) => Number(row['uv'])))]),
    coordinates: polar(chart, { angle: 'y', end: 360, start: 0 }, 0.3),
    data: chart.data[0],
    marks: [
      {
        background: true,
        label: { offset: 5, position: 'inside_start' },
        size: 14,
        type: 'bar',
        x: 'name',
        y: 'uv',
      },
    ],
  }),
  RadialBarChart__WindRoseChart: (chart) => ({
    ...frame(chart),
    axes: {
      x: { grid: true, hidden: true },
      y: { domain: [0, 35], hidden: true, ticks: [0, 9, 18, 27, 35] },
    },
    coordinates: polar(chart, { inner: 0.1 }),
    data: chart.data[0],
    marks: [
      {
        gap: 0,
        stack: 'wind',
        type: 'bar',
        width: 0.8,
        x: 'direction',
        y: ['low', 'medium', 'high'],
      },
    ],
  }),
  ResponsiveContainer__PieResponsiveContainer: one({ label: outside }),
  Sankey__SankeyCustomNodeExample: (chart) => {
    const label = { offset: 6, text: '{name}' }
    const mark = {
      data: chart.data[0],
      label,
      node_gap: 50,
      node_width: 10,
      type: 'flow',
    }
    return { ...frame(chart), marks: [mark] }
  },
  SunburstChart__BundleSizeSunburst: (chart) => sunburst(chart, 65, 190),
  SunburstChart__SunburstChartExample: (chart) =>
    sunburst(chart, 50, half(chart), { start: 90 }),
  SunburstChart__SunburstChartThemeColors: (chart) =>
    sunburst(chart, 50, half(chart)),
  TreeMap__BundleSizeTreemap: (chart) => tree(chart, { depth: 1 }),
  TreeMap__CustomContentTreemap: (chart) => {
    return tree(chart, { aspect: (1 + Math.sqrt(5)) / 2, value: 'size' })
  },
  TreeMap__NestedTreemap: (chart) => tree(chart, { depth: 1, value: 'size' }),
  TreeMap__SimpleTreemap: (chart) => tree(chart, { value: 'size' }),
  // The space inside each branch also surrounds the whole tree.
  TreeMap__TreemapWithPaddingAndGaps: (chart) => {
    const plot = [6, 6, chart.plot[2] - 12, chart.plot[3] - 12] as const
    return tree({ ...chart, plot }, { gap: 6, padding: 6, value: 'size' })
  },
  // The example fixes the radius in pixels.
  ZIndexLayer__ShadowDomExample: (chart) =>
    one({
      label: { offset: 20, position: 'outside', text: '{name} {percent}' },
      outer:
        100 / half({ ...chart, height: chart.plot[3], width: chart.plot[2] }),
    })(chart),
}

/** Returns the charts of a recording. */
export function convert(name: string, chart: Recorded): readonly Row[] {
  const made = charts[name]?.(chart)
  if (!made) throw new Error(`No chart stands for ${name}.`)
  return (Array.isArray(made) ? made : [made]) as readonly Row[]
}

/** Returns a tree with one branch open. */
export function openBranch(chart: Row, place: number): Row {
  const marks = (chart['marks'] as readonly Row[]).map((mark) => ({
    ...mark,
    root: [place],
  }))
  return { ...chart, marks }
}
