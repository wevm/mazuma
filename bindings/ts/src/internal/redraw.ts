/** @module Draws a chart of the page again. A chart from a server loads this module on demand. */
import * as Attach from './attach.js'
import * as Core from './core.js'
import type * as Custom from './custom.js'
import * as Page from './page.js'
import * as Render from './render.js'

// The frames of a moving chart need these. One file then has the core and its helpers.
export { draw, isReady, loadFor, pack, prepare } from './core.js'
export { apply, read, split } from './custom.js'

/** Draws the chart, and keeps the focus and the active position. */
export async function run(page: Page.Page): Promise<void> {
  const { client, host, options } = page
  const { appearance, module } = options
  const own = ++page.turn
  if (!module && !Core.isReady(page.chart!)) {
    // An empty chart keeps its space, so the page does not jump.
    if (!client) host.style.aspectRatio = '5 / 3'
    await Core.loadFor(page.chart!, options)
  }
  // A later call has newer data. It draws alone.
  if (page.isGone || own !== page.turn) return

  const { toText } = options
  const chart = page.chart!
  await Core.prepare(chart)
  if (page.isGone || own !== page.turn) return
  const width = host.clientWidth
  const template = document.createElement('template')
  let slots: readonly Custom.Slot[] = []
  const onSlots = (found: readonly Custom.Slot[]) => {
    slots = found
  }
  const { view } = page
  const drawing = { appearance, as: 'html', chart, module, onSlots, toText, view, width } as const
  template.innerHTML = Render.render(drawing)
  const next = template.content.firstElementChild as HTMLElement
  let root = page.client && Page.find(host)
  if (root) {
    // The element stays, so it keeps the focus.
    root.className = next.className
    root.style.cssText = next.style.cssText
    // The parts of zoom come after the others. They stay, so a finger does not lose its handle.
    ;[...next.children].forEach((child, i) => root!.children[i]!.replaceWith(child))
  } else {
    root = next
    host.replaceChildren(root)
  }
  host.style.aspectRatio = ''
  Attach.attach(page, root, slots)
}
