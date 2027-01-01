import { bundleOf, type Case } from '../sizes.js'

const chart = 'axes: { x: { scale: Scale.time } },'
const parts = ['Parts.tooltip()', 'Parts.ruleCursor()', 'Parts.keys()']
const line = "Marks.line({ x: 'month', y: 'revenue' })"

const lines = [
  'RuleCursor',
  'Curve',
  'internal/path',
  'internal/ends',
  'internal/lines',
  'Marker',
  'internal/outline',
  'internal/marker',
  'Keys',
  'Line',
  'Tooltip',
]
const dates = ['internal/dates', 'Scale']

export const cases: readonly Case[] = [
  {
    budget: 8_040,
    code: bundleOf({ chart, marks: [line], parts }),
    modules: ['-Bar', ...dates, ...lines],
    name: 'a line over time with a tooltip and with keys',
  },
  {
    budget: 8_520,
    code: bundleOf({
      chart,
      marks: ["Marks.bar({ x: 'month', y: 'revenue' })", line],
      parts,
    }),
    modules: [...dates, ...lines],
    name: 'bars and a line over time with a tooltip and with keys',
  },
]
