import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 7_780,
    code: bundleOf({
      chart: 'axes: Axes.level(),',
      marks: ["Bar.create({ x: 'revenue', y: 'month' })"],
    }),
    modules: [
      'Axes',
      'internal/frame',
      'internal/paint',
      'Keys',
      'Axes',
      'Tooltip',
    ],
    name: 'level bars with a tooltip and with keys',
  },
]
