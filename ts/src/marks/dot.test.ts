// Charts from code have the bytes of the same chart files in the core.

import {
  axes,
  bar,
  type Chart,
  colorScale,
  dot,
  label,
  level,
  linear,
  look,
  plus,
  ramp,
  render,
  sizeScale,
} from '@wevm/sanguine'
import { fromJson } from '@wevm/sanguine/json'
import { expect, test } from 'vite-plus/test'
import type { Chart as File } from '../../test/file.js'
import { render as draw } from '../../test/oracle.js'

const products = [
  { kind: 'A', price: 45, votes: 78, weight: 84 },
  { kind: 'B', price: 48, votes: 145, weight: 57 },
  { kind: 'A', price: 78, votes: null, weight: 94 },
]
const scatter = axes({ x: { scale: linear } })

test.for<readonly [title: string, chart: Chart, file: File]>([
  [
    'a scatter chart with an area for each number',
    {
      axes: scatter,
      data: products,
      marks: [
        dot({ size: sizeScale('votes', [4, 30]), x: 'weight', y: 'price' }),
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
      legend: ramp(),
      marks: [
        dot({
          fill: colorScale('votes'),
          label: label(),
          look: look({ opacity: 0.5 }),
          size: 12,
          symbol: plus,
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
      axes: level(),
      data: products.slice(0, 2),
      legend: ramp(),
      marks: [bar({ x: 'price', y: 'kind' }), dot({ x: 'weight', y: 'kind' })],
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
  expect(render(chart)).toBe(draw(file))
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
    expect(() => fromJson(chart)).toThrow(
      expect.objectContaining({
        message: expect.stringContaining(message),
        path,
      }),
    )
  },
)
