/** @module Draws a chart of the page again. A chart from a server loads this module on demand. */
import type * as Animation from './animation.js'
import * as Attach from './attach.js'
import * as Core from './core.js'
import type * as Custom from './custom.js'
import * as Keep from './keep.js'
import * as Page from './page.js'
import * as Render from './render.js'

// The frames of a moving chart need these. One file then has the core and its helpers.
export { draw, isReady, loadFor, pack } from './core.js'
export { apply, read, split } from './custom.js'
export { extend } from './keep.js'

/** Loads what moves the marks, or nothing for a chart that stands still. */
async function loadMotion(page: Page.Page): Promise<Animation.Mover | undefined> {
  const { client, host, options } = page
  const { motion } = options
  if ((typeof motion === 'function' ? motion() : motion) === false) return undefined
  // A picture from a server is on the page already, and it does not enter.
  page.drawn ??= client && options.chart
  // A new width in the middle of a motion does not end it.
  const isNew = page.drawn !== page.chart || page.settle
  if (client && !(page.drawn && isNew)) return undefined
  const { bottom, left, right, top } = host.getBoundingClientRect()
  const isSeen = !document.hidden && bottom >= 0 && top < innerHeight && right > left
  if (!isSeen || matchMedia('(prefers-reduced-motion:reduce)').matches) return undefined
  const load: Promise<typeof Animation> = import('./animation.js')
  return (await load).load(page)
}

/** Draws the chart, and keeps the focus and the active position. */
export async function run(page: Page.Page): Promise<void> {
  const { client, host, options } = page
  const { appearance, module } = options
  const turn = ++page.turn
  // A chart without its motion is still a chart.
  const moving = loadMotion(page).catch(() => undefined)
  if (!module && !Core.isReady(page.chart!)) {
    // An empty chart keeps its space, so the page does not jump.
    if (!client) host.style.aspectRatio = '5 / 3'
    await Core.loadFor(page.chart!, options)
  }
  // A later call has newer data. It draws alone.
  if (page.isGone || turn !== page.turn) return

  const { toText } = options
  const chart = page.chart!
  const mover = await moving
  if (page.isGone || turn !== page.turn) return
  const width = host.clientWidth
  const template = document.createElement('template')
  let slots: readonly Custom.Slot[] = []
  const onSlots = (found: readonly Custom.Slot[]) => {
    slots = found
  }
  const { view } = page
  // A picture from a server has its colors already.
  if (client && !page.names) Keep.remember(page, client.data())
  const extend = (json: string) => Keep.extend(page, json)
  const own = { appearance, as: 'html', chart, extend, module } as const
  const drawing = { ...own, onSlots, toText, view, width }
  let text: string
  try {
    text = Render.render(drawing)
  } catch (error) {
    if (!(await Core.recover(error, options))) throw error
    if (page.isGone || turn !== page.turn) return
    text = Render.render(drawing)
  }
  if (mover) mover.capture()
  else page.settle?.()
  template.innerHTML = text
  const read = () => JSON.parse(template.content.querySelector('script')!.textContent!)
  if (Keep.rename(page, read)) template.innerHTML = Render.render(drawing)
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
  Keep.remember(page, page.client!.data())
  Object.assign(page, { drawn: chart, slots })
  mover?.start(slots)
}
