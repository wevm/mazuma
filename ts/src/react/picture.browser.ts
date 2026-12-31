/** @module Takes the place of `picture.ts` in a browser. */
import type { Chart } from '../chart.js'

/** Returns no text. The component takes over the picture of a server, or draws elements. */
export function picture(_: Chart): string {
  return ''
}
