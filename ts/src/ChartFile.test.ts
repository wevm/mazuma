import { Chart, ChartFile, Line, Scale } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import * as Charts from '../test/charts.js'
import { render as core } from '../test/oracle.js'
import * as Oracle from '../test/parity/oracle.js'
import { parts } from '../test/parity/parts.js'
import type { Json } from '../test/parity/values.js'
import theme from '../test/theme.json' with { type: 'json' }

test.for(Charts.cases)(
  'the shared chart $name has the same bytes as the one of the core',
  (item) => {
    const chart = Charts.read(item) as Json
    for (const turn of [0, 1, 2]) expect(Oracle.compare(chart, turn)).toBeNull()
  },
)

test('the random charts of a part name each shared chart that they stand for', () => {
  const covered = Object.values(parts).flatMap((part) => part.cases ?? [])
  expect([...covered].sort()).toEqual(
    Charts.cases.map(({ name }) => name).sort(),
  )
})

test('the sizes of an own theme reach every part, also one for a reader', () => {
  const { sizes } = ChartFile.parse({ data, marks, theme }).theme!
  expect(sizes!.tooltip).toMatchObject({ edge: 2, radius: 8, shadow: 0.5 })
  expect(sizes!.tooltip!.highlight).toEqual([
    '#a832681f',
    '#f27aa93d',
    0.12,
    0.24,
  ])
  expect(sizes!.motion).toEqual({
    enter: 0.45,
    fade: 0.25,
    key: 0.15,
    pointer: 0.3,
    update: 0.4,
  })
  expect(sizes!.hover).toEqual({ dim: 0.35, line: 3, veil: 0.5 })
  expect(sizes!.cell).toEqual({ gap: 6 })
  expect(sizes!.tooltipTitle!.slice(0, 2)).toEqual([12, 16])
})

test('a date of JavaScript draws as its text in a file', () => {
  const rows = [
    new Date('2026-12-28'),
    new Date('2026-12-30T10:15:00Z'),
    new Date(NaN),
  ].map((day, i) => ({ day, visits: 1204 + i }))
  const file = { data: rows, marks: [{ type: 'line', x: 'day', y: 'visits' }] }
  const svg = core(file as never)
  expect(Chart.toSvg(ChartFile.parse(file))).toBe(svg)
  const marks = [Line.create({ x: 'day', y: 'visits' })]
  expect(
    Chart.toSvg({ axes: { x: { scale: Scale.time } }, data: rows, marks }),
  ).toBe(svg)
})

test('dates need no zero and no step', () => {
  const rows = [
    { day: '2026-12-28', visits: 1204 },
    { day: '2026-12-30', visits: 1377 },
  ]
  const file = {
    axes: { x: { tick_step: 1e9, zero: true } },
    data: rows,
    marks: [{ type: 'line', x: 'day', y: 'visits' }],
  }
  expect(Oracle.compare(file)).toBeNull()
})

const data = [{ month: 'Jan', sales: 4 }]
const place = { x: 'month', y: 'sales' }
const marks = [{ type: 'bar', ...place }]
const fonts = { text: { families: ['a"b'] } }
test.for([
  ['marks', { data }, 'a chart needs a list of marks'],
  ['titel', { data, marks, titel: 'Sales' }, 'unknown key'],
  ['title', { data, marks, title: 4 }, 'expected text'],
  ['width', { data, marks, width: 9e9 }, 'expected a number from 40 to 4,096'],
  ['data', { data: 4, marks }, 'data must be a list of objects'],
  [
    'axes.y.ticks',
    { axes: { y: { ticks: 0 } }, data, marks },
    'expected a number from 1 to 100',
  ],
  [
    'axes.y.format',
    { axes: { y: { format: 'x' } }, data, marks },
    'expected a pattern such as',
  ],
  [
    'axes.y.type',
    { axes: { y: { type: 'toString' } }, data, marks },
    'expected category',
  ],
  [
    'axes.y.domain',
    { axes: { y: { domain: [4, 1] } }, data, marks },
    'the first end',
  ],
  ['marks[0].type', { data, marks: [{ type: 'pie' }] }, 'is not a mark'],
  [
    'axes.y.exponent',
    { axes: { y: { exponent: 0, type: 'power' } }, data, marks },
    'expected a number from 0.01 to 10',
  ],
  [
    'marks[0].curve.type',
    { data, marks: [{ ...marks[0], curve: { tension: 1 }, type: 'line' }] },
    'only cardinal has a tension',
  ],
  ['axes.z', { axes: { z: {} }, data, marks }, 'starts with x or y'],
  [
    'theme.bar.radius',
    { data, marks, theme: { bar: { radius: -1 } } },
    'from 0 to 100',
  ],
  [
    'theme.fonts.text.families',
    { data, marks, theme: { fonts } },
    'the name of a font',
  ],
  [
    'marks[1]',
    { data, marks: [...marks, { type: 'rule', x: { value: 'Mar' } }] },
    'no category',
  ],
  [
    'data',
    { data: [{ month: 'Jan', sales: [4] }], marks },
    'holds a list or an object',
  ],
  [
    'marks[0].y',
    { data, marks: [{ ...marks[0], y: 'cost' }] },
    "no column 'cost'",
  ],
  [
    'marks[0].dash',
    { data, marks: [{ ...marks[0], dash: [0, 0] }] },
    '1 pixel or more',
  ],
  ['marks[0].x', { data, marks: [{ type: 'bar', y: 'sales' }] }, 'bar needs x'],
  [
    'marks[0].fill.color',
    { data, marks: [{ ...marks[0], fill: { color: '"/><script>' } }] },
    'expected a color such as',
  ],
  [
    'marks[0]',
    { data, marks: [{ type: 'dot', x: { value: 'Mar' }, y: 'sales' }] },
    'no category',
  ],
  [
    'marks[0].fill',
    { data, marks: [{ fill: null, type: 'text', ...place }] },
    'or a series',
  ],
  [
    'marks[0].label',
    { data, marks: [{ ...marks[0], label: null }] },
    'expected true, text, or an',
  ],
  [
    'marks[0].format',
    { data, marks: [{ ...marks[0], format: 'x', label: true }] },
    'expected a pattern such as',
  ],
  [
    'axes.y.exponent',
    { axes: { y: { exponent: '2' } }, data, marks },
    'expected a number',
  ],
  ['zoom.speed', { data, marks, zoom: { speed: 1 } }, 'unknown key'],
  ['zoom.axis', { data, marks, zoom: { axis: 'z' } }, 'expected one of'],
  [
    'zoom.by',
    { data, marks, zoom: { by: ['shake'] } },
    'drag, keys, pinch, wheel',
  ],
  [
    'zoom.brush',
    { data, marks, zoom: { axis: 'y', brush: true } },
    'a brush moves the x axis',
  ],
  [
    'zoom.range',
    { data, marks, zoom: { range: ['Jan', 'Dec'] } },
    "'Dec' is not a name",
  ],
  ['zoom.range', { data, marks, zoom: { range: [1] } }, 'expected two ends'],
  [
    'zoom.range',
    { data, marks, zoom: { axis: 'xy', range: [1, 2] } },
    'an object with x and y',
  ],
  [
    'zoom.range.y',
    { data, marks, zoom: { range: { y: [1, 2] } } },
    'does not zoom',
  ],
] as const)('a mistake at %s names its place', ([path, chart, message]) => {
  // The data decides about a category, so its mistake shows when the chart
  // draws.
  expect(() => Chart.toSvg(ChartFile.parse(chart))).toThrow(
    expect.objectContaining({
      message: expect.stringContaining(message),
      name: 'ChartFile.FileError',
      path,
    }),
  )
})
