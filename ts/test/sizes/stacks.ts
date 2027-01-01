import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 6_500,
    code: bundleOf({
      marks: [
        "Marks.bar({ stack: Stack.create({ offset: Offset.percent }), x: 'month', y: 'revenue' })",
      ],
    }),
    modules: ['internal/ends', 'Keys', 'Offset', 'Stack', 'Tooltip'],
    name: 'a stack in percent with a tooltip and with keys',
  },
]
