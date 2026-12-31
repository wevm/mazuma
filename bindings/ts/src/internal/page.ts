/** @module The state of a chart on the page. */
import type { Chart } from '../chart.js'
import type { Motion } from '../motion.js'
import type * as Client from './client.js'
import type * as Core from './core.js'
import type * as Custom from './custom.js'

export type Options = Omit<Client.attach.Options, 'motion'> &
  Core.Source & {
    readonly appearance?: Core.draw.Options['appearance']
    /** The chart, or its JSON. A drawn chart without it never draws again by itself. */
    readonly chart?: Chart | string | undefined
    /** How the chart moves. React has new options in each render, so it passes a function. */
    readonly motion?: boolean | Motion | (() => boolean | Motion | undefined) | undefined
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

/** The module `redraw.ts`, with the core and the functions of an application. */
export type Tools = Pick<typeof Core, 'draw' | 'isReady' | 'loadFor' | 'pack'> &
  Pick<typeof Custom, 'apply' | 'read' | 'split'> & {
    /** Adds to the JSON of a chart what the page knows about it. */
    readonly extend: (page: Page, json: string) => string
    readonly run: (page: Page) => Promise<void>
  }

export type Page = {
  chart: Chart | string | undefined
  client?: Client.Client
  /** The chart of the last drawing in the browser. */
  drawn?: Chart | string | undefined
  /** Draws the chart again. It loads the core on the first call. */
  draw: () => Promise<void>
  /** The module for zoom and for linked charts. Only a chart that asks for it loads it. */
  explorer?: Promise<void>
  /** Moves to the range of a linked chart. */
  follow?: (range: unknown, isMoving: boolean) => void
  readonly host: HTMLElement
  /** Loads what draws a chart. */
  readonly load: () => Promise<Tools>
  isGone?: boolean
  /** The name at each place of the palette. A name keeps its color when the data changes. */
  names?: readonly string[] | undefined
  /** Tells the linked charts about a range. */
  link?: (zoomed: Client.Zoomed) => void
  readonly options: Options
  /** Ends a motion at once. Only a moving chart has it. */
  settle?: (() => void) | undefined
  /** The marks with functions in the last drawing of the browser. */
  slots?: readonly Custom.Slot[] | undefined
  /** What draws a chart. A chart from a server lacks it until its first new drawing. */
  tools?: Tools | undefined
  /** The number of drawings that began. */
  turn: number
  /** The ranges that a reader chose. */
  view?: Core.View | undefined
  /** Reads the range, or moves to another one. */
  zoom?: (range?: unknown) => Client.Zoomed
}

/** Returns the element of a drawn chart. */
export const find = (host: Element) =>
  (host.matches('.sanguine') ? host : host.querySelector('.sanguine')) as HTMLElement | null
