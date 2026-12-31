import { bundleOf, type Case } from '../sizes.js'

const fill =
  'look: look({ texture: gradient({ stops: [[0], [1, null, 0.35]] }) })'

export const cases: readonly Case[] = [
  {
    budget: 8_040,
    code: bundleOf({
      imports: ['gradient', 'look'],
      marks: [`bar({ ${fill}, x: 'month', y: 'revenue' })`],
    }),
    modules: [
      'gradient',
      'internal/defs',
      'internal/ends',
      'internal/paint',
      'keys',
      'look',
      'tooltip',
    ],
    name: 'bars with a gradient, a tooltip, and keys',
  },
]
