import { bundleOf, type Case } from '../sizes.js'

const parts = [
  'internal/beside',
  'internal/ends',
  'internal/extent',
  'internal/ink',
  'internal/paint',
  'internal/places',
  'internal/spots',
  'Keys',
  'internal/label',
  'Words',
  'Label',
  'Tooltip',
]

export const cases: readonly Case[] = [
  {
    budget: 9_330,
    code: bundleOf({
      marks: [
        "Marks.bar({ x: 'month', y: 'revenue' })",
        "Marks.words({ position: 'top', x: 'month', y: 'revenue' })",
      ],
    }),
    modules: parts,
    name: 'bars with words above them, a tooltip, and keys',
  },
]
