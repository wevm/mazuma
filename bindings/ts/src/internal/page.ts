/** @module The state of a chart on the page. */
import type { Chart } from '../chart.js'
import * as Client from './client.js'
import type * as Core from './core.js'
import type * as Custom from './custom.js'

export type Options = Client.attach.Options &
  Core.Source & {
    readonly appearance?: Core.draw.Options['appearance']
    /** The chart, or its JSON. A drawn chart without it never draws again by itself. */
    readonly chart?: Chart | string | undefined
    /**
     * Runs after each drawing with the marks that have functions. They are absent for a picture
     * from a server.
     */
    readonly onDraw?: ((slots?: readonly Custom.Slot[]) => void) | undefined
    /** The chart that has these options. A module that loads later reaches it here. */
    page?: Page
    /** Turns the shape of an application into SVG. */
    readonly toText?: Custom.apply.Options['toText']
  }

export type Page = {
  chart: Chart | string | undefined
  client?: Client.Client
  /** Draws the chart again. It loads the core on the first call. */
  readonly draw: () => Promise<void>
  readonly host: HTMLElement
  isGone?: boolean
  readonly options: Options
  /** Draws with the core. A chart from a server lacks it until its first new drawing. */
  redraw?: ((page: Page) => Promise<void>) | undefined
  /** The number of drawings that began. */
  turn: number
}

/** Returns the element of a drawn chart. */
export const find = (host: Element) =>
  (host.matches('.sanguine') ? host : host.querySelector('.sanguine')) as HTMLElement | null

/** Starts the client, or tells it about a new drawing. */
export function attach(page: Page, root: HTMLElement, slots?: readonly Custom.Slot[]): void {
  const { client, options } = page
  if (client) client.refresh()
  else page.client = Client.attach(root, options)
  options.onDraw?.(slots)
}
