import { expect, test } from 'vitest'
import * as Charts from '../../test/charts.js'
import type { Json } from '../../test/parity/charts.js'
import * as Oracle from '../../test/parity/oracle.js'
import { fromJson } from '../../test/typescript.js'

/** The shared charts whose parts exist here. A new part moves its charts to this list. */
const covered = [
  'daily', 'gaps-curves', 'grouped', 'level', 'lines', 'monthly', 'narrow', 'stacked', 'time-bars',
  'vertical-line',
]

test.for(covered)('the shared chart $0 has the same bytes as the one of the core', (name) => {
  const [item] = Charts.pick([name])
  const chart = Charts.read(item!) as Json
  for (const turn of [0, 1, 2]) expect(Oracle.compare(chart, turn)).toBeNull()
})

const others = Charts.cases.filter(({ name }) => !covered.includes(name))
test.for(others)('the shared chart $name names the option that is absent', (item) => {
  expect(() => fromJson(Charts.read(item) as Json)).toThrow(/expected|absent/)
})

const data = [{ month: 'Jan', sales: 4 }]
const marks = [{ type: 'bar', x: 'month', y: 'sales' }]
test.for([
  ['marks', { data }, 'expected a list with one mark or more'],
  ['titel', { data, marks, titel: 'Sales' }, 'unknown key'],
  ['title', { data, marks, title: 4 }, 'expected text'],
  ['width', { data, marks, width: 9e9 }, 'expected a number from 40 to 4096'],
  ['data', { data: 4, marks }, 'expected a list of objects'],
  ['axes.y.ticks', { axes: { y: { ticks: 0 } }, data, marks }, 'expected a number from 1 to 100'],
  ['axes.y.format', { axes: { y: { format: 'x' } }, data, marks }, "'x' is no pattern"],
  ['axes.y.type', { axes: { y: { type: 'toString' } }, data, marks }, 'expected one of'],
  ['axes.y.domain', { axes: { y: { domain: [4, 1] } }, data, marks }, 'the first end'],
  ['marks[0].type', { data, marks: [{ type: 'pie' }] }, 'expected one of: bar, line'],
  ['marks[0].x', { data, marks: [{ type: 'bar', y: 'sales' }] }, 'expected the name of a field'],
  [
    'marks[0].fill.color',
    { data, marks: [{ ...marks[0], fill: { color: '"/><script>' } }] },
    'expected a color',
  ],
] as const)('a mistake at %s names its place', ([path, chart, message]) => {
  expect(() => fromJson(chart)).toThrow(
    expect.objectContaining({ message: expect.stringContaining(message), name: 'FileError', path }),
  )
})
