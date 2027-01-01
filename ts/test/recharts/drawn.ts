// The shapes that the functions of the examples receive and return.

export type Point = readonly [x: number, y: number]

/**
 * A shape as a function that paints it receives it. The kind of the mark
 * decides which keys count.
 */
export type Drawn = {
  readonly d: string
  readonly end: number
  readonly from: number
  readonly height: number
  readonly inner: number
  readonly motion?:
    | { readonly isEntry: boolean; readonly progress: number }
    | undefined
  readonly outer: number
  readonly row: number
  readonly start: number
  readonly tip_x: number
  readonly tip_y: number
  readonly to: number
  readonly type: string
  readonly width: number
  readonly x: number
  readonly y: number
}

/** A shape on its way. */
export type Moved = {
  readonly diameter: number
  readonly height: number
  readonly opacity?: number | undefined
  readonly points?: readonly Point[] | undefined
  readonly width: number
  readonly x: number
  readonly y: number
}

/** What a function that moves a mark receives for each frame. */
export type Moment = {
  readonly center: Point
  readonly count: number
  readonly from?: Moved | undefined
  readonly index: number
  readonly isEntry: boolean
  readonly plot: {
    readonly height: number
    readonly width: number
    readonly x: number
    readonly y: number
  }
  readonly progress: number
  readonly to?: Moved | undefined
}
