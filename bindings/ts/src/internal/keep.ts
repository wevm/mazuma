/** @module Keeps the color of each name while a chart is on the page. */
import type { Chart, Row } from '../chart.js'
import type { Motion } from '../motion.js'
import type { Data } from './data.js'
import type * as Page from './page.js'

/** Adds to the JSON of a chart what a page knows about it. */
export function extend(page: Page.Page, json: string): string {
  const { names, options } = page
  const own = {
    // A chart that sets its colors by name keeps them.
    ...(names?.[0] !== undefined && !json.includes('"color_order":') && { color_order: names }),
    ...((options.on || options.onLegend) && !json.includes('"events":') && { events: true }),
  }
  const text = JSON.stringify(own)
  return text === '{}' ? json : `${json.slice(0, -1)},${text.slice(1)}`
}

/** Remembers the name at each place of the palette. A name that left keeps a free place. */
export function remember(page: Page.Page, { hues, series = [] }: Partial<Data>): void {
  const names = [...(page.names ?? [])]
  series.forEach(([name], i) => {
    names[hues?.[i] ?? i] = name
  })
  page.names = names
}

/** Returns the name of each key in a chart with one pie. The rows of other charts share names. */
function listKeys(page: Page.Page, chart: Page.Page['chart'], data: Partial<Data>) {
  const names = new Map<string, string>()
  const { motion } = page.options
  const { key }: Motion = Object(typeof motion === 'function' ? motion() : motion)
  // Most charts have no pie, and their data can be long.
  if (!key || !chart || (typeof chart === 'string' && !chart.includes('"arc"'))) return names
  const { data: shared, marks } = (typeof chart === 'string' ? JSON.parse(chart) : chart) as Chart
  const pies = marks.filter(({ type }) => type === 'arc')
  const rows = ((pies[0] as { data?: readonly Row[] })?.data ?? shared) as readonly Row[]
  if (pies.length !== 1 || !Array.isArray(rows)) return names
  for (const [, , title, , [reading]] of data.stops ?? []) {
    const at = reading![3]
    const row = rows[at]
    if (row) names.set(String(typeof key === 'function' ? key(row, at) : row[key]), title)
  }
  return names
}

/**
 * Gives the place of an old name to the new name with the same key. It returns whether a name
 * changed, because the picture then has the wrong colors. `read` returns the data of the picture.
 */
export function rename(page: Page.Page, read: () => Partial<Data>): boolean {
  const { client, drawn, names } = page
  if (!client || !names) return false
  const olds = listKeys(page, drawn, client.data())
  const news = olds.size ? listKeys(page, page.chart, read()) : olds
  const all = [...names]
  for (const [key, name] of news) {
    const at = all.indexOf(olds.get(key) ?? name)
    // A name that is new for its key takes the place, and an equal name elsewhere loses its own.
    if (all[at] === name || at < 0) continue
    const other = all.indexOf(name)
    if (other >= 0) all[other] = all[at]!
    all[at] = name
  }
  page.names = all
  return all.join('\n') !== names.join('\n')
}
