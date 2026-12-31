import { bundleOf, type Case } from '../sizes.js'

const chart = 'axes: { x: { scale: time } },'
const imports = ['time']
const parts = ['tooltip', 'ruleCursor', 'keys']
const line = "line({ x: 'month', y: 'revenue' })"

const lines = [
  'cursor',
  'curve',
  'internal/ends',
  'internal/lines',
  'internal/symbol',
  'keys',
  'marks/line',
  'tooltip',
]
const dates = ['internal/dates', 'scales/time']

export const cases: readonly Case[] = [
  {
    budget: 7_950,
    code: bundleOf({ chart, imports, marks: [line], parts }),
    modules: ['-marks/bar', ...dates, ...lines],
    name: 'a line over time with a tooltip and with keys',
  },
  {
    budget: 8_420,
    code: bundleOf({
      chart,
      imports,
      marks: ["bar({ x: 'month', y: 'revenue' })", line],
      parts,
    }),
    modules: [...dates, ...lines],
    name: 'bars and a line over time with a tooltip and with keys',
  },
]
