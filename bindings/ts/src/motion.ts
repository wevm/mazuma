/** @module How the marks of a chart enter, and how they move to new values. */
import type { Drawn, Item, Row } from './scene.js'

/**
 * Moves the progress of a motion in place of the time. It receives a function that shows a share of
 * the motion, from 0 to 1, and it returns a function that removes its listeners.
 */
export type Clock = (show: (share: number) => void) => () => void

/** How a chart moves. A picture and reduced motion ignore it. */
export type Motion = {
  readonly clock?: Clock | undefined
  /**
   * How the progress grows: a spring without a bounce, a curve of CSS, the numbers of a cubic
   * Bézier curve, or a function that turns a share of the time into a share of the way.
   * @default 'spring'
   */
  readonly curve?:
    | 'ease'
    | 'ease-in'
    | 'ease-in-out'
    | 'ease-out'
    | 'linear'
    | 'spring'
    | readonly [x1: number, y1: number, x2: number, y2: number]
    | ((time: number) => number)
    | undefined
  /** Seconds before the first step. @default 0 */
  readonly delay?: number | undefined
  /** Seconds for the marks to enter, or `false`. The theme has a default. */
  readonly enter?: boolean | number | undefined
  /**
   * The field that names a row, or a function that does from the row and its place. A mark keeps
   * its name when rows arrive, leave, or change their order. Without it, the position on the base
   * axis is the name.
   */
  readonly key?: string | ((row: Row, index: number) => number | string) | undefined
  /** Seconds for the marks to move to new values, or `false`. The theme has a default. */
  readonly update?: boolean | number | undefined
}

/** What an application learns when a motion starts, and when it ends. */
export type Moving = { readonly isEntry: boolean; readonly isMoving: boolean }

export type Point = readonly [x: number, y: number]

/** A shape at one moment of a motion. */
export type Moved<type extends Item['type'] = Item['type']> = Drawn<type> & {
  /** From 0 to 1. @default 1 */
  readonly opacity?: number | undefined
  /** Each point of an outline, with the control points of its curves. It replaces `d`. */
  readonly points?: readonly Point[] | undefined
}

/** One moment of the motion of one shape. */
export type Moment<type extends Item['type'] = Item['type']> = {
  /** The center of a round chart, or the middle of the plot. */
  readonly center: Point
  /** The number of shapes of this mark that move. */
  readonly count: number
  /** The old shape. It is absent for a shape that enters. */
  readonly from?: Moved<type> | undefined
  /** The place of the shape among the ones of its mark, from 0. */
  readonly index: number
  /** Whether the chart appears now, and does not change. */
  readonly isEntry: boolean
  readonly plot: {
    readonly height: number
    readonly width: number
    readonly x: number
    readonly y: number
  }
  /** The share of the way, from 0 to 1. A curve that overshoots passes 1. */
  readonly progress: number
  /** The new shape. It is absent for a shape that leaves. */
  readonly to?: Moved<type> | undefined
}
