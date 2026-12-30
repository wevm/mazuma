/**
 * Starts the parts of a chart that explore its data. A page loads this module with its first chart
 * that has `zoom` or `sync`.
 * @module
 */
import type { Page } from './page.js'
import * as Sync from './sync.js'

/** Starts zoom, and the link to the other charts of a group. */
export async function start(page: Page): Promise<void> {
  const { sync, zoom } = page.client!.data()
  if (zoom) (await import('./zoom.js')).start(page)
  if (sync) Sync.start(page)
}
