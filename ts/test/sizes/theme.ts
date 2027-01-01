import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 10_680,
    code: bundleOf({
      chart: 'theme: Theme.create({ bar: { radius: 4 } }),',
    }),
    modules: [
      'internal/defs',
      'internal/frame',
      'internal/paint',
      'Keys',
      'Look',
      'Theme',
      'Tooltip',
    ],
    name: 'bars in an own theme with a tooltip and with keys',
  },
]
