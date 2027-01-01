/**
 * @module Reads the marks that place items on two axes: cells, dots, rules, and
 * texts.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import * as Scale from '../Scale.js'
import type * as Scene from '../Scene.js'
import { dataOf, ends } from './ends.js'
import * as Entries from './entries.js'
import { isMeasure } from './scene.js'
import * as Track_ from './track.js'
import { upright } from './upright.js'
import { measure } from './values.js'

/** A field, a number, or a fixed name or date. */
export type Channel = number | string | { readonly value: number | string }

export type Options = {
  /** Other axes than `x` and `y`, such as `{ y: 'y2' }`. */
  readonly axis?: Entries.Options['axis'] | undefined
  /** Rows for this mark alone. */
  readonly data?: readonly Chart.Row[] | undefined
  readonly x?: Channel | undefined
  readonly x1?: Channel | undefined
  readonly x2?: Channel | undefined
  readonly y?: Channel | undefined
  readonly y1?: Channel | undefined
  readonly y2?: Channel | undefined
}

/**
 * The same places, and a list of fields that places one item for each of them.
 */
export type Lists = Omit<Options, 'x' | 'y'> & {
  readonly x?: Channel | readonly string[] | undefined
  readonly y?: Channel | readonly string[] | undefined
}

export type Spot = {
  readonly row: Chart.Row
  readonly x: Scene.Pair
  readonly y: Scene.Pair
}

/** The items of a mark, its two axes, and whether every place is a constant. */
export type Reading = readonly [
  spots: readonly Spot[],
  across: Axis.Track,
  down: Axis.Track,
  isFixed: boolean,
]

/**
 * Returns the range of an axis with items. An axis with dates or with positions
 * follows them.
 */
const rangeOf: Axis.Ends = (scene, track) =>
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
  const spots = (isFixed ? [data[0] ?? {}] : data).flatMap(
    (row): readonly Spot[] => {
      const endsOf = (
        track: Axis.Track,
        one?: Channel,
        first = one,
        last = one,
      ): Scene.Pair | undefined => {
        if (first === undefined) return [-Infinity, Infinity]
        const ends = [first, last].map((channel) => {
          if (typeof channel === 'string') return find(track, row[channel])
          return find(
            track,
            typeof channel === 'object' ? channel.value : channel,
          )
        })
        return ends.includes(undefined) ? undefined : (ends as [number, number])
      }
      const [level, upright] = [
        endsOf(across, x, x1, x2),
        endsOf(down, y, y1, y2),
      ]
      return level && upright ? [{ row, x: level, y: upright }] : []
    },
  )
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
 * Reads a mark once for each step through its lists, and calls `add` with the
 * items of a step.
 */
export function readLists(
  scene: Scene.Scene,
  options: Lists,
  add: (spots: readonly Spot[], step: number) => void,
  named?: string,
  isCell?: boolean,
): Reading {
  const { x, y } = options
  const lists = [[x].flat(), [y].flat()] as const
  let reading!: Reading
  for (
    let step = 0;
    step < Math.max(...lists.map((list) => list.length));
    step++
  ) {
    const [x, y] = lists.map((list) => list[Math.min(step, list.length - 1)])
    reading = read(scene, { ...options, x, y }, named, isCell)
    add(reading[0], step)
  }
  return reading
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
    ? [Track_.px(track, from), Track_.px(track, to)]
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

/** Returns the position of a value. A scale without a reader takes numbers. */
function find(track: Axis.Track, cell: unknown): number | undefined {
  if (track.scale.read) return track.scale.read(track, cell)
  return Number.isFinite(cell) ? (cell as number) : undefined
}
