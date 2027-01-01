import { bundleOf, type Case } from '../sizes.js'

const items = ['internal/ends', 'internal/items', 'internal/spots', 'Dot']
const reader = ['Keys', 'Tooltip']
const frame = ['Axes', 'internal/frame', 'internal/paint']
const bar = "Marks.bar({ x: 'month', y: 'revenue' })"

export const cases: readonly Case[] = [
  {
    budget: 7_280,
    code: bundleOf({
      marks: [bar, "Marks.dot({ x: 'month', y: 'revenue' })"],
    }),
    modules: [...items, 'Marker', ...reader],
    name: 'bars with dots, a tooltip, and keys',
  },
  {
    budget: 9_380,
    code: bundleOf({
      chart: 'axes: Axes.create({ x: { scale: Scale.linear } }),',
      marks: ["Marks.dot({ x: 'orders', y: 'revenue' })"],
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
