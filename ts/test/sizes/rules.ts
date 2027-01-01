import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 7_530,
    code: bundleOf({
      marks: [
        "Bar.create({ x: 'month', y: 'revenue' })",
        "Rule.create({ label: Label.note('Goal'), y: 40000 })",
      ],
    }),
    modules: [
      'internal/beside',
      'internal/ends',
      'internal/extent',
      'internal/spots',
      'Keys',
      'Rule',
      'Label',
      'Tooltip',
    ],
    name: 'bars with a goal, a tooltip, and keys',
  },
]
