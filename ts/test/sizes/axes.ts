import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 7_750,
    code: bundleOf({
      chart: 'axes: level(),',
      imports: ['level'],
      marks: ["bar({ x: 'revenue', y: 'month' })"],
    }),
    modules: [
      'axes',
      'internal/frame',
      'internal/paint',
      'keys',
      'level',
      'tooltip',
    ],
    name: 'level bars with a tooltip and with keys',
  },
]
