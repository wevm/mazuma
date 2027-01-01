/// <reference types="vite/client" />
// Reads the recorded round charts of Recharts inside a page.

import type { Chart } from '../file.js'
import * as Charts from '../recharts/round_charts.js'

type Recording = {
  readonly charts: readonly Charts.Recorded[]
  readonly name: string
}

const files = import.meta.glob<Recording>('../recharts/round/*.json', {
  eager: true,
  import: 'default',
})
const recordings = Object.values(files)

const hasTooltip = ({ charts }: Recording) =>
  charts[0]!.hovers.some((hover) => parse(hover.tooltip))

/** The examples whose tooltip shows a number. */
export const pointed = recordings.filter(hasTooltip).map(({ name }) => name)

/** The examples whose tooltip opens with the focus. */
export const pressed = [
  'FunnelChart__FunnelChartExample',
  'PieChart__NightingaleChart',
  'PieChart__PieWithGradient',
  'PieChart__TwoLevelPieChart',
  'RadialBarChart__SimpleRadialBarChart',
  'RadialBarChart__WindRoseChart',
]

/**
 * Returns the first chart of an example with a tooltip, beside its recording.
 */
export function read(name: string) {
  const recorded = recordings.find((recording) => recording.name === name)
    ?.charts[0]
  if (!recorded) throw new Error(`No recording has the name ${name}.`)
  // The funnel of Recharts stays at its first stage, and the arrow keys do
  // nothing.
  const tooltip =
    name === 'FunnelChart__FunnelChartExample' ? { keys: false } : true
  const chart = {
    ...Charts.convert(name, recorded)[0],
    tooltip,
  } as unknown as Chart
  return { chart, recorded }
}

/**
 * Reads the title and the numbers of a tooltip, or `undefined` for a text
 * without a number.
 */
export function parse(tooltip: string) {
  const [head = '', ...lines] = tooltip.split(/\n+/)
  const parts = [...(lines.length > 0 ? lines : [head])].map((line) =>
    line.split(/ ?: /),
  )
  const values = parts.map((part) => Number(part.at(-1)))
  if (tooltip === '' || values.some(Number.isNaN)) return undefined
  return { title: lines.length > 0 ? head : parts[0]![0]!, values }
}
