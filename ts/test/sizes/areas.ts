import { bundleOf, type Case } from '../sizes.js'

const modules = [
  '-Bar',
  'Curve',
  'internal/path',
  'internal/ends',
  'internal/lines',
  'internal/paint',
  'Marker',
  'internal/outline',
  'internal/marker',
  'Area',
  'Offset',
  'Stack',
]

export const cases: readonly Case[] = [
  {
    budget: 7_350,
    code: bundleOf({
      marks: ["Marks.area({ x: 'month', y: 'revenue' })"],
      parts: [],
    }),
    modules,
    name: 'an area',
  },
]
