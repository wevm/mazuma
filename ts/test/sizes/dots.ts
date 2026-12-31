import { bundleOf, type Case } from '../sizes.js'

const items = ['internal/ends', 'internal/items', 'internal/spots', 'marks/dot']
const reader = ['keys', 'tooltip']
const frame = ['axes', 'internal/frame', 'internal/paint']
const bar = "bar({ x: 'month', y: 'revenue' })"

export const cases: readonly Case[] = [
  {
    budget: 7_300,
    code: bundleOf({ marks: [bar, "dot({ x: 'month', y: 'revenue' })"] }),
    modules: [...items, 'internal/symbol', ...reader],
    name: 'bars with dots, a tooltip, and keys',
  },
  {
    budget: 9_410,
    code: bundleOf({
      chart: 'axes: axes({ x: { scale: linear } }),',
      imports: ['axes', 'linear'],
      marks: ["dot({ x: 'orders', y: 'revenue' })"],
    }),
    modules: [
      '-marks/bar',
      ...frame,
      ...items,
      'internal/places',
      'internal/symbol',
      ...reader,
      'scales/linear',
    ],
    name: 'a scatter chart with a tooltip and with keys',
  },
]
