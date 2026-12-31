/** @module A chart on its way to a picture. Each part of a chart reads it, and adds to it. */
import type { Paint, Theme } from '../theme.js'
import type { Format } from './numbers.js'

/** A value of the data. A missing value is `null` or `undefined`. */
export type Value = boolean | number | string | null | undefined

export type Row = Readonly<Record<string, Value>>

/** An element of the picture. A paint becomes a color, its opacity, and a class for dark pages. */
export type Shape = readonly [
  name: string,
  attributes: Record<string, Paint | number | string | undefined>,
  /** The text inside, or one more element. */
  content?: Shape | string,
]

/** One value of a bar, a line, or an area. */
export type Entry = {
  /** The position on the base axis. */
  readonly at: number
  /** The place of the value in pixels. A point of a line has no width and no height. */
  box?: Rect
  readonly field: string
  /** The end of the last part of the stack, or 0. */
  from: number
  readonly series: number
  /** The place of its shape after the card, from 1. A line has one shape for all of its values. */
  shape?: number
  /** The place of a bar beside others. */
  slot?: number
  to: number
  readonly value: number
}

export type Rect = readonly [x: number, y: number, width: number, height: number]

/** The values of a mark, and its two axes. */
export type Source = {
  readonly base: Track
  entries: Entry[]
  /** Every position, when some of them have no value. */
  positions?: readonly number[]
  readonly values: Track
}

/**
 * Decides where the values of a chart grow. It sets the height, the area of the marks, and the
 * pixels of the axes. The function that it returns adds the gridlines and the labels of the axes.
 */
export type Direction = (scene: Scene, top: number) => () => void

export type Series = {
  fill: Paint
  readonly name: string
  /** Draws the sample in the legend. Without it, the legend shows a box. */
  symbol?: Symbol
}

/** Returns the outline of a point around a place. */
export type Symbol = (x: number, y: number, diameter: number, style: Shape[1]) => Shape

export type Axis = {
  /** The two ends. Without one of them, the end follows the data. */
  readonly domain?: readonly [low: number | null, high: number | null] | undefined
  /** Writes the values, such as `number('$,.2f')`. */
  readonly format?: Format | undefined
  readonly grid?: boolean | undefined
  readonly hidden?: boolean | undefined
  /** How the axis reads its values. Without it, the mark decides. */
  readonly scale?: Scale | undefined
  /** The number of steps that the axis aims for. @default 3 */
  readonly ticks?: number | undefined
}

/** How an axis reads its values, and where it writes them. */
export type Scale = {
  /** Decides the ends of the axis, and its labels. */
  readonly fit: (track: Track, scene: Scene) => void
  /** Whether the axis names its positions. Names read down, and numbers grow up. */
  readonly isBand?: boolean
  /** Returns the words for a position. */
  readonly name: (track: Track, at: number) => string
  /** Returns the position of a cell, or `undefined` for a cell without one. */
  readonly read: (track: Track, cell: unknown) => number | undefined
}

/** The options of an axis, and what the marks and the scale add to them. */
export type Track = Omit<Axis, 'scale' | 'ticks'> & {
  /** The space of one position, in units of the axis. @default 1 */
  band?: number
  /** Returns the range of the values. Without it, the range is the one of the bars. */
  extend?: () => readonly [least: number, most: number]
  hi: number
  /** The labels with their values. */
  labels: (readonly [text: string, at: number])[]
  lo: number
  /**
   * The place of each name, in the order of the first use. An axis that measures bars has no names,
   * and it holds the places of the bars beside each other.
   */
  readonly names: Map<string, number>
  /** Moves the two ends away from the edges of the plot. */
  inset?: () => void
  /**
   * The space before the first position and after the last one, in pixels. A line needs it for its
   * width. Bars have space of their own, so they set it to 0.
   */
  pad?: number
  /** The pixels of the two ends. */
  range: readonly [from: number, to: number]
  readonly scale: Scale
  /** The distance between two bars in pixels. */
  step?: number
  /** The number of steps that the axis aims for. @default 3 */
  ticks?: number | undefined
}

export type Scene = {
  readonly axes?: { readonly x?: Axis | undefined; readonly y?: Axis | undefined } | undefined
  /** The space below the axis: the edge of the card, and the legend. */
  below: number
  readonly data: readonly Row[]
  /** The direction that a mark chose, such as `level`. Without it, the values grow up. */
  direction?: Direction | undefined
  /** Pixels. It has the height that the chart asks for, or the direction decides. */
  height: number
  /** The word for the marks in the description, with a capital. */
  kind?: string
  /** What the parts add after every mark. */
  readonly late: (() => void)[]
  /** The place of each series, by its color and its name. */
  readonly names: Map<string, number>
  /** The area of the marks. */
  plot: Rect
  /** Changes what a key of the slider does. */
  press?: (event: KeyboardEvent) => void
  /** Space past the bars for the labels of values: on the left, on the right, and below. */
  readonly room: [left: number, right: number, bottom: number]
  readonly series: Series[]
  readonly shapes: Shape[]
  /** The values of each mark. */
  readonly sources: Source[]
  readonly texts: Shape[]
  readonly theme: Theme
  /** One sentence for a reader who does not see the chart. */
  title: string
  /** The level axis, and the upright one. */
  readonly tracks: { x: Track; y: Track }
  readonly width: number
}

/** Returns the distinct positions on a base axis, from the first one to the last one. */
export const positionsOf = ({ sources }: Scene, track: Track): readonly number[] => {
  const all = sources.flatMap(({ base, entries, positions }) =>
    base === track ? (positions ?? entries.map(({ at }) => at)) : [],
  )
  return [...new Set(all)].sort((a, b) => a - b)
}

/** Returns the smallest distance between two positions. A bar never reaches the next one. */
export const gapOf = (sorted: readonly number[]): number | undefined =>
  sorted[1] === undefined
    ? undefined
    : sorted.slice(1).reduce((gap, at, i) => Math.min(gap, at - sorted[i]!), Infinity)

/** Returns every value of a chart. */
export const entriesOf = ({ sources }: Scene): readonly Entry[] =>
  sources.flatMap((source) => source.entries)
