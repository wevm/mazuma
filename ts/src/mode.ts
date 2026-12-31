/** @module How a panel answers a pointer and the keys. */
import type { Stage } from './chart.js'
import type { Cursor } from './cursors.js'
import type { Place } from './internal/pointer.js'
import type * as Stops from './internal/stops.js'
import type { Reading, Scene, Stop } from './internal/types.js'

/** The place of a position, and of one of its values. -1 is no position. */
export type Target = readonly [index: number, row?: number | undefined]

/** The parts of a panel, and what it shows. */
export type Board = {
  /** The copies of the active marks. They lie above the veil. */
  readonly copies: SVGElement
  /** The points of the active values on their lines. */
  readonly dots: SVGElement
  /** The texts that a callout hides. */
  hidden: readonly SVGElement[]
  /** Whether the panel lies above the plot. It then never covers the data. */
  isCallout: boolean
  /** What lies between the picture and the panel. */
  readonly layer: SVGElement
  readonly mode: Mode
  readonly options: Stops.Options
  /** The active values with a point. */
  points: readonly Reading[]
  readonly sign: SVGElement
  readonly stage: Stage
  stops: readonly Stop[]
  readonly surface: HTMLElement
  target: Target
  readonly veil: SVGElement
}

/** The end of the sign, and the corner of the panel, in pixels. */
export type Goal = readonly [x: number, y: number, left: number, top: number]

/** How a pointer and a key find a position, and where the panel lies. */
export type Mode = {
  /** Returns the position that a pointer means. */
  readonly aim: (
    board: Board,
    at: readonly [x: number, y: number],
    event: Place,
  ) => Target
  /** Whether each position holds several values, and its points lie on their lines. */
  readonly isShared?: boolean
  /** Adds more to the copies of the active marks. */
  readonly lift?: (board: Board, readings: readonly Reading[]) => void
  readonly place: (
    board: Board,
    stop: Stop,
    readings: readonly Reading[],
  ) => Goal
  /** Returns the usual sign of a chart. */
  readonly signOf?: (scene: Scene, stops: readonly Stop[]) => Cursor | undefined
  /** Returns where a key leads. Without it, the keys follow the positions and their values. */
  readonly step?: (board: Board, key: string) => Target | undefined
  readonly stops: (scene: Scene, options: Stops.Options) => readonly Stop[]
}

/** Decides whether an event moves the panel, such as `click`. */
export type Trigger = (event: PointerEvent, now: Target, next: Target) => Target

/** Returns whether a place answers a pointer, such as `onMark`. */
export type Reach = (stage: Stage, event: PointerEvent) => boolean
