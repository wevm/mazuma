/** @module Keeps a chart on the page, and follows its container. */
import type { Chart, Range, Ranges } from '../chart.js'
import * as Attach from './attach.js'
import type * as Client from './client.js'
import type { Data } from './data.js'
import * as Page from './page.js'
import type * as Pointed from './pointed.js'

/** A chart on the page. */
export type View = {
  /** Returns the position that the reader points at. */
  readonly active: () => Pointed.Active | null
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
  /**
   * Returns the range of a chart with `zoom`. With an argument, it moves there first, and `null`
   * shows all the data. It returns `undefined` for a chart without `zoom`, and before `ready`.
   */
  readonly zoom: (range?: Range | Ranges | null) => Client.Zoomed | undefined
}

/** Follows the width of the container. */
function fit(page: Page.Page): void {
  const { chart, client, host, tools } = page
  const width = host.clientWidth
  if (!client || !width) return
  const { fluid, size } = client.data()
  const share = width / size[0]
  if (share === 1) return
  // A picture from a server becomes larger or smaller first. Text of 11 pixels stays readable
  // between these two sizes.
  const isClose = !tools && share > 0.8 && share < 1.25
  if (!fluid || !chart || isClose) return client.refresh()
  // A container can be too small for a moment. The last picture then stays and shrinks.
  page.draw().catch((error) => /^(height|width)$/.test(error.path) || reportError(error))
}

/** Starts a chart in an element. An element with a drawn chart keeps it. */
export function create(host: HTMLElement, options: Page.Options, tools?: Page.Tools): View {
  const page: Page.Page = {
    chart: options.chart,
    draw: async () => (await page.load()).run(page),
    host,
    load: async () => (page.tools ??= await import('./redraw.js')),
    options: { ...options },
    tools,
    turn: 0,
  }
  page.options.page = page
  const observer = new ResizeObserver(() => fit(page))
  const start = async () => {
    const root = Page.find(host)
    if (root) Attach.attach(page, root)
    else await page.draw()
    await page.explorer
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
      return page.draw()
    },
    zoom: (range) => page.zoom?.(range),
  }
}
