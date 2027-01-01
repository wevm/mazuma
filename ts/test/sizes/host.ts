import { bundleOf, type Case } from '../sizes.js'

const bars = "Marks.bar({ x: 'month', y: 'revenue' })"
const parts = ['Keys', 'Tooltip']

export const cases: readonly Case[] = [
  {
    budget: 5_370,
    code: bundleOf({ start: 'hydrate' }),
    modules: parts,
    name: 'a bar chart that takes over the picture of a server',
  },
  {
    budget: 5_970,
    code: bundleOf({
      marks: [`Marks.styled(${bars}, () => ({ opacity: 0.5 }))`],
    }),
    modules: ['internal/drawn', 'internal/paint', 'Mark', ...parts],
    name: 'bars with a paint from a function',
  },
  {
    budget: 5_760,
    code: bundleOf({
      marks: [`Marks.shaped(${bars}, () => ['circle', { r: 4 }])`],
    }),
    modules: ['internal/drawn', 'Mark', ...parts],
    name: 'bars with own shapes',
  },
  {
    budget: 5_490,
    code: bundleOf({ more: 'globalThis.scaleOf = Scene.scaleOf' }),
    modules: ['Scene', ...parts],
    name: 'the scales of a drawn chart',
  },
]
