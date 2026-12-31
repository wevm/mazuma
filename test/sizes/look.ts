import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 7_500,
    code: bundleOf({
      imports: ['look'],
      marks: ["bar({ look: look({ radius: 4 }), x: 'month', y: 'revenue' })"],
    }),
    modules: ['internal/defs', 'internal/paint', 'keys', 'look', 'tooltip'],
    name: 'bars with own corners, a tooltip, and keys',
  },
]
