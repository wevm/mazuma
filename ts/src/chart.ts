/** @module A chart as an object. It holds its data, and the parts that draw it. */
import type {
  Axis,
  Frame,
  Heading,
  Reading,
  Row,
  Scene,
  Sides,
  Stop,
  Theme,
} from './internal/types.js'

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
  /** The place of the value that the reader chose among `items`. It is absent for all of them. */
  readonly row?: number | undefined
  /** The name of the position, such as a month. */
  readonly title: string
  /** The sum of a stack. */
  readonly total?: string | undefined
  /** The place in pixels of the element. */
  readonly x: number
  readonly y: number
}

/** An end of a range: a value of the axis, a name, a date, or `null` for the end of the data. */
export type Bound = Date | number | string | null

/** Two ends in any order, or two of them for each axis. */
export type Range =
  | Ends
  | { readonly x?: Ends | undefined; readonly y?: Ends | undefined }

type Ends = readonly [from: Bound, to: Bound]

/**
 * The visible part of a chart. A date counts milliseconds since 1970, and a name has its place in
 * the data, from 0.
 */
export type Visible = {
  /** Whether a gesture, or the motion after it, moves the range. */
  readonly isMoving: boolean
  readonly isZoomed: boolean
  readonly x?: readonly [from: number, to: number]
  readonly y?: readonly [from: number, to: number]
}

/** A chart on the page. The parts for a reader share it. */
export type Stage = {
  /** Returns the active position. The function `panel` sets it. */
  active?: () => Active | undefined
  /** Leaves the picture alone. A part wraps it to remove its own listeners. */
  destroy: () => void
  /** Draws another chart, or the last one again. A part can wrap it to change each new chart. */
  draw: (chart?: Chart) => void
  /**
   * Keeps the signs of the active position on marks that move. A part that moves the marks calls it
   * after each of its steps, and the first call has the seconds of the way. The function `panel`
   * sets it. Without it, such a part selects the position again.
   */
  follow?: (seconds?: number) => void
  /** Whether a server drew the picture that is on the page when the parts start. */
  readonly isDrawn?: boolean
  /** The distinct positions on the base axis, in order. The tooltip sets it. */
  positions: readonly number[]
  /**
   * The element of the chart. Its last child is the picture. A part adds its elements before the
   * picture, and they lie above it when they have a position.
   */
  readonly root: HTMLElement
  scene: Scene
  /** The values at each position. The function `panel` sets it. */
  stops?: readonly Stop[]
  /** Returns where a key leads, for a panel with keys of its own. */
  step?:
    | ((
        key: string,
      ) => readonly [index: number, row?: number | undefined] | undefined)
    | undefined
  /**
   * Moves to a position, or away from the chart with -1. It returns the words for a reader. The
   * tooltip sets it, and a part after the tooltip can wrap it. A wrapper passes every argument on.
   * `row` is one value of the position, for a tooltip that marks it.
   */
  select?: (index: number, row?: number) => string
  /**
   * Moves to a range, or shows all the data with `null`. It returns the visible range, also
   * without an argument. `isMoving` states that another chart moves this one: the chart then jumps,
   * and it waits for the next range. The function `explore` sets it.
   */
  zoom?: (range?: Range | null, isMoving?: boolean) => Visible | undefined
  /**
   * Hears each range that the reader or the application chooses, and none that another chart
   * sends. A part wraps it.
   */
  zoomed?: (visible: Visible) => void
}

/** A part that responds to a reader. It returns a function that runs after each drawing. */
export type Part = (stage: Stage) => (() => void) | void
