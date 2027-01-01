import { Bar, Chart, Field, Line, Scale } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { render as draw } from '../test/oracle.js'

const axes = { y: { scale: Scale.log } }
const data = [
  { fast: 12, month: 'Jan', slow: 180 },
  { fast: 9, month: 'Feb', slow: 0 },
]

test('bars from zero have no place on a log axis, and neither does zero itself', () => {
  const y = { type: 'log' as const }
  for (const type of ['bar', 'line'] as const) {
    const marks = [{ type, x: 'month', y: 'slow' }]
    expect(() => draw({ axes: { y }, data, marks })).toThrow('a log axis')
  }
  const bars = [Bar.create({ x: 'month', y: 'fast' })]
  expect(() => Chart.toSvg({ axes, data, marks: bars })).toThrow(
    'a log axis has no zero',
  )
  const lines = [Line.create({ x: 'month', y: 'slow' })]
  expect(() => Chart.toSvg({ axes, data, marks: lines })).toThrow(
    'a log axis needs values above zero',
  )
})

test('a bar between two values takes the space of their ratio', () => {
  const rows = [
    { from: 1, month: 'Jan', to: 10 },
    { from: 100, month: 'Feb', to: 1000 },
  ]
  const marks = [Bar.create({ x: 'month', y: Field.range('from', 'to') })]
  const svg = Chart.toSvg({ axes, data: rows, marks })
  const heights = [
    ...svg.matchAll(/<path d="M\S+ (\S+)L\S+ \S+L\S+ (\S+)L/g),
  ].map(([, top, low]) => Number(low) - Number(top))
  expect(heights).toHaveLength(2)
  expect(heights[0]).toBeCloseTo(heights[1]!, 1)
})
