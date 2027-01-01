import { bundleOf, type Case } from '../sizes.js'

const lines = [
  'Curve',
  'internal/path',
  'internal/ends',
  'internal/lines',
  'Marker',
  'internal/outline',
  'internal/marker',
  'Line',
]

const bar = "Bar.create({ x: 'month', y: 'revenue' })"

/**
 * Bars and a line with one curve. The usual chart with a line has the curve
 * `Curve.monotone` too.
 */
const toCase = (curve: string, budget: number): Case => ({
  budget,
  code: bundleOf({
    marks: [bar, `Line.create({ curve: ${curve}, x: 'month', y: 'revenue' })`],
  }),
  modules: ['Keys', 'Tooltip', ...lines],
  name: `bars and a line with the curve ${curve}`,
})

export const cases: readonly Case[] = [
  toCase('Curve.basis', 7_370),
  toCase('Curve.basisClosed', 7_360),
  toCase('Curve.basisOpen', 7_330),
  toCase('Curve.bumpX', 7_260),
  toCase('Curve.cardinal()', 7_250),
  toCase('Curve.natural', 7_430),
  toCase('Curve.straightClosed', 7_170),
]
