/** @module Keeps a chart on the page, and follows its container. */
import type { Chart } from '../chart.js'
import type * as Client from './client.js'
import type { Data } from './data.js'
import * as Page from './page.js'

/** A chart on the page. */
export type View = {
  /** Returns the position that the reader points at. */
  readonly active: () => Client.Active | null
  /** Returns the axes and the area of the marks. `Scale.from` makes a scale from them. */
  readonly data: () => Data | undefined
  /** Removes the listeners. The picture stays. */
  readonly destroy: () => void
  /** Resolves after the first drawing. */
  readonly ready: Promise<void>
  /** Moves to a position, or away from the chart with `null`. */
  readonly select: (index: number | null) => void
  /** Draws new data or new options. A chart from a server loads the core now. */
  readonly update: (chart: Chart | string) => Promise<void>
}

/** Follows the width of the container. */
function fit(page: Page.Page): void {
  const { chart, client, host, redraw } = page
  const width = host.clientWidth
  if (!client || !width) return
  const { fluid, size } = client.data()
  const share = width / size[0]
  if (share === 1) return
  // A picture from a server becomes larger or smaller first. Text of 11 pixels stays readable
  // between these two sizes.
  const isClose = !redraw && share > 0.8 && share < 1.25
  if (!fluid || !chart || isClose) return client.refresh()
  // A container can be too small for a moment. The last picture then stays and shrinks.
  draw(page).catch((error) => /^(height|width)$/.test(error.path) || reportError(error))
}

/** Loads the core on the first call. */
async function draw(page: Page.Page): Promise<void> {
  page.redraw ??= (await import('./redraw.js')).run
  await page.redraw(page)
}

/** Starts a chart in an element. An element with a drawn chart keeps it. */
export function create(
  host: HTMLElement,
  options: Page.Options,
  redraw?: Page.Page['redraw'],
): View {
  const open = (change: (chart: Chart | string) => Chart) => {
    page.chart = change(page.chart!)
    draw(page).catch(reportError)
  }
  const page: Page.Page = {
    chart: options.chart,
    host,
    options: {
      ...options,
      // A picture without its chart cannot draw a branch.
      get onOpen() {
        return page.chart ? open : undefined
      },
    },
    redraw,
    turn: 0,
  }
  const observer = new ResizeObserver(() => fit(page))
  const start = async () => {
    const root = Page.find(host)
    if (root) Page.attach(page, root)
    else await draw(page)
    if (!page.isGone) observer.observe(host)
  }
  return {
    active: () => page.client?.active() ?? null,
    data: () => page.client?.data(),
    destroy() {
      page.isGone = true
      observer.disconnect()
      page.client?.destroy()
    },
    ready: start(),
    select: (index) => page.client?.select(index),
    update(chart) {
      page.chart = chart
      return draw(page)
    },
  }
}
