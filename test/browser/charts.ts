/// <reference types="vite/client" />
// Reads the shared round charts inside a page.

import type { Chart } from '@wevm/sanguine'

const files = import.meta.glob<Chart>(
  '../charts/{donut,flow,funnel,pie,radar,rings,rose,sunburst,treemap}.json',
  { eager: true, import: 'default' },
)

/** The names of the shared charts without straight axes. */
export const names = Object.keys(files).map((file) => file.replace(/^.*\/|\.json$/g, ''))

export function read(name: string): Chart {
  const chart = files[`../charts/${name}.json`]
  if (!chart) throw new Error(`No shared chart has the name ${name}.`)
  return chart
}
