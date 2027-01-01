import { bundleOf, type Case } from '../sizes.js'

const items = ['internal/ends', 'internal/items', 'internal/spots', 'Dot']
const reader = ['Keys', 'Tooltip']
const frame = ['Axes', 'internal/frame', 'internal/paint']
const bar = "Bar.create({ x: 'month', y: 'revenue' })"

export const cases: readonly Case[] = [
  {
    budget: 7_250,
    code: bundleOf({
      marks: [bar, "Dot.create({ x: 'month', y: 'revenue' })"],
    }),
    modules: [...items, 'Marker', ...reader],
    name: 'bars with dots, a tooltip, and keys',
  },
  {
    budget: 9_280,
    code: bundleOf({
      chart: 'axes: Axes.create({ x: { scale: Scale.linear } }),',
      marks: ["Dot.create({ x: 'orders', y: 'revenue' })"],
    }),
    modules: [
      '-Bar',
      ...frame,
      ...items,
      'internal/places',
      'Marker',
      ...reader,
      'Scale',
    ],
    name: 'a scatter chart with a tooltip and with keys',
  },
]
