/** @module A chart as an object. It holds its data, and the parts that draw it. */
import type { Axis, Frame, Heading, Reading, Row, Scene, Sides, Theme } from './internal/types.js'

/**
 * A layer of a chart. `bar` and `line` make one. It reads the rows, and tells the axes what it
 * needs. It returns a function that adds the shapes, after the axes have their pixels.
 */
export type Mark = (scene: Scene) => () => void

/**
 * The options of each axis by its name. The functions `axes` and `level` take more of them, and
 * they bring a frame. Another frame can place the marks without straight axes.
 */
export type Axes = {
  readonly [name: `${'x' | 'y'}${string}`]: Axis | undefined
  readonly frame?: Frame
  readonly isLevel?: boolean
  readonly margin?: Sides | undefined
}

export type Chart = Heading & {
  /** The options of each axis. A name that starts with `x` is level, and `y` is upright. */
  readonly axes?: Axes | undefined
  readonly data: readonly Row[]
  /** Pixels. Without it, the height follows the content. */
  readonly height?: number | undefined
  readonly marks: readonly Mark[]
  /**
   * What a chart on a page does, such as `tooltip()` and then `keys()`. Each part extends the ones
   * before it. A picture ignores them.
   */
  readonly parts?: readonly Part[] | undefined
  readonly theme?: Theme | undefined
  /** Pixels of a picture. A chart on a page has the width of its element. @default 640 */
  readonly width?: number | undefined
}

/** One value at the active position. */
export type Item = Omit<Reading, 'line' | 'name' | 'shape'> & {
  readonly color: string
  readonly name: string
}

/** The position that a reader points at. */
export type Active = {
  readonly index: number
  /** The value nearest to the pointer, or the one that a key chose. */
  readonly item: Item
  readonly items: readonly Item[]
  /** The name of the position, such as a month. */
  readonly title: string
  /** The sum of a stack. */
  readonly total?: string | undefined
  /** The place in pixels of the element. */
  readonly x: number
  readonly y: number
}

/** A chart on the page. The parts for a reader share it. */
export type Stage = {
  /** Returns the active position. The function `panel` sets it. */
  active?: () => Active | undefined
  /** Draws the chart again, or another one. */
  readonly draw: (chart?: Chart) => void
  /** The distinct positions on the base axis, in order. The tooltip sets it. */
  positions: readonly number[]
  /**
   * The element of the chart. Its last child is the picture. A part adds its elements before the
   * picture, and they lie above it when they have a position.
   */
  readonly root: HTMLElement
  scene: Scene
  /**
   * Moves to a position, or away from the chart with -1. It returns the words for a reader. The
   * tooltip sets it, and a part after the tooltip can wrap it. A wrapper passes every argument on.
   * `row` is one value of the position, for a tooltip that marks it.
   */
  select?: (index: number, row?: number) => string
}

/** A part that responds to a reader. It returns a function that runs after each drawing. */
export type Part = (stage: Stage) => (() => void) | void
