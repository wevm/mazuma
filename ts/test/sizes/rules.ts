import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 7_490,
    code: bundleOf({
      imports: ['note', 'rule'],
      marks: [
        "bar({ x: 'month', y: 'revenue' })",
        "rule({ label: note('Goal'), y: 40000 })",
      ],
    }),
    modules: [
      'internal/beside',
      'internal/ends',
      'internal/extent',
      'internal/spots',
      'keys',
      'marks/rule',
      'note',
      'tooltip',
    ],
    name: 'bars with a goal, a tooltip, and keys',
  },
]
