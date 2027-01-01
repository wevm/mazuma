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
  }),
  modules: [
    'internal/ends',
    'internal/places',
    'Keys',
    'Scale',
    'Tooltip',
    ...more,
  ],
  name: `an axis with the scale ${scale}`,
})

export const cases: readonly Case[] = [
  toCase('Scale.linear', [], 5_890),
  toCase('Scale.log', ['internal/bent', 'Scale'], 6_470),
  toCase('Scale.power()', ['internal/bent', 'Scale'], 6_190),
]
