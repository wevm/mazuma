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
  'Stack',
]

export const cases: readonly Case[] = [
  {
    budget: 7_300,
    code: bundleOf({
      marks: ["Area.create({ x: 'month', y: 'revenue' })"],
      parts: [],
    }),
    modules,
    name: 'an area',
  },
]
