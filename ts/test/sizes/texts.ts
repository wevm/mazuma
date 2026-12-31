import { bundleOf, type Case } from '../sizes.js'

const parts = [
  'internal/beside',
  'internal/ends',
  'internal/extent',
  'internal/ink',
  'internal/paint',
  'internal/places',
  'internal/spots',
  'keys',
  'label',
  'marks/text',
  'place',
  'tooltip',
]

export const cases: readonly Case[] = [
  {
    budget: 9_290,
    code: bundleOf({
      marks: [
        "bar({ x: 'month', y: 'revenue' })",
        "text({ position: 'top', x: 'month', y: 'revenue' })",
      ],
    }),
    modules: parts,
    name: 'bars with words above them, a tooltip, and keys',
  },
]
