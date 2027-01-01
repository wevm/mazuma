/**
 * @module A chart as an object, and what draws it: on a page, as SVG, or as
 * HTML.
 */
import type * as Axes from './Axes.js'
import type * as Flow from './Flow.js'
import type * as Legend from './Legend.js'
import type * as Mark from './Mark.js'
import type * as Scale from './Scale.js'
import type * as Scene from './Scene.js'
import type * as Summary from './Summary.js'
import type * as Theme from './Theme.js'
import * as Dom from './internal/dom.js'
import { place } from './internal/layout.js'
import * as Markup from './internal/markup.js'
import * as Svg from './internal/svg.js'

/**
 * A value of the data. A missing value is `null` or `undefined`. Only
 * `Scale.time` reads a `Date`.
 */
export type Value = Date | boolean | number | string | null | undefined

/** One row of the data, with a value for each of its fields. */
export type Row = Readonly<Record<string, Value>>

/** What lies around the marks. A frame places it. */
export type Heading = {
  /** Names the series, such as `Legend.create()`. */
  readonly legend?: Legend.Legend | undefined
  /**
   * The quiet line below the title. Without it, the key number can have a
   * caption there.
   */
  readonly subtitle?: string | undefined
  /** The key number above the plot, such as `Summary.total`. */
  readonly summary?: Summary.Summary | undefined
  /**
   * The first line of the card. It also starts the description for a screen
   * reader.
   */
  readonly title?: string | undefined
}

/** Everything that a chart shows. It holds data and functions, and no state. */
export type Chart = Heading & {
  /**
   * The options of each axis. A name that starts with `x` is level, and `y` is
   * upright.
   */
  readonly axes?: Axes.Axes | undefined
  /** The rows. A mark reads its fields from them, or from rows of its own. */
  readonly data: readonly Row[]
  /** Pixels. Without it, the height follows the content. */
  readonly height?: number | undefined
  /**
   * What lies in the plot, from the back to the front, such as `Bar.create`.
   */
  readonly marks: readonly Mark.Mark[]
  /**
   * What a chart on a page does, such as `Tooltip.create()` and then
   * `Keys.create()`. Each part extends the ones before it. A picture ignores
   * them.
   */
  readonly parts?: readonly Part[] | undefined
  /**
   * The colors, the fonts, and the sizes, such as `Theme.create`.
   * @default Theme.preset
   */
  readonly theme?: Theme.Theme | undefined
  /**
   * Pixels of a picture. A chart on a page has the width of its element.
   * @default 640
   */
  readonly width?: number | undefined
}

/** One value at the active position. */
export type Item = Omit<Scene.Reading, 'line' | 'name' | 'shape'> & {
  /** The color of its series, as text for CSS. */
  readonly color: string
  /** The word for the value, such as the name of its series. */
  readonly name: string
}

/** The position that a reader points at. */
export type Active = {
  /** The place of the position, from 0. */
  readonly index: number
  /** The value nearest to the pointer, or the one that a key chose. */
  readonly item: Item
  /** The values at the position, in the order of the panel. */
  readonly items: readonly Item[]
  /**
   * The place of the value that the reader chose among `items`. It is absent
   * for all of them.
   */
  readonly row?: number | undefined
  /** The name of the position, such as a month. */
  readonly title: string
  /** The sum of a stack. */
  readonly total?: string | undefined
  /** The place from the left of the element, in pixels. */
  readonly x: number
  /** The place from the top of the element, in pixels. */
  readonly y: number
}

/**
 * An end of a range: a value of the axis, a name, a date, or `null` for the end
 * of the data.
 */
export type Bound = Date | number | string | null

/** Two ends in any order, or two of them for each axis. */
export type Range =
  | Ends
  | {
      /** The two ends of the level axis. */
      readonly x?: Ends | undefined
      /** The two ends of the upright axis. */
      readonly y?: Ends | undefined
    }

type Ends = readonly [from: Bound, to: Bound]

/**
 * The visible part of a chart. A date counts milliseconds since 1970, and a
 * name has its place in the data, from 0.
 */
export type Visible = {
  /** Whether a gesture, or the motion after it, moves the range. */
  readonly isMoving: boolean
  /** Whether the chart shows a part of its data. */
  readonly isZoomed: boolean
  /** The two ends of the level axis. */
  readonly x?: readonly [from: number, to: number] | undefined
  /** The two ends of the upright axis. */
  readonly y?: readonly [from: number, to: number] | undefined
}

/** A chart on the page. The parts for a reader share it. */
export type Stage = {
  /** Returns the active position. The function `Panel.create` sets it. */
  active?: (() => Active | undefined) | undefined
  /** Leaves the picture alone. A part wraps it to remove its own listeners. */
  destroy: () => void
  /**
   * Draws another chart, or the last one again. A part can wrap it to change
   * each new chart.
   */
  draw: (chart?: Chart) => void
  /**
   * Keeps the signs of the active position on marks that move. A part that
   * moves the marks calls it after each of its steps, and the first call has
   * the seconds of the way. The function `Panel.create` sets it. Without it,
   * such a part selects the position again.
   */
  follow?: ((seconds?: number) => void) | undefined
  /**
   * Whether a server drew the picture that is on the page when the parts start.
   */
  readonly isDrawn?: boolean | undefined
  /** The distinct positions on the base axis, in order. The tooltip sets it. */
  positions: readonly number[]
  /**
   * The element of the chart. Its last child is the picture. A part adds its
   * elements before the picture, and they lie above it when they have a
   * position.
   */
  readonly root: HTMLElement
  /** What the chart shows now. Each drawing replaces it. */
  scene: Scene.Scene
  /** The values at each position. The function `Panel.create` sets it. */
  stops?: readonly Scene.Stop[] | undefined
  /** Returns where a key leads, for a panel with keys of its own. */
  step?:
    | ((
        key: string,
      ) => readonly [index: number, row?: number | undefined] | undefined)
    | undefined
  /**
   * Moves to a position, or away from the chart with -1. It returns the words
   * for a reader. The tooltip sets it, and a part after the tooltip can wrap
   * it. A wrapper passes every argument on. `row` is one value of the position,
   * for a tooltip that marks it.
   */
  select?: ((index: number, row?: number) => string) | undefined
  /**
   * Moves to a range, or shows all the data with `null`. It returns the visible
   * range, also without an argument. `isMoving` states that another chart moves
   * this one: the chart then jumps, and it waits for the next range. The
   * function `Explore.create` sets it.
   */
  zoom?:
    | ((range?: Range | null, isMoving?: boolean) => Visible | undefined)
    | undefined
  /**
   * Hears each range that the reader or the application chooses, and none that
   * another chart sends. A part wraps it.
   */
  zoomed?: ((visible: Visible) => void) | undefined
}

/**
 * A part that responds to a reader. It returns a function that runs after each
 * drawing.
 */
export type Part = (stage: Stage) => (() => void) | void

/**
 * Draws a chart in an element, and draws it again at each new width. Its colors
 * follow the property `color-scheme` of the page: with `light dark`, the
 * setting of the reader decides.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Keys, Tooltip } from '@wevm/sanguine'
 *
 * const marks = [Bar.create({ x: 'month', y: 'revenue' })]
 * const chart = Chart.mount(document.body, {
 *   data: [{ month: 'Jan', revenue: 41200 }],
 *   marks,
 *   parts: [Tooltip.create(), Keys.create()],
 * })
 * chart.update({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks,
 * })
 * ```
 *
 * @param host - The element that holds the chart. Its other children leave.
 * @param chart - What to draw.
 * @returns Functions that draw new data, and that remove the listeners.
 */
export function mount(host: HTMLElement, chart: Chart): mount.View {
  const root = document.createElement('div')
  const stage = {
    destroy() {
      observer.disconnect()
      // The listeners of the parts stay with the old element and its picture.
      root.replaceWith(Dom.draw(stage.scene))
    },
    draw(next = chart) {
      stage.scene = place((chart = next), root.clientWidth || 640)
      root.lastChild?.replaceWith(Dom.draw(stage.scene))
      for (const refresh of parts ?? []) refresh?.()
    },
    root,
  } as unknown as Stage
  host.replaceChildren(root)
  root.append('')
  const parts = chart.parts?.map((part) => part(stage))
  // A part that wraps the function changes each chart that it gets.
  stage.draw(chart)
  // A drawing changes the height too. A browser reports an error for a change
  // inside the observer.
  const observer = new ResizeObserver(() => {
    requestAnimationFrame(() => {
      // A hidden element has no width, and neither has one after the end.
      if (root.clientWidth && root.clientWidth !== stage.scene.width)
        stage.draw()
    })
  })
  observer.observe(root)
  // The parts wrapped both functions at their start.
  return { destroy: stage.destroy, update: stage.draw }
}

export declare namespace mount {
  type ErrorType = layout.ErrorType
  type View = {
    /** Leaves the picture alone, without the parts and their listeners. */
    readonly destroy: () => void
    /** Draws new data. The parts stay the ones of the first chart. */
    readonly update: (chart: Chart) => void
  }
}

/**
 * Makes a chart from `Chart.toHtml` respond to a reader, without a new drawing.
 * An element without a chart receives one, as from `Chart.mount`. `update`
 * keeps the picture when nothing in it changes.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Tooltip } from '@wevm/sanguine'
 *
 * const chart = {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Tooltip.create()],
 *   width: 720,
 * }
 * document.body.innerHTML = Chart.toHtml(chart)
 * Chart.hydrate(document.body, chart)
 * ```
 *
 * @param host - The element around the text of the server.
 * @param chart - The chart of the server, with its parts.
 * @returns Functions that draw new data, and that remove the listeners.
 */
export function hydrate(host: HTMLElement, chart: Chart): mount.View {
  // A picture alone has no element for the parts, as after the end of a chart
  // from `Chart.mount`.
  if (host.firstElementChild?.tagName === 'svg') host.replaceChildren()
  const root = (host.firstElementChild ??
    host.appendChild(document.createElement('div'))) as HTMLElement
  const width = () => root.clientWidth || 640
  const picture = root.lastElementChild
  const isKept = widthOf(picture) === width()
  if (!picture) root.append('')
  const stage = {
    destroy() {
      observer.disconnect()
      // The listeners of the parts stay with the old element, and they find
      // another picture there. The next start finds this one.
      const rest = document.createElement('div')
      root.replaceWith(rest)
      rest.append(root.lastChild ?? '')
      root.append(Dom.draw(stage.scene))
    },
    draw(next = chart) {
      stage.scene = place((chart = next), width())
      root.lastChild?.replaceWith(Dom.draw(stage.scene))
      refresh()
    },
    // A part that moves the marks lets the ones of the server rest, also at
    // another width.
    isDrawn: !!picture,
    root,
  } as unknown as Stage
  const parts = chart.parts?.map((part) => part(stage))
  const refresh = () => {
    for (const run of parts ?? []) run?.()
  }
  if (isKept) {
    stage.scene = place(chart, width())
    refresh()
  } else stage.draw(chart)
  // A drawing changes the height too. A browser reports an error for a change
  // inside the observer.
  const observer = new ResizeObserver(() => {
    requestAnimationFrame(() => {
      // A hidden element has no width, and neither has one after the end.
      if (root.clientWidth && root.clientWidth !== stage.scene.width)
        stage.draw()
    })
  })
  observer.observe(root)
  return {
    destroy: () => stage.destroy(),
    update(next) {
      const scene = place(next, width())
      if (textOf(scene) !== textOf(stage.scene)) return stage.draw(next)
      // The rows and the functions of the chart can be new behind the same
      // picture.
      chart = next
      Object.assign(stage.scene, scene)
      refresh()
    },
  }
}

export declare namespace hydrate {
  type ErrorType = layout.ErrorType
}

/**
 * The surroundings that the colors suit. With `auto`, the setting of the reader
 * decides.
 */
export type Appearance = 'auto' | 'dark' | 'light'

/**
 * Returns what a chart draws and where: its shapes in their order, its axes,
 * and its values. A shape has the names of SVG, and a color for light and for
 * dark pages.
 *
 * @example
 * ```ts
 * import { Bar, Chart } from '@wevm/sanguine'
 *
 * const scene = Chart.layout({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 * })
 * scene.title
 * // 'Bar chart with 1 series, Jan to Feb, values from 38,900 to 41,200'
 * ```
 *
 * @param chart - What to draw.
 * @returns The shapes, the axes, and the values of the chart.
 */
export function layout(chart: Chart): Scene.Scene {
  return place(chart, chart.width ?? 640)
}

export declare namespace layout {
  /** What a part of this package throws. A part of an app can add others. */
  type ErrorType = Flow.CycleError | Scale.LogRangeError
}

/**
 * Draws a chart as SVG. It needs no browser.
 *
 * @example
 * ```ts
 * import { Bar, Chart } from '@wevm/sanguine'
 *
 * Chart.toSvg(
 *   {
 *     data: [
 *       { month: 'Jan', revenue: 41200 },
 *       { month: 'Feb', revenue: 38900 },
 *     ],
 *     marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   },
 *   { appearance: 'dark' },
 * )
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param chart - What to draw.
 * @param options - The colors of the picture.
 * @returns The text of an SVG document.
 */
export function toSvg(chart: Chart, options: toSvg.Options = {}): string {
  return Svg.write(place(chart, chart.width ?? 640), options.appearance)
}

export declare namespace toSvg {
  type ErrorType = layout.ErrorType
  type Options = {
    /** The colors. `auto` follows the setting of the reader. @default 'auto' */
    readonly appearance?: Appearance | undefined
  }
}

/**
 * Draws a chart for the page of a server. `Chart.hydrate` makes it respond in
 * the browser. Its colors follow the property `color-scheme` of the page. When
 * `width` of the chart is the width of its element, the browser keeps the
 * picture. With another width, it draws the chart once more.
 *
 * @example
 * ```ts
 * import { Bar, Chart } from '@wevm/sanguine'
 *
 * Chart.toHtml({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   width: 720,
 * })
 * // '<div><svg viewBox="0 0 720 432" role="img" …'
 * ```
 *
 * @param chart - What to draw.
 * @returns The HTML of an element with the picture.
 */
export function toHtml(chart: Chart): string {
  return Markup.write(place(chart, chart.width ?? 640))
}

export declare namespace toHtml {
  type ErrorType = layout.ErrorType
}

/**
 * Returns the width of a picture from `Chart.toHtml`, or of one that a browser
 * drew.
 */
function widthOf(picture: Element | null) {
  return Number(
    picture?.getAttribute('viewBox')?.split(' ')[2] ??
      picture?.getAttribute('width'),
  )
}

/** Writes everything that a reader sees. */
function textOf(scene: Scene.Scene) {
  const { height, shapes, title } = scene
  return JSON.stringify([
    height,
    title,
    shapes.map((shape) => shape.slice(0, 3)),
  ])
}
