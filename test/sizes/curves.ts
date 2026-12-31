import { bundleOf, type Case } from '../sizes.js'

const lines = ['curve', 'internal/ends', 'internal/lines', 'internal/symbol', 'marks/line']

const bar = "bar({ x: 'month', y: 'revenue' })"

/** Bars and a line with one curve. The usual chart with a line has the curve `monotone` too. */
const toCase = (curve: string, module: string, budget: number): Case => ({
  budget,
  code: bundleOf({
    imports: [curve.replace('()', '')],
    marks: [bar, `line({ curve: ${curve}, x: 'month', y: 'revenue' })`],
  }),
  modules: ['keys', 'tooltip', ...lines, `curves/${module}`],
  name: `bars and a line with the curve ${curve}`,
})

export const cases: readonly Case[] = [
  toCase('basis', 'basis', 7_260),
  toCase('basisClosed', 'basis', 7_250),
  toCase('basisOpen', 'basis', 7_210),
  toCase('bumpX', 'bump', 7_140),
  toCase('cardinal()', 'cardinal', 7_150),
  toCase('natural', 'natural', 7_290),
  toCase('straightClosed', 'closed', 7_080),
]
