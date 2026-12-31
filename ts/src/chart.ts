/** @module A chart as an object. It holds its data, and the parts that draw it. */
import type { Axis, Row, Scene, Shape } from './internal/scene.js'
import type { Part } from './internal/stage.js'
import type { Theme } from './theme.js'

/**
 * A layer of a chart. `bar` and `line` make one. It reads the rows, and tells the axes what it
 * needs. It returns a function that adds the shapes, after the axes have their pixels.
 */
export type Mark = (scene: Scene) => () => void

/** Adds a line of text above the plot. `widths` holds the letters of another weight. */
export type Push = (
  text: string | undefined, size: number, line: number, style: Shape[1], widths?: string,
) => void

/**
 * Returns a function that adds the key number of a chart, and returns its caption. A chart without
 * a value has no key number.
 */
export type Summary = (scene: Scene) => ((push: Push) => string) | undefined

/** Reserves space for the names of the series, and adds them to the scene. */
export type Legend = (scene: Scene) => void

export type Chart = {
  readonly axes?: { readonly x?: Axis | undefined; readonly y?: Axis | undefined } | undefined
  /** The sign at the active position. Lines need one, such as `ruleCursor()`. */
  readonly cursor?: Part | undefined
  readonly data: readonly Row[]
  /** Pixels. Without it, the height follows the content. */
  readonly height?: number | undefined
  /** Moves the active position with the keyboard, such as `keys()`. It needs a tooltip. */
  readonly keys?: Part | undefined
  /** Names the series, such as `legend()`. */
  readonly legend?: Legend | undefined
  readonly marks: readonly Mark[]
  readonly subtitle?: string | undefined
  /** The key number above the plot, such as `total`. */
  readonly summary?: Summary | undefined
  readonly theme?: Theme | undefined
  readonly title?: string | undefined
  /** Shows the values that a reader points at, such as `tooltip()`. */
  readonly tooltip?: Part | undefined
  /** Pixels of a picture. A chart on a page has the width of its element. @default 640 */
  readonly width?: number | undefined
}
