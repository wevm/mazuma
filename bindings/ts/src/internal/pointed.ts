/** @module What an application learns about a reader. It holds types alone. */

/** One value at the active position. */
export type Item = {
  readonly color: string
  readonly name: string
  /** The place of the row in the data. */
  readonly row: number
  /** The place of the series in the legend, or -1 without one. */
  readonly series: number
  /** The value as the chart writes it. */
  readonly text: string
  readonly value: number
  /** The place of the value in pixels of the element. */
  readonly x: number
  readonly y: number
}

/** The position that a reader points at. */
export type Active = {
  readonly index: number
  /** The item nearest to the pointer, or the one that the keyboard chose. */
  readonly item: Item
  readonly items: readonly Item[]
  /** The name of the position, such as a month. */
  readonly title: string
  /** The sum of a stack, or an empty text. */
  readonly total: string
  /** The place in pixels of the element. */
  readonly x: number
  readonly y: number
}

/** What an event of a chart points at. */
export type Pointed = {
  /** The position that the tooltip shows, or `null`. */
  readonly active: Active | null
  /** The shape of the chart below the pointer, or `null` beside all of them. */
  readonly mark: {
    /** The place of the mark in the chart. */
    readonly index: number
    /** The name of the series, or an empty text. */
    readonly name: string
    /** The row of the data, or `null` for a line with many rows. */
    readonly row: number | null
    /** The place of the series in the legend, or -1. */
    readonly series: number
  } | null
  /** The pointer, or the first finger, in pixels of the element. It is `null` for a key. */
  readonly point: readonly [x: number, y: number] | null
  /** The pointer, or each finger on the screen. */
  readonly points: readonly (readonly [x: number, y: number])[]
}

type Events = HTMLElementEventMap

/** The functions for the events of a chart, by the name of the event. */
export type Handlers = {
  readonly [name in keyof Events]?:
    | ((pointed: Pointed, event: Events[name]) => void)
    | undefined
}

/** A name in the legend, and what a reader does with it. */
export type Named = {
  /** The place of the series in the legend. */
  readonly index: number
  readonly name: string
  /** A key that moves the focus to a name also enters it. Enter and Space click it. */
  readonly type: 'click' | 'enter' | 'leave'
}
