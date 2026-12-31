import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 6_460,
    code: bundleOf({
      imports: ['percent', 'stack'],
      marks: [
        "bar({ stack: stack({ offset: percent }), x: 'month', y: 'revenue' })",
      ],
    }),
    modules: ['internal/ends', 'keys', 'stack', 'tooltip'],
    name: 'a stack in percent with a tooltip and with keys',
  },
]
