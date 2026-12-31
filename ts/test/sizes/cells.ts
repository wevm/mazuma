import { bundleOf, type Case } from '../sizes.js'

export const cases: readonly Case[] = [
  {
    budget: 10_880,
    code: bundleOf({
      chart: 'axes: axes(), legend: ramp(),',
      imports: ['axes', 'colorScale', 'ramp'],
      marks: ["cell({ fill: colorScale('revenue'), x: 'month', y: 'day' })"],
    }),
    modules: [
      '-marks/bar',
      'axes',
      'color_scale',
      'internal/ends',
      'internal/frame',
      'internal/ink',
      'internal/items',
      'internal/paint',
      'internal/spots',
      'keys',
      'legend',
      'marks/cell',
      'ramp',
      'tint',
      'tooltip',
    ],
    name: 'a heatmap with its colors in the legend, a tooltip, and keys',
  },
]
