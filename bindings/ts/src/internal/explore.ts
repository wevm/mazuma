/**
 * Starts the parts of a chart that only some charts have. A page loads this module with its first
 * chart that has zoom, a link, events, or another way to answer a pointer.
 * @module
 */
import type { Page } from './page.js'

type Part = { readonly start: (page: Page) => void }

/** Returns the modules that a chart needs. Events come first, because the others can stop them. */
function list({ client, options }: Page): Readonly<Record<string, () => Promise<Part>>> {
  const { focus, reach, sync, zoom } = client!.data()
  return {
    ...(options.on && { events: () => import('./events.js') }),
    ...(reach && { reach: () => import('./reach.js') }),
    ...(zoom && { zoom: () => import('./zoom.js') }),
    ...(sync && { sync: () => import('./sync.js') }),
    ...((focus || options.onLegend) && { legend: () => import('./legend.js') }),
  }
}

/** Starts each part once, also a part that new data brings. */
export async function start(page: Page): Promise<void> {
  const client = page.client!
  const { refresh } = client
  const known = new Set<string>()
  const run = async () => {
    const parts = Object.entries(list(page)).filter(([name]) => !known.has(name))
    for (const [name] of parts) known.add(name)
    const modules = await Promise.all(parts.map(([, load]) => load()))
    if (!page.isGone) for (const module of modules) module.start(page)
  }
  Object.assign(client, {
    refresh() {
      refresh()
      run().catch(reportError)
    },
  })
  await run()
}
