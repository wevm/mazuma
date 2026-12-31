/** @module Keeps the color of each name while a chart is on the page. */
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
