import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 10_890,
    code: bundleOf({
      chart: 'axes: Axes.create(), legend: Legend.ramp(),',
      marks: [
        "Marks.cell({ fill: Fill.scale('revenue'), x: 'month', y: 'day' })",
      ],
    }),
    modules: [
      '-Bar',
      'Axes',
      'Fill',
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
