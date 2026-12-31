import {
  bar,
  cell,
  colorScale,
  dot,
  dots,
  type Drawn,
  line,
  look,
  type Mark,
  pattern,
  render,
  rule,
  shaped,
  styled,
} from '@wevm/sanguine'
import { fromJson } from '@wevm/sanguine/json'
import { expect, test } from 'vite-plus/test'
import * as Charts from '../test/charts.js'

const data = [
  { month: 'Jan', profit: 12 },
  { month: 'Feb', profit: -5 },
  { month: 'Mar', profit: 9 },
]
const fields = { x: 'month', y: 'profit' }

test('a function paints single bars for light and for dark pages', () => {
  const marks = [
    styled(bar(fields), ({ value }) => {
      if (value! < 0) return { fill: ['#e5484d', '#ff9592'], opacity: 0.5 }
      return value === 9
        ? { dash: [4, 3], stroke: 'black', strokeWidth: 2 }
        : undefined
    }),
  ]
  const own = render({ data, marks })
  const plain = render({ data, marks: [bar(fields)] })
  const bars = (svg: string) =>
    svg.split('\n').filter((row) => row.startsWith('<path'))
  expect(bars(own)[0]).toBe(bars(plain)[0])
  expect(bars(own)[1]).toContain(
    'fill="#E5484D" fill-opacity="0.5" class="sg-fill-FF9592-500"',
  )
  expect(bars(own)[2]).toContain(
    'stroke="black" stroke-dasharray="4 3" stroke-width="2"',
  )
  expect(own).toContain(
    '.sg-fill-FF9592-500 { fill: #FF9592; fill-opacity: 0.5 }',
  )
})

test('a function draws own shapes, and the library escapes their texts', () => {
  const marks = [
    shaped(bar(fields), ({ datum, x, y }) =>
      datum!['month'] === 'Mar'
        ? [
            ['circle', { cx: x, cy: y, r: 4 }],
            ['text', { x, y }, 'a < b'],
          ]
        : undefined,
    ),
  ]
  const svg = render({ data, marks })
  expect(svg).toMatch(/<g><circle cx="[\d.]+" cy="[\d.]+" r="4"\/>/)
  expect(svg).toContain('>a &lt; b</text></g>\n')
  expect(svg.match(/<path/g)).toHaveLength(2)
})

test('a function receives the value, the geometry, and the name of each shape', () => {
  const found: Drawn[] = []
  const keep = (drawn: Drawn) => {
    found.push(drawn)
    return undefined
  }
  const texture = look({ background: true, texture: pattern(dots) })
  render({
    axes: { y: { domain: [0, 10] } },
    data,
    marks: [
      styled(bar({ ...fields, look: texture }), keep),
      // The second series has another symbol than a circle.
      styled(line({ ...fields, name: 'Trend', points: true }), keep),
      styled(rule({ y: 10 }), keep),
    ],
  })
  // The bar below zero lies outside the axis, and so does one point of the line.
  expect(found.map(({ name, type, value }) => [type, name, value])).toEqual([
    ['path', 'profit', 12],
    ['path', 'profit', 9],
    ['path', 'Trend', undefined],
    ['path', 'Trend', 9],
    ['line', undefined, undefined],
  ])
  const [first, , path, , goal] = found
  expect(first!.datum).toBe(data[0])
  expect(first!.width).toBeGreaterThan(20)
  expect(path!.d).toMatch(/^M[\d.]/)
  expect([goal!.height, goal!.colors]).toEqual([0, ['#000000', '#ffffff']])
})

test('a function receives the row of each dot and of each cell', () => {
  const rows = [...data, { month: 'Apr', profit: null }]
  const read = (mark: Mark) => {
    const found: Drawn[] = []
    render({
      data: rows,
      marks: [styled(mark, (drawn) => void found.push(drawn))],
    })
    return found.map(({ datum, name, type, value }) => [
      type,
      name,
      value,
      datum!['month'],
    ])
  }
  expect(read(dot(fields))).toEqual([
    ['circle', 'profit', 12, 'Jan'],
    ['circle', 'profit', -5, 'Feb'],
    ['circle', 'profit', 9, 'Mar'],
  ])
  // A cell without a number has a place, and it belongs to no series.
  const shades = read(cell({ fill: colorScale('profit'), x: 'month' }))
  expect(shades.map(([type, name, , month]) => [type, name, month])).toEqual([
    ['rect', 'profit', 'Jan'],
    ['rect', 'profit', 'Feb'],
    ['rect', 'profit', 'Mar'],
    ['rect', undefined, 'Apr'],
  ])
})

test.for(Charts.cases)(
  'functions without a result change nothing in $name',
  (item) => {
    const chart = fromJson(Charts.read(item))
    const marks = chart.marks.map((mark) =>
      styled(
        shaped(mark, () => undefined),
        () => undefined,
      ),
    )
    expect(render({ ...chart, marks })).toBe(render(chart))
  },
)
