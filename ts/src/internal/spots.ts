/**
 * @module Reads the marks that place items on two axes: cells, dots, rules, and
 * texts.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Ends from '../Ends.js'
import * as Scale from '../Scale.js'
import type * as Scene from '../Scene.js'
import { dataOf, ends } from './ends.js'
import * as Entries from './entries.js'
import { isMeasure } from './scene.js'
import * as Track from './track.js'
import { upright } from './upright.js'
import { measure } from './values.js'

/** A field, a number, or a fixed name or date. */
export type Channel = number | string | { readonly value: number | string }

/** The places of the items of a mark. */
export type Options = {
  /** Other axes than `x` and `y`, such as `{ y: 'y2' }`. */
  readonly axis?: Entries.Options['axis'] | undefined
  /** Rows for this mark alone. @default the data of the chart */
  readonly data?: readonly Chart.Row[] | undefined
  /** The place on the first axis. Without it, the item fills the whole axis. */
  readonly x?: Channel | undefined
  /** The first end on the first axis. @default `x` */
  readonly x1?: Channel | undefined
  /** The last end on the first axis. @default `x` */
  readonly x2?: Channel | undefined
  /** The place on the other axis. Without it, the item fills the whole axis. */
  readonly y?: Channel | undefined
  /** The first end on the other axis. @default `y` */
  readonly y1?: Channel | undefined
  /** The last end on the other axis. @default `y` */
  readonly y2?: Channel | undefined
}

/**
 * The same places, and a list of fields that places one item for each of them.
 */
export type Lists = Omit<Options, 'x' | 'y'> & {
  /** The place on the first axis, or a list of fields. */
  readonly x?: Channel | readonly string[] | undefined
  /** The place on the other axis, or a list of fields. */
  readonly y?: Channel | readonly string[] | undefined
}

/** The two ends of an item on each axis. */
export type Spot = {
  /** The row of the data behind the item. */
  readonly row: Chart.Row
  /** The ends on the first axis. */
  readonly x: Scene.Pair
  /** The ends on the other axis. */
  readonly y: Scene.Pair
}

/** The items of a mark, its two axes, and whether every place is a constant. */
export type Reading<spot = Spot> = readonly [
  spots: readonly spot[],
  across: Axis.Track,
  down: Axis.Track,
  isFixed: boolean,
]

/**
 * Returns the range of an axis with items. An axis with dates or with positions
 * follows them.
 */
const rangeOf: Ends.Ends = (scene, track) =>
  isMeasure(scene, track) && !track.scale.unit
    ? ends(scene, track)
    : dataOf(scene, track)

/**
 * Reads the place of each item. A mark at a fixed place has one item. `named`
 * holds the letters of the axes that have names without another scale. `isCell`
 * states that an item fills the space of a name.
 */
export function read(
  scene: Scene.Scene,
  options: Options,
  named = scene.isLevel ? 'y' : 'x',
  isCell = false,
): Reading {
  const { axis, data = scene.data, x, x1, x2, y, y1, y2 } = options
  const isFixed = ![x, x1, x2, y, y1, y2].some(
    (channel) => typeof channel === 'string',
  )
  scene.frame ??= upright
  const [across, down] = (['x', 'y'] as const).map((way) =>
    Entries.trackOf(
      scene,
      axis?.[way] ?? way,
      named.includes(way) ? Scale.band : measure,
    ),
  ) as [Axis.Track, Axis.Track]
  const spots = (isFixed ? [data[0] ?? {}] : data).flatMap((row) => {
    const level = pairOf(across, row, x, x1, x2)
    const upright = pairOf(down, row, y, y1, y2)
    return level && upright ? [{ row, x: level, y: upright }] : []
  })
  scene.itemCount = (scene.itemCount ?? 0) + spots.length
  if (scene.itemCount) scene.items = `with ${scene.itemCount} items`
  for (const [track, ends] of [
    [across, spots.map((spot) => spot.x)],
    [down, spots.map((spot) => spot.y)],
  ] as const) {
    track.points = [
      ...(track.points ?? []),
      ...ends.flat().filter(Number.isFinite),
    ]
    if (!track.scale.isBand) track.ends ??= rangeOf
  }
  scene.spots ??= []
  for (const { x, y } of spots) scene.spots.push([across, down, x, y, isCell])
  return [spots, across, down, isFixed]
}

/**
 * Reads a mark once for each step through its lists. Each item has the number
 * of its step.
 */
export function readLists(
  scene: Scene.Scene,
  options: Lists,
  named?: string,
  isCell?: boolean,
): Reading<readonly [spot: Spot, step: number]> {
  const lists = [[options.x].flat(), [options.y].flat()]
  const readAt = (step: number) => {
    const [x, y] = lists.map((list) => list[Math.min(step, list.length - 1)])
    return read(scene, { ...options, x, y }, named, isCell)
  }
  const [first, across, down, isFixed] = readAt(0)
  const spots = first.map((spot): readonly [Spot, number] => [spot, 0])
  const count = Math.max(...lists.map((list) => list.length))
  for (let step = 1; step < count; step++)
    for (const spot of readAt(step)[0]) spots.push([spot, step])
  return [spots, across, down, isFixed]
}

/** Returns the pixels of two ends. `start` and `length` belong to the plot. */
export function pixelsOf(
  track: Axis.Track,
  pair: Scene.Pair,
  start: number,
  length: number,
): Scene.Pair {
  const [from, to] = pair
  return Number.isFinite(from)
    ? [Track.px(track, from), Track.px(track, to)]
    : [start, start + length]
}

/**
 * Returns the part of an item inside the plot, or nothing. `more` holds the
 * pixels that the item reaches past its place on each axis.
 */
export function boxOf(
  scene: Scene.Scene,
  spot: Pick<Spot, 'x' | 'y'>,
  across: Axis.Track,
  down: Axis.Track,
  more: readonly number[] = [],
): Scene.Rect | undefined {
  const {
    plot: [left, top, wide, high],
  } = scene
  const { x, y } = spot
  const cut = (
    track: Axis.Track,
    pair: Scene.Pair,
    start: number,
    length: number,
    half = 0,
  ) => {
    const [a, b] = pixelsOf(track, pair, start, length)
    const near = Math.max(Math.min(a - half, b + half), start)
    return [
      near,
      Math.min(Math.max(a - half, b + half), start + length) - near,
    ] as const
  }
  const [near, width] = cut(across, x, left, wide, more[0])
  const [above, height] = cut(down, y, top, high, more[1])
  return width < 0 || height < 0 ? undefined : [near, above, width, height]
}

/**
 * Returns the two ends of an item on an axis, or nothing for a row without one
 * of them. An item without a channel reaches from edge to edge.
 */
function pairOf(
  track: Axis.Track,
  row: Chart.Row,
  one?: Channel,
  first = one,
  last = one,
): Scene.Pair | undefined {
  if (first === undefined) return [-Infinity, Infinity]
  const [from, to] = [first, last].map((channel) =>
    find(track, cellOf(row, channel)),
  )
  return from === undefined || to === undefined ? undefined : [from, to]
}

/** Returns what a channel means for a row: one of its cells, or a constant. */
export function cellOf(
  row: Chart.Row,
  channel: Channel | undefined,
): Chart.Value | undefined {
  if (typeof channel === 'string') return row[channel]
  return typeof channel === 'object' ? channel.value : channel
}

/** Returns the position of a value. A scale without a reader takes numbers. */
function find(track: Axis.Track, cell: unknown): number | undefined {
  if (track.scale.read) return track.scale.read(track, cell)
  return Number.isFinite(cell) ? (cell as number) : undefined
}
