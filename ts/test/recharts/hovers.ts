/// <reference types="vite/client" />
// Points at the examples of Recharts, and compares the values with the recorded
// tooltips.

import type { Chart } from '../file.js'
import * as Convert from './convert.js'
import recorded from './hovers.json' with { type: 'json' }
import * as Moves from './moves.js'

/**
 * What the tooltip of Recharts said at a place. An example with its own tooltip
 * has a text.
 */
export type Hover = {
  readonly text?: string | undefined
  readonly title?: string | undefined
  readonly values?: readonly string[] | undefined
  readonly x: number
  readonly y: number
}

const files = import.meta.glob<{ readonly charts: readonly Convert.Chart[] }>(
  './golden/*.json',
  {
    eager: true,
    import: 'default',
  },
)

const hovers: Readonly<Record<string, readonly (readonly Hover[])[]>> = recorded

/** The active position, with the text and the value of each item. */
type Active = {
  readonly items: readonly { readonly text: string; readonly value: number }[]
  readonly title: string
}

/** The examples whose tooltip showed something. */
export const names = Object.keys(hovers)

/**
 * Returns the charts of an example with a tooltip, beside the recorded places.
 */
export function read(name: string) {
  const radar = Moves.recordings.find((own) => own.name === name)
  const isRadar = name.startsWith('Radar')
  const charts = isRadar
    ? radar!.charts.slice(0, 1)
    : files[`./golden/${name}.json`]!.charts
  return charts.flatMap((chart, i) => {
    const own = isRadar
      ? Moves.toCharts(radar!)[0]!
      : (Convert.convert(chart) as unknown as Chart)
    const places = hovers[name]![i] ?? []
    if (!places[0]) return []
    // Each line of one example has an x axis of its own, and the tooltip
    // follows the first one.
    const tooltip = name === 'XAxis__MultiXAxisExample' ? { axis: 'x' } : true
    return [
      {
        chart: { ...own, tooltip } as Chart,
        hovers: places,
        width: chart.width,
      },
    ]
  })
}

const numbers = (text: string) =>
  (text.replaceAll(',', '').match(/\d+(\.\d+)?/g) ?? []).map(Number)

/**
 * Returns the words of Recharts that the active position lacks. A tooltip of
 * Recharts can round its values.
 */
export function compare(
  hover: Hover,
  active: Active | null,
): readonly string[] {
  if (!active) return ['a position']
  const own = active.items.flatMap(({ text, value }) => [
    Math.abs(value),
    ...numbers(text),
  ])
  const isIn = (number: number, all: readonly number[]) =>
    all.some((other) => Math.abs(other - number) < 0.06)
  const { text, values = [] } = hover
  if (text) {
    const [first = ''] = active.title.split(' #')
    const isRow = first !== '' && text.includes(first)
    return isRow || own.every((number) => isIn(number, numbers(text)))
      ? []
      : [text]
  }
  const known = [...own, ...numbers(active.title)]
  return values.filter(
    (value) => !numbers(value).every((number) => isIn(number, known)),
  )
}
