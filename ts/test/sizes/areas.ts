import { bundleOf, type Case } from '../sizes.js'

const modules = [
  '-marks/bar',
  'curve',
  'internal/ends',
  'internal/lines',
  'internal/paint',
  'internal/symbol',
  'marks/area',
  'stack',
]

export const cases: readonly Case[] = [
  {
    budget: 7_260,
    code: bundleOf({
      marks: ["area({ x: 'month', y: 'revenue' })"],
      parts: [],
    }),
    modules,
    name: 'an area',
  },
]
