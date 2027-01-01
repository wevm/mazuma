// Charts from code have the bytes of the same chart files in the core.
import {
  Axes,
  Chart,
  ChartFile,
  Fill,
  Label,
  Legend,
  Look,
  Marker,
  Marks,
  Scale,
  Size,
} from 'mazuma'
import { expect, test } from 'vite-plus/test'
import type { Chart as File } from '../test/file.js'
import { render as draw } from '../test/oracle.js'

const products = [
  { kind: 'A', price: 45, votes: 78, weight: 84 },
  { kind: 'B', price: 48, votes: 145, weight: 57 },
  { kind: 'A', price: 78, votes: null, weight: 94 },
]
const scatter = Axes.create({ x: { scale: Scale.linear } })

test.for<readonly [title: string, chart: Chart.Chart, file: File]>([
  [
    'a scatter chart with an area for each number',
    {
      axes: scatter,
      data: products,
      marks: [
        Marks.dot({
          size: Size.scale('votes', [4, 30]),
          x: 'weight',
          y: 'price',
        }),
      ],
    },
    {
      data: products,
      marks: [
        {
          size: 'votes',
          size_range: [4, 30],
          type: 'dot',
          x: 'weight',
          y: 'price',
        },
      ],
    },
  ],
  [
    'dots with a color, a shape, a line, and words',
    {
      axes: scatter,
      data: products,
      legend: Legend.ramp(),
      marks: [
        Marks.dot({
          fill: Fill.scale('votes'),
          label: Label.create(),
          look: Look.create({ opacity: 0.5 }),
          size: 12,
          marker: Marker.plus,
          x: 'weight',
          y: 'price',
        }),
      ],
    },
    {
      data: products,
      marks: [
        {
          fill: 'votes',
          label: true,
          opacity: 0.5,
          size: 12,
          symbol: 'cross',
          type: 'dot',
          x: 'weight',
          y: 'price',
        },
      ],
    },
  ],
  [
    'dots beside level bars',
    {
      axes: Axes.level(),
      data: products.slice(0, 2),
      legend: Legend.ramp(),
      marks: [
        Marks.bar({ x: 'price', y: 'kind' }),
        Marks.dot({ x: 'weight', y: 'kind' }),
      ],
    },
    {
      data: products.slice(0, 2),
      marks: [
        { type: 'bar', x: 'price', y: 'kind' },
        { type: 'dot', x: 'weight', y: 'kind' },
      ],
    },
  ],
])('%s has the same bytes as the chart file', ([, chart, file]) => {
  expect(Chart.toSvg(chart)).toBe(draw(file))
})

test.for([
  ['marks[0]', { x: 'weight' }, 'dot needs x and y'],
  [
    'marks[0].size',
    { size: 0, x: 'weight', y: 'price' },
    'expected a diameter above 0 pixels',
  ],
  [
    'marks[0].size_range',
    { size_range: [9, 4], x: 'weight', y: 'price' },
    'the smaller one first',
  ],
  [
    'marks[0].symbol',
    { symbol: 'heart', x: 'weight', y: 'price' },
    'expected circle, cross',
  ],
] as const)(
  'a mistake of a dot at %s names its place',
  ([path, mark, message]) => {
    const chart = { data: products, marks: [{ type: 'dot', ...mark }] }
    expect(() => ChartFile.parse(chart)).toThrow(
      expect.objectContaining({
        message: expect.stringContaining(message),
        path,
      }),
    )
  },
)
