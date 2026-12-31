/** @module What a chart draws and where, for a program that paints its own chart. */
import type { Axis } from './internal/data.js'

export type { Axis }

type Box = {
  readonly height: number
  readonly width: number
  readonly x: number
  readonly y: number
}

type Sample =
  | 'box'
  | 'circle'
  | 'cross'
  | 'diamond'
  | 'line'
  | 'ramp'
  | 'square'
  | 'star'
  | 'triangle'
  | 'wye'

/** A color that the author fixed, or a place in the palette. A theme decides without both. */
type Fixed = { readonly color?: string; readonly palette?: number }

export type Line = Fixed & {
  readonly part: string
  readonly type: 'line'
  readonly x1: number
  readonly x2: number
  readonly y1: number
  readonly y2: number
}

/** What an item without straight axes says about the data. */
type Fact = {
  /** The name of the part, of the node, or of the link. */
  readonly label: string
  readonly mark: number
  /**
   * The place in the data. A tree counts its nodes in the order of its text, and a flow counts its
   * nodes and its links apart.
   */
  readonly row: number
  readonly series: number
  /** The share of the whole, from 0 to 1. */
  readonly share: number
  readonly value: number
}

/** A part of a ring. The angles are degrees against the clock from the right. */
type Slice = {
  readonly end: number
  readonly inner: number
  readonly outer: number
  readonly start: number
  /** The center of the ring. */
  readonly x: number
  readonly y: number
}

export type Item =
  | Line
  | (Box & { readonly type: 'backdrop' })
  | (Box & {
      readonly category: number
      readonly end: 'bottom' | 'closed' | 'horizontal' | 'left' | 'right' | 'top' | 'vertical'
      /** The two ends on the value axis, after stacking. */
      readonly from: number
      readonly mark: number
      readonly radius?: number
      readonly row: number
      readonly series: number
      readonly to: number
      readonly type: 'bar'
      readonly value: number
    })
  | (Box & {
      readonly mark: number
      readonly row: number
      readonly series?: number
      /** From the palest color, 0, to the strongest, 1. */
      readonly shade?: number
      readonly type: 'cell'
    })
  | {
      readonly diameter: number
      readonly mark: number
      readonly row: number
      readonly series?: number
      readonly shade?: number
      readonly symbol: Exclude<Sample, 'box' | 'line' | 'ramp'>
      readonly type: 'dot'
      readonly x: number
      readonly y: number
    }
  | {
      /** The outline in the syntax of an SVG path. */
      readonly d: string
      readonly mark: number
      /** `wash` is a pale area, and `solid` is a part of a stack. */
      readonly paint: 'solid' | 'stroke' | 'wash'
      readonly series: number
      readonly type: 'path'
    }
  | (Box &
      Fact & {
        /** Whether the node shows its children. */
        readonly branch: 0 | 1
        /** The number of levels above the node. */
        readonly depth: number
        readonly type: 'node'
      })
  | (Fact &
      Slice & {
        /** The outline in the syntax of an SVG path. */
        readonly d: string
        readonly shade?: number
        readonly type: 'slice'
      })
  | (Fact & {
      /** The line in the middle of the link. The link is `width` pixels wide. */
      readonly d: string
      readonly type: 'link'
      readonly width: number
      readonly x1: number
      readonly x2: number
      readonly y1: number
      readonly y2: number
    })
  | (Fact & {
      readonly d: string
      readonly height: number
      /** The widths at the bottom and at the top. */
      readonly lower: number
      readonly type: 'stage'
      readonly upper: number
      /** The middle of the stage. */
      readonly x: number
      readonly y: number
    })
  | (Fact & {
      readonly d: string
      readonly tip_x: number
      readonly tip_y: number
      readonly type: 'needle'
      readonly x: number
      readonly y: number
    })
  | (Slice & { readonly type: 'track' })
  | { readonly d: string; readonly type: 'ring' }

export type Text = Fixed & {
  readonly anchor: 'end' | 'middle' | 'start'
  readonly part: string
  /** Degrees around the point of the text, clockwise. */
  readonly rotate: number
  readonly text: string
  readonly x: number
  readonly y: number
}

/** Positions in pixels, without colors. The items have the order of their paint. */
export type Scene = {
  readonly axes: readonly Axis[]
  /** One sentence for a reader who does not see the chart. */
  readonly description: string
  readonly grid: readonly Line[]
  readonly height: number
  readonly items: readonly Item[]
  readonly plot: Box
  readonly series: readonly (Fixed & { readonly name: string; readonly sample: Sample })[]
  readonly swatches: readonly (Box & {
    readonly sample: Sample
    readonly series: number
    readonly shade?: number
  })[]
  readonly texts: readonly Text[]
  readonly width: number
}

/** One cell of the data. A `Date` becomes a time, and a missing value leaves a gap. */
export type Value = boolean | Date | null | number | string | undefined

export type Row = Readonly<Record<string, Value>>

/** A shape in the picture: its geometry in pixels, its colors, and its row of the data. */
export type Drawn<type extends Item['type'] = Item['type']> = Extract<Item, { type: type }> & {
  readonly colors: readonly [light: string, dark: string]
  /**
   * The row, the node, or the link. The line of a series has many rows, so it has none here.
   */
  readonly datum?: Row | undefined
  /** The progress of a motion, from 0 to 1. It is absent while the chart stands still. */
  readonly motion?: { readonly isEntry: boolean; readonly progress: number } | undefined
  /** The name of the series. */
  readonly name?: string | undefined
}
