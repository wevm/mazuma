import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 6_480,
    code: bundleOf({
      marks: [
        "Bar.create({ stack: Stack.create({ offset: Stack.percent }), x: 'month', y: 'revenue' })",
      ],
    }),
    modules: ['internal/ends', 'Keys', 'Stack', 'Tooltip'],
    name: 'a stack in percent with a tooltip and with keys',
  },
]
