// Gives the converted charts the paint of their examples: colors, gradients,
// patterns, layers, and shapes that an application draws. Each entry follows
// the source of the example.

import type { Chart, Mark, Row } from '../file.js'
import type { Chart as Recorded } from './convert.js'
import type { Drawn } from './drawn.js'

type Marks = readonly Mark[]
type Repaint = (marks: Marks, recorded: Recorded) => Marks

const blue = '#3182BD'

/** Adds keys to a mark. The keys of a converted mark are plain JSON. */
const paint = (mark: Mark | undefined, keys: object) =>
  ({ ...mark, ...keys }) as Mark

/** Draws a line of one pixel. */
const line = (mark: Mark | undefined, color: string, keys: object = {}) =>
  paint(mark, { fill: { color }, stroke_width: 1, ...keys })

/**
 * Draws the points of a line as Recharts does: white circles with a thin line
 * around them.
 */
const points = (
  mark: Mark | undefined,
  color: string,
  keys: object = {},
): Mark => {
  const { axis, data, x, y } = mark!
  const look = {
    fill: { color: '#FFFFFF' },
    size: 6,
    stroke: { color },
    stroke_width: 1,
  }
  return { ...look, axis, data, type: 'dot', x, y, ...keys } as Mark
}

/** Fills an area below a thin line. */
const area = (mark: Mark | undefined, color: string, keys: object = {}) =>
  line(mark, color, { fill_opacity: 0.6, ...keys })

/** Paints each bar with a definition of the application. */
function define(id: string, definition: string, stroke = 'none') {
  return ({ height, row, width, x, y }: Drawn) => {
    const name = `${id}-${row}`
    const box = `x="${x}" y="${y}" width="${width}" height="${height}"`
    return (
      `<defs>${definition.replace(' ', ` id="${name}" `)}</defs>` +
      `<rect ${box} fill="url(#${name})" stroke="${stroke}"/>`
    )
  }
}

/** Returns a tile with a white texture on a color. */
function tile(
  size: number,
  turn: number,
  color: string,
  paths: string,
  width = 0,
): string {
  const line = width
    ? `fill="none" stroke="#fff" stroke-width="${width}"`
    : 'fill="#fff"'
  return (
    `<pattern width="${size}" height="${size}" patternUnits="userSpaceOnUse" ` +
    `patternTransform="rotate(${turn})"><rect width="${size}" height="${size}" fill="${color}"/>` +
    `<path d="${paths}" ${line} opacity="0.5"/></pattern>`
  )
}

const hearts =
  'M6 10.5L1.8 6.3a2.4 2.4 0 0 1 3.4-3.4L6 3.7l.8-.8a2.4 2.4 0 0 1 3.4 3.4z'
const stars =
  'M3-1.624L4.038 1.571L7.397 1.571L4.68 3.546L5.718 6.741L3 4.766L.282 6.741L1.32 3.546L-1.397 ' +
  '1.571L1.962 1.571ZM9 4.376L10.038 7.571L13.397 7.571L10.68 9.546L11.718 12.741L9 10.766L6.282 ' +
  '12.741L7.32 9.546L4.603 7.571L7.962 7.571Z'
const diamonds =
  'M3-1.559L5.632 3L3 7.559L.368 3ZM9 4.441L11.632 9L9 13.559L6.368 9Z'

/** The sad face of the example with custom dots. */
const face =
  'M517.12 53.248q95.232 0 179.2 36.352t145.92 98.304 98.304 145.92 36.352 179.2-36.352 179' +
  '.2-98.304 145.92-145.92 98.304-179.2 36.352-179.2-36.352-145.92-98.304-98.304-145.92-36.' +
  '352-179.2 36.352-179.2 98.304-145.92 145.92-98.304 179.2-36.352zM663.552 261.12q-15.36 0' +
  '-28.16 6.656t-23.04 18.432-15.872 27.648-5.632 33.28q0 35.84 21.504 61.44t51.2 25.6 51.2' +
  '-25.6 21.504-61.44q0-17.408-5.632-33.28t-15.872-27.648-23.04-18.432-28.16-6.656zM373.76 ' +
  '261.12q-29.696 0-50.688 25.088t-20.992 60.928 20.992 61.44 50.688 25.6 50.176-25.6 20.48' +
  '-61.44-20.48-60.928-50.176-25.088zM520.192 602.112q-51.2 0-97.28 9.728t-82.944 27.648-62' +
  '.464 41.472-35.84 51.2q-1.024 1.024-1.024 2.048-1.024 3.072-1.024 8.704t2.56 11.776 7.16' +
  '8 11.264 12.8 6.144q25.6-27.648 62.464-50.176 31.744-19.456 79.36-35.328t114.176-15.872q' +
  '67.584 0 116.736 15.872t81.92 35.328q37.888 22.528 63.488 50.176 17.408-5.12 19.968-18.9' +
  '44t0.512-18.944-3.072-7.168-1.024-3.072q-26.624-55.296-100.352-88.576t-176.128-33.28z'

/** The airplane of the metro map. */
const airplane =
  'M194.67321 0 70.641958 53.625c-10.38227-6.92107-34.20058-21.27539-38.90545-23.44898-39.4' +
  '400301-18.22079-36.9454001 14.73107-20.34925 24.6052 4.53917 2.70065 27.72352 17.17823 4' +
  '3.47345 26.37502l17.90625 133.9375 22.21875 13.15625 11.531252-120.9375 71.53125 36.6875' +
  ' 3.84375 39.21875 14.53125 8.625 11.09375-42.40625.125.0625 30.8125-31.53125-14.875-8-35' +
  '.625 16.90625-68.28125-42.4375L217.36071 12.25 194.67321 0z'

/**
 * Draws a part of a line at full strength, and the rest pale. Recharts does
 * this at a pointer.
 */
const split = (color: string) => ({
  color,
  gradient: { angle: 0, stops: [[0], [0.5], [0.5, null, 0.3], [1, null, 0.3]] },
})

const station = (mark: Mark | undefined, color: string) => {
  const look = {
    fill: { color },
    size: 20,
    stroke: { color: '#FFFFFF' },
    stroke_width: 3,
  }
  return points(mark, '', { ...look, layer: 2 })
}

/** Draws a station with an airplane on it. */
const airport = (mark: Mark | undefined, color: string) =>
  paint(mark, {
    layer: 3,
    shape: ({ x, y }: Drawn) =>
      `<circle cx="${x}" cy="${y}" r="20" fill="${color}" stroke="#fff" stroke-width="3"/>` +
      `<path transform="translate(${x - 11.9227} ${y - 11.4125}) scale(.1)" ` +
      `fill="#000" fill-rule="evenodd" d="${airplane}"/>`,
  })

const spikes = [
  '#0088FE',
  '#00C49F',
  '#FFBB28',
  '#FF8042',
  'red',
  'pink',
  'black',
]

/** Draws a bar as a spike. */
function spike({ height, row, width, x, y }: Drawn): string {
  const [low, middle, third] = [y + height, x + width / 2, y + height / 3]
  const d =
    `M${x} ${low}C${x + width / 3} ${low} ${middle} ${third} ${middle} ${y}` +
    `C${middle} ${third} ${x + (2 * width) / 3} ${low} ${x + width} ${low}Z`
  return `<path d="${d}" fill="${spikes[row % spikes.length]}"/>`
}

const cells = ['#8884D8', '#83A6ED', '#8DD1E1', '#82CA9D', '#A4DE6C', 'none']

/** Puts the paint of an example on the marks of its chart. */
export const repaints: Readonly<Record<string, Repaint>> = {
  AreaChart__AreaChartExample: ([x, y]) =>
    [[x, '#8884D8'] as const, [y, '#82CA9D'] as const].map(([mark, color]) => {
      const gradient = {
        stops: [
          [0.05, null, 0.8],
          [0.95, null, 0],
        ],
      }
      return area(mark, color, { fill: { color, gradient }, fill_opacity: 1 })
    }),
  AreaChart__AreaChartFillByValue: ([mark], { axes, height, plot }) => {
    // The gradient of the example spans the whole picture, and not the plot
    // alone.
    const [low = 0, high = 0] = (axes.find((axis) => axis.axis === 'y')
      ?.domain ?? []) as number[]
    const unit = (high - low) / plot.height
    const [top, end] = [high + plot.y * unit, high - (height - plot.y) * unit]
    const loss = [
      [end, '#FF0000', 1],
      [0, '#FF0000', 0.1],
    ]
    const stops = [...loss, [0, '#008000', 0.1], [top, '#008000', 1]]
    const fill = { color: '#000000', gradient: { space: 'data', stops } }
    return [area(mark, '#000000', { fill, stroke: { color: '#000000' } })]
  },
  AreaChart__PercentAreaChart: (marks) => marks.map((mark) => area(mark, blue)),
  BarChart__BarChartWithMinHeight: (marks) =>
    marks.map((mark) => paint(mark, { fill: { color: '#000000' } })),
  BarChart__BarChartWithPatternFill: ([fade, diagonal, heart, corner]) => [
    paint(fade, {
      fill: { color: '#000000', gradient: { stops: [[0], [1, null, 0.2]] } },
    }),
    paint(diagonal, {
      shape: define('diagonal', tile(8, 45, '#000', 'M0 4H8', 3)),
    }),
    paint(heart, { shape: define('heart', tile(12, 0, '#000', hearts)) }),
    paint(corner, {
      shape: define(
        'corner',
        '<linearGradient x1="0" y1="0" x2="0.4" y2="0.8"><stop offset="0" stop-color="#ff7300"/>' +
          '<stop offset="1" stop-color="#fff"/></linearGradient>',
      ),
    }),
  ],
  BarChart__BarChartWithThemePatterns: (marks) => {
    const tiles = [
      ['#b65700', tile(12, 0, '#b65700', stars)],
      ['#017a58', tile(8, 45, '#017a58', 'M0 4H8M4 0V8', 1.5)],
      ['#2373e6', tile(8, 45, '#2373e6', 'M0 4H8', 3)],
      ['#a5386e', tile(12, 0, '#a5386e', diamonds)],
    ] as const
    return marks.map((mark, i) => {
      const [color = '', definition = ''] = tiles[i] ?? []
      return paint(mark, { shape: define(`series-${i}`, definition, color) })
    })
  },
  BarChart__Candlestick: ([bar], { data }) => [
    paint(bar, {
      // The lengths of the bar turn a price into pixels, for the line behind
      // it.
      shape: ({ from, height, row, to, width, x, y }: Drawn) => {
        const { close, high, low, open } = data[row] as Readonly<
          Record<string, number>
        >
        const px = (price = 0) =>
          y + ((Math.max(from, to) - price) * height) / Math.abs(to - from)
        const line = `<path d="M${x + width / 2} ${px(high)}V${px(low)}" stroke="#000" stroke-width="1.5"/>`
        const color = open! < close! ? 'green' : 'red'
        const box = `x="${x}" y="${y}" width="${width}" height="${height}"`
        return `${line}<rect ${box} fill="${color}"/>`
      },
    }),
  ],
  BarChart__CustomShapeBarChart: ([bar]) => [paint(bar, { shape: spike })],
  Cell__CellBarExample: ([bar]) => [
    paint(bar, {
      shape: ({ height, row, width, x, y }: Drawn) =>
        `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="none" ` +
        `stroke="${cells[row]}" stroke-width="${row === 2 ? 4 : 1}"/>`,
    }),
  ],
  ComposedChart__BandedChart: ([band, middle]) => [
    area(band, '#CCCCCC'),
    line(middle, '#FF00FF'),
    points(middle, '#FF00FF'),
  ],
  ComposedChart__TargetPriceChart: ([range, low, price, target]) => [
    area(range, '#FFA500', { fill_opacity: 0.12 }),
    line(low, '#FFFFFF', { opacity: 0 }),
    line(price, '#483D8B'),
    line(target, '#FF8C00'),
  ],
  Legend__LegendStylesExample: (marks) =>
    marks.map((mark) => paint(mark, { fill: { color: '#000000' } })),
  LineChart__CompareTwoLines: ([deposits, compared, value]) => {
    // The pointer of the recording lies on this row.
    const [low, high] = [value, compared].map(
      (mark) => (mark?.['data'] as readonly Row[] | undefined)?.[49],
    )
    const at = { x: { value: String(low?.['at']) } }
    const dot = {
      ...at,
      fill: { color: '#000000' },
      size: 8,
      stroke: { color: '#FFFFFF' },
    }
    const dots = { dash: [0.1, 4], ends: 'round' }
    const link = {
      ...at,
      dash: false,
      ends: 'round',
      fill: { color: '#000AFF' },
      type: 'rule',
    }
    return [
      line(deposits, '', { fill: split('#8C9699'), stroke_width: 2 }),
      line(compared, '', { ...dots, fill: split('#000000'), stroke_width: 2 }),
      line(value, '#3E63DD'),
      {
        ...link,
        opacity: 0.4,
        stroke_width: 12,
        y1: low?.['value'],
        y2: high?.['value'],
      } as unknown as Mark,
      {
        ...dot,
        layer: 1,
        stroke_width: 2,
        type: 'dot',
        y: high?.['value'],
      } as unknown as Mark,
      {
        ...dot,
        layer: 1,
        stroke_width: 2,
        type: 'dot',
        y: low?.['value'],
      } as unknown as Mark,
    ]
  },
  LineChart__CustomizedDotLineChart: ([x, y]) => [
    line(x, blue, {
      points: true,
      shape: (drawn: Drawn) =>
        drawn.type === 'path'
          ? null
          : `<svg x="${drawn.x - 10}" y="${drawn.y - 10}" width="20" height="20" fill="red" ` +
            `viewBox="0 0 1024 1024"><path d="${face}"/></svg>`,
    }),
    line(y, blue),
    points(y, blue),
  ],
  LineChart__DynamicZIndexLineChart: ([uv, pv, amt]) => [
    line(uv, '#8884D8'),
    line(pv, '#82CA9D'),
    line(amt, '#FFC658', { layer: -1, opacity: 0.5 }),
    points(uv, '#8884D8', { layer: 1 }),
    points(pv, '#82CA9D', { layer: 1 }),
    points(amt, '#FFC658', { layer: 1, opacity: 0.5 }),
  ],
  ScatterChart__BubbleChart: ([mark]) => [
    paint(mark, {
      fill: { color: '#000000' },
      stroke: { color: '#000000' },
      stroke_width: 0,
    }),
  ],
  Tooltip__CustomContentOfTooltip: ([bar]) => [
    paint(bar, { fill: { color: '#000000' } }),
  ],
  ZIndexLayer__CustomizeCustomElement: ([bar], { plot }) => [
    paint(bar, {
      fill: { color: '#0EA5E9' },
      // The first bar also draws the frame of the example around the plot.
      shape: ({ height, row, width, x, y }: Drawn) => {
        const box = `x="${plot.x}" y="${plot.y}" width="${plot.width}" height="${plot.height}"`
        const line = 'fill="none" stroke="#64748b" stroke-dasharray="4 4"'
        const frame = row === 0 ? `<rect ${box} ${line}/>` : ''
        return `<rect x="${x}" y="${y}" width="${width}" height="${height}"/>${frame}`
      },
    }),
  ],
  ZIndexLayer__PrahaMetro: ([
    c,
    a,
    b,
    mustek,
    muzeum,
    florenc,
    central,
    veleslavin,
  ]) => {
    const [green, yellow, red] = ['#1AA300', '#FED330', '#FF242E']
    const wide = { ends: 'flat', stroke_width: 15 }
    const under = (mark: Mark | undefined, color: string) => {
      return paint(mark, {
        fill: { color },
        layer: 1,
        stroke: { color },
        stroke_width: 0,
      })
    }
    return [
      line(c, red, wide),
      line(a, green, wide),
      line(b, yellow, wide),
      under(mustek, green),
      under(muzeum, red),
      under(florenc, red),
      station(c, red),
      station(a, green),
      station(b, yellow),
      airport(central, red),
      airport(veleslavin, green),
    ]
  },
}

/** Returns the chart of an example with its paint. */
export function repaint(name: string, chart: Chart, recorded: Recorded): Chart {
  const run = repaints[name]
  return run ? { ...chart, marks: run(chart.marks, recorded) } : chart
}
