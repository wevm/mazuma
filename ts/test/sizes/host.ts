import { bundleOf, type Case } from '../sizes.js'

const bars = "bar({ x: 'month', y: 'revenue' })"
const parts = ['keys', 'tooltip']

export const cases: readonly Case[] = [
  {
    budget: 5_320,
    code: bundleOf().replaceAll('mount', 'hydrate'),
    modules: ['-mount', 'hydrate', ...parts],
    name: 'a bar chart that takes over the picture of a server',
  },
  {
    budget: 5_950,
    code: bundleOf({
      imports: ['bar', 'styled'],
      marks: [`styled(${bars}, () => ({ opacity: 0.5 }))`],
    }),
    modules: ['internal/drawn', 'internal/paint', 'styled', ...parts],
    name: 'bars with a paint from a function',
  },
  {
    budget: 5_730,
    code: bundleOf({
      imports: ['bar', 'shaped'],
      marks: [`shaped(${bars}, () => ['circle', { r: 4 }])`],
    }),
    modules: ['internal/drawn', 'shaped', ...parts],
    name: 'bars with own shapes',
  },
  {
    budget: 5_480,
    code: `${bundleOf({ imports: ['scaleOf'] })}\nglobalThis.scaleOf = scaleOf`,
    modules: ['scale_of', ...parts],
    name: 'the scales of a drawn chart',
  },
]
