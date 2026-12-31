/**
 * Draws charts on a server, in a build, and in a browser.
 * @module
 */
import type { Chart } from './chart.js'
import type * as Client from './internal/client.js'
import * as Core from './internal/core.js'
import * as Custom from './internal/custom.js'
import * as Redraw from './internal/redraw.js'
import * as Render from './internal/render.js'
import * as View from './internal/view.js'
import type { Scene } from './scene.js'

export {
  arc,
  area,
  bar,
  cell,
  dot,
  flow,
  funnel,
  line,
  needle,
  rule,
  text,
  tree,
} from './chart.js'
export type {
  Arc,
  Area,
  Axis,
  Bar,
  Cell,
  Chart,
  Color,
  Coordinates,
  Dot,
  Drawn,
  Flow,
  Funnel,
  Gradient,
  Legend,
  Line,
  Mark,
  Needle,
  Network,
  Node,
  Range,
  Ranges,
  Row,
  Rule,
  Style,
  Sync,
  Text,
  Tree,
  Zoom,
} from './chart.js'
export { hydrate, MarkupError } from './client.js'
export { ChartError, CrashError, LoadError } from './errors.js'
export type { Zoomed } from './internal/client.js'
export type { Active, Handlers, Item, Named, Pointed } from './internal/pointed.js'
export { load } from './internal/core.js'
export type { Source } from './internal/core.js'
export type { View as Instance } from './internal/view.js'
export type { Clock, Moment, Motion, Moved, Moving, Point } from './motion.js'
export * as Scale from './scale.js'
export type { Scene } from './scene.js'
export type { Theme } from './theme.js'

export declare namespace render {
  type Options = {
    /** The colors. `auto` follows the setting of the reader. @default 'auto' */
    readonly appearance?: Core.draw.Options['appearance']
    /**
     * `svg` is a picture. `html` also holds the values for `hydrate`.
     * @default 'svg'
     */
    readonly as?: 'html' | 'svg' | undefined
    /** A compiled core, for a host that cannot compile at runtime. */
    readonly module?: WebAssembly.Module | undefined
  }
  type ErrorType = Render.render.ErrorType
}

/**
 * Draws a chart as text. Node, Bun, and Deno need no setup. In other hosts, wait for `load()`
 * first, or pass `module`.
 */
export function render(chart: Chart, options: render.Options = {}): string {
  const { appearance, as = 'svg', module } = options
  return Render.render({ appearance, as, chart, module })
}

export declare namespace layout {
  type Options = Pick<render.Options, 'module'>
  type ErrorType = Core.draw.ErrorType
}

/** Returns what a chart draws and where, without colors. It runs no functions of the marks. */
export function layout(chart: Chart, options: layout.Options = {}): Scene {
  const { module } = options
  return JSON.parse(Core.draw({ chart: Custom.split(chart).json, module, output: 'scene' }))
}

export declare namespace mount {
  type Options = Client.attach.Options &
    Core.Source &
    Pick<render.Options, 'appearance'>
}

/** Draws a chart in an element of the page, and follows the width of the element. */
export function mount(element: HTMLElement, chart: Chart, options: mount.Options = {}): View.View {
  element.replaceChildren()
  return View.create(element, { ...options, chart }, Redraw)
}
