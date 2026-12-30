/** @module Draws a chart of the page again. A chart from a server loads this module on demand. */
import * as Core from './core.js'
import * as Page from './page.js'

/** Draws the chart, and keeps the focus and the active position. */
export async function run(page: Page.Page): Promise<void> {
  const { client, host, options } = page
  const { appearance, module } = options
  const own = ++page.turn
  if (!module && !Core.isReady()) {
    // An empty chart keeps its space, so the page does not jump.
    if (!client) host.style.aspectRatio = '5 / 3'
    await Core.load(options)
  }
  // A later call has newer data. It draws alone.
  if (page.isGone || own !== page.turn) return

  const chart = typeof page.chart === 'string' ? page.chart : JSON.stringify(page.chart)
  const width = host.clientWidth
  const template = document.createElement('template')
  template.innerHTML = await Core.drawSoon({ appearance, chart, module, output: 'html', width })
  if (page.isGone || own !== page.turn) return
  const next = template.content.firstElementChild as HTMLElement
  let root = page.client && Page.find(host)
  if (root) {
    // The element stays, so it keeps the focus.
    root.className = next.className
    root.style.cssText = next.style.cssText
    root.replaceChildren(...next.children)
  } else {
    root = next
    host.replaceChildren(root)
  }
  host.style.aspectRatio = ''
  Page.attach(page, root)
}
