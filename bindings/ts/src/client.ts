/**
 * The small client for charts from a server. It holds no core.
 * @module
 */
import type { Chart } from './chart.js'
import type * as Client from './internal/client.js'
import type * as Core from './internal/core.js'
import * as Page from './internal/page.js'
import * as View from './internal/view.js'

export type { Zoomed } from './internal/client.js'
export type { Active, Handlers, Item, Named, Pointed } from './internal/pointed.js'
export type { View as Instance } from './internal/view.js'
export type { Clock, Moment, Motion, Moved, Moving, Point } from './motion.js'

/** An element that should hold a drawn chart, and does not. */
export class MarkupError extends Error {
  override readonly name = 'MarkupError'
  constructor() {
    super("The element holds no chart. Draw it with `as: 'html'`.")
  }
}

export declare namespace hydrate {
  type Options = Client.attach.Options &
    Core.Source & {
      readonly appearance?: Core.draw.Options['appearance']
      /** The chart of the server. With it, the chart draws again at a new width. */
      readonly chart?: Chart | undefined
    }
  type ErrorType = MarkupError
}

/**
 * Makes a chart from `render(chart, { as: 'html' })` respond to a reader. It loads the core only
 * for new data or a new width.
 */
export function hydrate(element: HTMLElement, options: hydrate.Options = {}): View.View {
  if (!Page.find(element)) throw new MarkupError()
  return View.create(element, options)
}
