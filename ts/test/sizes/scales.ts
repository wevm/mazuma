import { bundleOf, type Case } from '../sizes.js'

/** Bars on an axis with a scale. The modules are the same for a line. */
const toCase = (
  scale: string,
  more: readonly string[],
  budget: number,
): Case => ({
  budget,
  code: bundleOf({
    chart: `axes: { y: { scale: ${scale} } },`,
    imports: [scale.replace('()', '')],
  }),
  modules: [
    'internal/ends',
    'internal/places',
    'keys',
    'scales/linear',
    'tooltip',
    ...more,
  ],
  name: `an axis with the scale ${scale}`,
})

export const cases: readonly Case[] = [
  toCase('linear', [], 5_880),
  toCase('log', ['internal/bent', 'scales/log'], 6_350),
  toCase('power()', ['internal/bent', 'scales/power'], 6_170),
]
