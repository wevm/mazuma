/** @module Takes the place of `picture.ts` in a browser. */
import type * as Chart from '../Chart.js'

/**
 * Returns no text. The component takes over the picture of a server, or draws
 * elements.
 *
 * @internal
 */
export function picture(_: Chart.Chart): string {
  return ''
}
