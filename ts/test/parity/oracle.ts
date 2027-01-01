// Draws a chart with both implementations, and compares the two texts. This
// file runs in Node and in a page.
import { Chart, ChartFile } from '@wevm/sanguine'
import { CoreError, render as draw } from '../oracle.js'
import type { Json } from './values.js'

export type Difference = {
  readonly blood: string
  /** The number of the first line that differs, from 0. */
  readonly line: number
  readonly typescript: string
}

const appearances = ['auto', 'light', 'dark'] as const

// The core refuses a chart that is too small for its labels, a domain without a
// value of the data, and a step with too many labels. The implementation in
// TypeScript draws them, so there is nothing to compare.
export const refused =
  /is too (narrow|low) for|lies outside the domain|more than 1000 ticks/

/**
 * Returns the first line that differs, or `null`. `turn` picks one of the three
 * appearances. The result is `undefined` when the core refuses the chart.
 */
export function compare(
  chart: Json,
  turn = JSON.stringify(chart).length,
): Difference | null | undefined {
  const appearance = appearances[turn % appearances.length]!
  let blood: string
  try {
    blood = draw(chart as never, { appearance })
  } catch (error) {
    if (error instanceof CoreError && refused.test(error.message))
      return undefined
    throw error
  }
  let typescript: string
  try {
    typescript = Chart.toSvg(ChartFile.parse(chart), { appearance })
  } catch (error) {
    // Another error is a fault of the package, and its stack tells the place.
    typescript =
      error instanceof ChartFile.FileError
        ? `refused: ${error.message}`
        : String((error as Error).stack)
  }
  if (blood === typescript) return null
  const [a, b] = [blood.split('\n'), typescript.split('\n')]
  const line = a.findIndex((text, i) => text !== b[i])
  return { blood: a[line] ?? '', line, typescript: b[line] ?? '' }
}

/**
 * Returns a test for charts that fail as this one does. A smaller chart can
 * have a mistake of its own, and the search must not follow it.
 */
export function toTest(chart: Json): (own: Json) => boolean {
  const isRefused = (own: Json) =>
    compare(own)?.typescript.startsWith('refused')
  const wanted = isRefused(chart)
  return (own) => !!compare(own) && isRefused(own) === wanted
}
