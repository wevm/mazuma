import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 10_790,
    code: bundleOf({
      chart: 'axes: Axes.create(), legend: Legend.ramp(),',
      marks: [
        "Cell.create({ fill: Scale.color('revenue'), x: 'month', y: 'day' })",
      ],
    }),
    modules: [
      '-Bar',
      'Axes',
      'Scale',
      'internal/ends',
      'internal/frame',
      'internal/ink',
      'internal/items',
      'internal/paint',
      'internal/spots',
      'Keys',
      'Legend',
      'Cell',
      'Legend',
      'Legend',
      'internal/tint',
      'Tooltip',
    ],
    name: 'a heatmap with its colors in the legend, a tooltip, and keys',
  },
]
