import { bundleOf, type Case } from '../sizes.js'

const fill =
  'look: Look.create({ texture: Texture.gradient({ stops: [[0], [1, null, 0.35]] }) })'

export const cases: readonly Case[] = [
  {
    budget: 8_030,
    code: bundleOf({
      marks: [`Bar.create({ ${fill}, x: 'month', y: 'revenue' })`],
    }),
    modules: [
      'Texture',
      'internal/defs',
      'internal/ends',
      'internal/paint',
      'Keys',
      'Look',
      'Tooltip',
    ],
    name: 'bars with a gradient, a tooltip, and keys',
  },
]
