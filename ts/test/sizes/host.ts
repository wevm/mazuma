import { bundleOf, type Case } from '../sizes.js'

const bars = "Bar.create({ x: 'month', y: 'revenue' })"
const parts = ['Keys', 'Tooltip']

export const cases: readonly Case[] = [
  {
    budget: 5_300,
    code: bundleOf({ start: 'hydrate' }),
    modules: parts,
    name: 'a bar chart that takes over the picture of a server',
  },
  {
    budget: 5_950,
    code: bundleOf({
      marks: [`Mark.styled(${bars}, () => ({ opacity: 0.5 }))`],
    }),
    modules: ['internal/drawn', 'internal/paint', 'Mark', ...parts],
    name: 'bars with a paint from a function',
  },
  {
    budget: 5_730,
    code: bundleOf({
      marks: [`Mark.shaped(${bars}, () => ['circle', { r: 4 }])`],
    }),
    modules: ['internal/drawn', 'Mark', ...parts],
    name: 'bars with own shapes',
  },
  {
    budget: 5_460,
    code: bundleOf({ more: 'globalThis.scaleOf = Scene.scaleOf' }),
    modules: ['Scene', ...parts],
    name: 'the scales of a drawn chart',
  },
]
