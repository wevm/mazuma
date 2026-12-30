/**
 * Draws charts on a server, in a build, and in a browser.
 * @module
 */
import type { Chart } from './chart.js'
import type * as Client from './internal/client.js'
import * as Core from './internal/core.js'
import * as Redraw from './internal/redraw.js'
import * as View from './internal/view.js'
import type { Scene } from './scene.js'

export { area, bar, cell, dot, line, rule, text } from './chart.js'
export type {
  Area,
  Axis,
  Bar,
  Cell,
  Chart,
  Dot,
  Gradient,
  Line,
  Mark,
  Row,
  Rule,
  Text,
} from './chart.js'
export { hydrate, MarkupError } from './client.js'
export { ChartError, CrashError, LoadError } from './errors.js'
export type { Active, Item } from './internal/client.js'
export { load } from './internal/core.js'
export type { Source } from './internal/core.js'
export type { View as Instance } from './internal/view.js'
export * as Scale from './scale.js'
export type { Scene } from './scene.js'
export type { Name as ThemeName, Theme } from './theme.js'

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
  type ErrorType = Core.draw.ErrorType
}

/**
 * Draws a chart as text. Node, Bun, and Deno need no setup. In other hosts, wait for `load()`
 * first, or pass `module`.
 */
export function render(chart: Chart, options: render.Options = {}): string {
  const { appearance, as = 'svg', module } = options
  return Core.draw({ appearance, chart: JSON.stringify(chart), module, output: as })
}

export declare namespace layout {
  type Options = Pick<render.Options, 'module'>
  type ErrorType = Core.draw.ErrorType
}

/** Returns what a chart draws and where, without colors. */
export function layout(chart: Chart, options: layout.Options = {}): Scene {
  const { module } = options
  return JSON.parse(Core.draw({ chart: JSON.stringify(chart), module, output: 'scene' }))
}

export declare namespace mount {
  type Options = Client.attach.Options & Core.Source & Pick<render.Options, 'appearance'>
}

/** Draws a chart in an element of the page, and follows the width of the element. */
export function mount(element: HTMLElement, chart: Chart, options: mount.Options = {}): View.View {
  element.replaceChildren()
  return View.create(element, { ...options, chart }, Redraw.run)
}
