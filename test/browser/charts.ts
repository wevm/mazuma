/// <reference types="vite/client" />
// Reads some of the shared charts inside a page.

import type { Chart } from '@wevm/sanguine'

const files = import.meta.glob<Chart>(
  '../charts/{donut,flow,funnel,heatmap,pie,radar,rings,rose,scatter,sunburst,treemap}.json',
  { eager: true, import: 'default' },
)

/** The shared charts that answer with one mark at a time. */
export const spots = ['heatmap', 'scatter']

/** The names of the shared charts without straight axes. */
export const names = Object.keys(files)
  .map((file) => file.replace(/^.*\/|\.json$/g, ''))
  .filter((name) => !spots.includes(name))

export function read(name: string): Chart {
  const chart = files[`../charts/${name}.json`]
  if (!chart) throw new Error(`No shared chart has the name ${name}.`)
  return chart
}
