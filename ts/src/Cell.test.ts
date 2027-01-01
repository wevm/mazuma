// Charts from code have the bytes of the same chart files in the core.
import { Axes, Cell, Chart, Label, Legend, Line, Scale } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import type { Chart as File } from '../test/file.js'
import { render as draw } from '../test/oracle.js'

const products = [
  { kind: 'A', price: 45 },
  { kind: 'B', price: 48 },
]
const calls = [
  { calls: 48, day: '2026-12-01', hour: '8:00' },
  { calls: 61, day: '2026-12-01', hour: '9:00' },
  { calls: null, day: '2026-12-02', hour: '8:00' },
  { calls: 54, day: '2026-12-02', hour: '9:00' },
]

test.for<readonly [title: string, chart: Chart.Chart, file: File]>([
  [
    'a heatmap over days',
    {
      axes: Axes.create({ x: { scale: Scale.time } }),
      data: calls,
      legend: Legend.ramp(),
      marks: [
        Cell.create({
          fill: Scale.color('calls'),
          label: Label.create(),
          x: 'day',
          y: 'hour',
        }),
      ],
    },
    {
      data: calls,
      marks: [
        { fill: 'calls', label: true, type: 'cell', x: 'day', y: 'hour' },
      ],
    },
  ],
  [
    'an area behind a line',
    {
      data: products,
      legend: Legend.ramp(),
      marks: [
        Cell.create({ y1: 40, y2: 60 }),
        Line.create({ x: 'kind', y: 'price' }),
      ],
    },
    {
      data: products,
      marks: [
        { type: 'cell', y1: 40, y2: 60 },
        { type: 'line', x: 'kind', y: 'price' },
      ],
    },
  ],
])('%s has the same bytes as the chart file', ([, chart, file]) => {
  expect(Chart.toSvg(chart)).toBe(draw(file))
})
