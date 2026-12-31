import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 10_690,
    code: bundleOf({
      chart: 'theme: theme({ bar: { radius: 4 } }),',
      imports: ['theme'],
    }),
    modules: [
      'internal/defs',
      'internal/frame',
      'internal/paint',
      'keys',
      'look',
      'own_theme',
      'tooltip',
    ],
    name: 'bars in an own theme with a tooltip and with keys',
  },
]
