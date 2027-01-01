import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 7_540,
    code: bundleOf({
      marks: [
        "Bar.create({ look: Look.create({ radius: 4 }), x: 'month', y: 'revenue' })",
      ],
    }),
    modules: ['internal/defs', 'internal/paint', 'Keys', 'Look', 'Tooltip'],
    name: 'bars with own corners, a tooltip, and keys',
  },
]
