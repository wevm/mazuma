/** @module The visible part of an axis, as shares of its full range. */
import * as Scale from '../scale.js'
import type { Zoomed } from './client.js'
import type * as Core from './core.js'
import type { Data } from './data.js'
import { clamp } from './dom.js'

/** The two ends of an axis. A share of 0 is its first position, and a share of 1 is its last. */
export type Ends = readonly [from: number, to: number]

/** An axis that zooms. */
export type Axis = {
  /** The place of the axis in the data. */
  readonly at: number
  /** The direction, as a key of a range. */
  readonly key: 'x' | 'y'
  /** The shortest range, as a share. */
  readonly least: number
  /** The part of the plot that the positions fill. Bars need half of a position at each end. */
  readonly room: number
  /** The number of names on a category axis, or 0. */
  readonly rows: number
  /** Turns a value into its share. */
  readonly scale: Scale.Scale
}

/** A smaller distance than this one is a mistake of rounding. */
const slack = 1e-9

export const isFull = ([from, to]: Ends) => from <= slack && to >= 1 - slack

/** Returns whether two lists of ranges show the same part of the data. */
export const isSame = (a: readonly Ends[], b: readonly Ends[]) =>
  a.every((ends, i) => ends.every((at, k) => Math.abs(at - b[i]![k]!) < slack))

/** Reads the axes that zoom, and their ranges. An axis with one position has no range. */
export function read(data: Data) {
  const found = (data.zoom?.axes ?? []).filter(([, first, last]) => last > first)
  const axes = found.map(([at, first, last, from, , least]): Axis => {
    const { domain, exponent, name, names, type } = data.axes[at]!
    const span = last - first
    const pad = names ? from - domain[0] : 0
    const scale = Scale.create({
      domain: [first, last],
      ...(exponent && { exponent }),
      name,
      range: [0, 1],
      ticks: [],
      type: names ? 'linear' : type,
    })
    return {
      at,
      key: name[0] as 'x' | 'y',
      least: Math.min(least / span, 1),
      room: span / (span + pad * 2),
      rows: names?.length ?? 0,
      scale,
    }
  })
  const ends = found.map(([, , , ...values], i) => toShares(axes[i]!, values))
  return { axes, ends }
}

/** Keeps a range inside the data, and at least as long as the shortest one. */
export function fit({ least }: Axis, [from, to]: Ends): Ends {
  const span = clamp(to - from, least, 1)
  const start = clamp((from + to - span) / 2, 0, 1 - span)
  return [start, start + span]
}

/** Returns the ends of the plot. A bar at an end needs more space than its position. */
export function toPlot({ room }: Axis, [from, to]: Ends): Ends {
  return [from * room, to * room + 1 - room]
}

/** Returns the range between two places of the plot. */
export function fromPlot(axis: Axis, [from, to]: Ends): Ends {
  const { room } = axis
  return fit(axis, [from / room, (to - 1 + room) / room])
}

/** Returns the values at the ends of a range. */
export const toValues = ({ scale }: Axis, [from, to]: Ends) =>
  [Number(scale.invert(from)), Number(scale.invert(to))] as const

/** Returns the shares of two values. */
export const toShares = ({ scale }: Axis, [from, to]: readonly number[]): Ends => [
  scale.px(from!)!,
  scale.px(to!)!,
]

/** Writes the ranges for the core. An open end follows the data when rows arrive. */
export function write(axes: readonly Axis[], ends: readonly Ends[]): Core.View {
  const parts = axes.map((axis, i) => {
    const [from, to] = ends[i]!
    const [first, last] = toValues(axis, [from, to])
    return [
      axis.key,
      [from > slack ? first : Number.NaN, to < 1 - slack ? last : Number.NaN],
    ] as const
  })
  return Object.fromEntries(parts)
}

/** Describes the ranges for an application. */
export function describe(axes: readonly Axis[], ends: readonly Ends[], isStepped: boolean) {
  const parts = axes.map((axis, i) => {
    const values = toValues(axis, ends[i]!)
    return [axis.key, axis.rows && isStepped ? values.map(Math.round) : values]
  })
  return Object.fromEntries(parts) as Pick<Zoomed, 'x' | 'y'>
}

/**
 * Reads a range from an application: values, dates, names, or open ends. An axis that the range
 * leaves out keeps the one in `now`.
 */
export function parse(
  data: Data,
  axes: readonly Axis[],
  now: readonly Ends[],
  range: unknown,
): readonly Ends[] {
  const all = Array.isArray(range) ? { [axes[0]?.key ?? '']: range } : range
  return axes.map((axis, i): Ends => {
    if (!all) return [0, 1]
    const own = (all as Record<string, readonly unknown[] | undefined>)[axis.key]
    if (!own) return now[i]!
    const { names } = data.axes[axis.at]!
    const [from, to] = own.map((value, end) => {
      const known = names && typeof value === 'string' ? names.indexOf(value) : value
      const share = known === null || known === -1 ? Number.NaN : axis.scale.px(known as number)
      return share === undefined || Number.isNaN(share) ? end : share
    }) as [number, number]
    const [low, high] = [Math.min(from, to), Math.max(from, to)]
    // A range beside the data changes nothing.
    if (high < 0 || low > 1) return [0, 1]
    const ends: Ends = [Math.max(low, 0), Math.min(high, 1)]
    return ends[1] - ends[0] < axis.least ? fit(axis, ends) : ends
  })
}
