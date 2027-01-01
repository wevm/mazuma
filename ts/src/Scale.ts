/**
 * @module How an axis reads its values, and how a number becomes a color or a
 * size.
 */
import type * as Axis from './Axis.js'
import type * as Chart from './Chart.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import { raise, setEnds } from './internal/bent.js'
import type { Bend } from './internal/bent.js'
import * as Dates from './internal/dates.js'
import {
  dataOf,
  ends,
  isLevel,
  rangeOf,
  stepsOf,
  widen,
} from './internal/ends.js'
import * as Numbers from './internal/numbers.js'
import { mix } from './internal/paint.js'
import { placesOf } from './internal/places.js'
import { gapOf, isMeasure, positionsOf } from './internal/scene.js'
import * as Track from './internal/track.js'
import * as Values from './internal/values.js'

/**
 * The colors of the items of a mark, from the smallest number to the largest
 * one.
 */
export type Shades = {
  /** The smallest and the largest number. */
  readonly ends: readonly [least: number, most: number]
  /** The field with the numbers. It names the series. */
  readonly field: string
  /** Returns the color at a share of the scale, from 0 to 1. */
  readonly paint: (
    scene: Scene.Scene,
    paint: Theme.Paint,
    share: number,
  ) => Theme.Paint
  /** Returns the share of a row, or nothing for a row without a number. */
  readonly shareOf: (row: Chart.Row) => number | undefined
}

/** Colors each item by its number, such as `Scale.color('calls')`. */
export type Color = (rows: readonly Chart.Row[]) => Shades

/**
 * Finds the diameter of each dot in pixels, such as `Scale.size('votes')`. It
 * also names the number behind the diameter for a tooltip.
 */
export type Size = (
  items: readonly Scene.Entry[],
) => (item: Scene.Entry) => number

/** How an axis reads its values, and where it writes them. */
export type Scale = {
  /** Decides the ends of the axis, and its labels. */
  readonly fit: (track: Axis.Track, scene: Scene.Scene) => void
  /**
   * Whether the axis names its positions. Names read down, and numbers grow up.
   */
  readonly isBand?: boolean | undefined
  /** The length of an axis without data. @default 1 */
  readonly unit?: number | undefined
  /** Returns the labels of other values than the ones that `fit` chose. */
  readonly label?:
    | ((track: Axis.Track, values: readonly number[]) => Axis.Track['labels'])
    | undefined
  /** Returns the words for a position. */
  readonly name: (track: Axis.Track, at: number) => string
  /** The scale that this one checks or changes. */
  readonly origin?: Scale | undefined
  /** Returns the position of a cell, or `undefined` for a cell without one. */
  readonly read: (track: Axis.Track, cell: unknown) => number | undefined
}

/**
 * Colors cells and dots by the numbers of a field. The smallest number is
 * almost as pale as the card, and the largest one has the whole color of the
 * series. A row without a number is gray.
 *
 * @example
 * ```ts
 * import { Axes, Cell, Chart, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create(),
 *   data: [
 *     { calls: 48, day: 'Mon', hour: '8:00' },
 *     { calls: 61, day: 'Mon', hour: '9:00' },
 *   ],
 *   marks: [Cell.create({ fill: Scale.color('calls'), x: 'hour', y: 'day' })],
 * })
 * ```
 *
 * @param field - The field with the numbers.
 * @returns A color for `fill` of a cell or of a dot.
 */
export function color(field: string): Color {
  return (rows) => {
    const numbers = rows
      .map((row) => row[field])
      .filter(Number.isFinite) as number[]
    const ends = rangeOf(numbers)
    const [least, most] = ends
    return {
      ends,
      field,
      paint({ theme: { background } }, [light, dark], share) {
        const strength = 0.12 + Numbers.clamp(share, 0, 1) * 0.88
        return [
          mix(background[0], light, strength),
          mix(background[1], dark, strength),
        ]
      },
      shareOf({ [field]: value }) {
        if (!Number.isFinite(value)) return undefined
        return most > least ? ((value as number) - least) / (most - least) : 1
      },
    }
  }
}

/**
 * Gives each name the same space, in the order of the data. Dates and numbers
 * are names here too. The base axis of a mark has this scale without a choice.
 *
 * @example
 * ```ts
 * import { Chart, Line, Scale } from '@wevm/sanguine'
 *
 * // The years are names, so they have equal distances.
 * Chart.toSvg({
 *   axes: { x: { scale: Scale.band } },
 *   data: [
 *     { members: 120, year: 2019 },
 *     { members: 340, year: 2024 },
 *     { members: 410, year: 2026 },
 *   ],
 *   marks: [Line.create({ x: 'year', y: 'members' })],
 * })
 * ```
 */
export const band: Scale = {
  fit(track) {
    track.labels = [...track.names]
    // Lines start at the edge of the plot. Every other mark needs space around
    // its name.
    const half = track.pad && track.labels[1] ? 0 : 0.5
    track.lo = -half
    track.hi = Math.max(track.labels.length - 1, 0) + half
  },
  isBand: true,
  // A mark on another axis can have a position without a name here.
  name: (track, at) => track.labels[at | 0]?.[0] ?? '',
  read: (track, cell) => Track.place(track.names, Numbers.text(cell)),
}

/**
 * Places numbers by their distance. The ends take round values only on an axis
 * that measures.
 *
 * @example
 * ```ts
 * import { Chart, Line, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: { x: { scale: Scale.linear } },
 *   data: [
 *     { members: 120, year: 2019 },
 *     { members: 340, year: 2024 },
 *     { members: 410, year: 2026 },
 *   ],
 *   marks: [Line.create({ x: 'year', y: 'members' })],
 * })
 * ```
 */
export const linear: Scale = {
  fit(track, scene) {
    if (isMeasure(scene, track)) {
      track.ends ??= ends
      return Values.measure.fit(track, scene)
    }
    const positions = positionsOf(scene, track)
    // An own range can set the domain, so it comes first.
    const range =
      track.ends?.(scene, track) ??
      rangeOf([...positions, ...(track.points ?? [])])
    const { domain } = track
    const [lo, hi] = widen(range)
    track.band = gapOf(positions) ?? 1
    const half = track.pad === 0 ? track.band / 2 : 0
    track.lo = domain?.[0] ?? lo - half
    track.hi = domain?.[1] ?? hi + half
    // Whole numbers that look like years have no comma.
    const isYears =
      track.lo >= 1500 &&
      track.hi <= 2200 &&
      positions.every((at) => at % 1 === 0)
    track.isYears = isYears && positions.length > 0
    const ticks =
      track.ticks ?? (isLevel(scene, track) ? stepsOf(scene.width) : 3)
    const format = track.format ?? (track.isYears ? Numbers.text : undefined)
    Values.label(Object.assign(track, { ticks }), format)
  },
  label: labelsOf,
  name: nameOf,
  read: readNumber,
}

const view = /*#__PURE__*/ new DataView(/*#__PURE__*/ new ArrayBuffer(8))

/** A value of zero has no logarithm. It lies far below every axis. */
const bend: Bend = (value) => (value > 0 ? log10(value) : -1e4)
const straighten: Bend = (value) =>
  value < 0 ? 1 / raise(10, -value) : raise(10, value)

/**
 * Places numbers by their ratio, so each power of ten takes the same space. It
 * holds numbers above zero alone. Bars and areas that start at zero have no
 * place on it, and `Field.range` gives them another start.
 *
 * @example
 * ```ts
 * import { Chart, Line, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: { y: { scale: Scale.log } },
 *   data: [
 *     { users: 90, week: 'W1' },
 *     { users: 1200, week: 'W2' },
 *     { users: 15000, week: 'W3' },
 *   ],
 *   marks: [Line.create({ x: 'week', y: 'users' })],
 * })
 * ```
 */
export const log: Scale = {
  fit(track, scene) {
    const { ticks } = track
    const count = ticks ?? 4
    let [least, most] = dataOf(scene, track)
    if (least > most) track.points = [least, most] = [1, 2]
    // An own range changes the domain, and its other results are for a straight
    // axis.
    track.ends?.(scene, track)
    track.ticks = ticks
    const start = track.domain?.[0] ?? least
    const hasZero = scene.sources.some(
      ([, own], i) => own === track && !track.free?.has(i),
    )
    if (hasZero || start <= 0) throw new LogRangeError({ hasZero, start })
    if (least <= 0) least = start
    const [lowest, highest] = decadesOf(least, Math.max(most, least))
    Object.assign(track, { bend, straighten })
    setEnds(track, scene, [
      Numbers.power(lowest),
      Numbers.power(Math.max(highest, lowest + 1)),
    ])

    const { hi, lo } = track
    // No value lies in the domain. An axis far from all of them leaves the plot
    // empty.
    if (!(lo < hi))
      return void Object.assign(track, { hi: 2e30, labels: [], lo: 1e30 })
    const [first, last] = decadesOf(lo, hi)
    const decades = last - first
    const step = Math.max(Math.floor((decades + count) / (count + 1)), 1)
    const values: number[] = []
    for (let exponent = first; exponent <= last; exponent += step)
      // Few powers of ten leave space for 2 and 5 between them.
      for (const factor of decades > 2 ? [1] : [1, 2, 5])
        values.push(factor * Numbers.power(exponent))
    const shown = values.filter(
      (value) => value >= lo * (1 - 1e-9) && value <= hi * (1 + 1e-9),
    )
    track.labels = labelsOf(track, shown)
  },
  // The multiples of a long step hold zero.
  label: (track, values) =>
    labelsOf(
      track,
      values.filter((value) => value > 0),
    ),
  name: nameOf,
  read: readNumber,
}

/**
 * Places numbers by the distance of their powers. An exponent below 1 gives
 * small values more space.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: { y: { scale: Scale.power(0.5) } },
 *   data: [
 *     { country: 'Norway', people: 5 },
 *     { country: 'Brazil', people: 212 },
 *   ],
 *   marks: [Bar.create({ x: 'country', y: 'people' })],
 * })
 * ```
 *
 * @param exponent - The power, from 0.01 to 10. Without it, the axis has square
 * roots.
 * @returns A scale for `scale` of an axis.
 */
export function power(exponent = 0.5): Scale {
  const to =
    (exponent: number): Bend =>
    (value) =>
      Math.sign(value) * raise(Math.abs(value), exponent)
  return {
    ...linear,
    fit(track, scene) {
      Object.assign(track, { bend: to(exponent), straighten: to(1 / exponent) })
      if (isMeasure(scene, track)) return linear.fit(track, scene)
      const range = widen((track.ends ?? dataOf)(scene, track))
      setEnds(track, scene, range)
      const { band = 1, hi, lo } = track
      // The labels are the ones of an axis with these two ends.
      linear.fit(Object.assign(track, { domain: [lo, hi] }), scene)
      track.band = band
    },
  }
}

/**
 * Places dates such as `2026-12-30` by their distance, and also a `Date`. A
 * number counts milliseconds since 1970.
 *
 * @example
 * ```ts
 * import { Chart, Line, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: { x: { scale: Scale.time } },
 *   data: [
 *     { day: '2026-12-01', visits: 1204 },
 *     { day: '2026-12-02', visits: 1377 },
 *     { day: '2026-12-30', visits: 1291 },
 *   ],
 *   marks: [Line.create({ x: 'day', y: 'visits' })],
 * })
 * ```
 */
export const time: Scale = {
  fit(track, scene) {
    // Lines ask for the zero of numbers, and the zero of a time is a day in
    // 1970.
    const read = track.ends === ends ? dataOf : (track.ends ?? dataOf)
    let [lo, hi] = read(scene, track)
    // An own range can set the domain, so it comes first.
    const {
      domain,
      ticks = Numbers.clamp(Math.floor(scene.width / 100), 2, 8),
    } = track
    if (lo > hi) [lo, hi] = [0, Dates.day]
    const band = (track.band = gapOf(positionsOf(scene, track)) ?? Dates.day)
    const hasBars = track.pad === 0 && !isMeasure(scene, track)
    let half = hasBars ? band / 2 : 0
    // A single moment has a day around it.
    if (!hasBars && lo === hi) half = Dates.day / 2
    lo = track.lo = domain?.[0] ?? lo - half
    hi = track.hi = domain?.[1] ?? hi + half
    // Labels between two values of the data would name times that the chart
    // does not show.
    let times = Dates.ticks(lo, hi, ticks, band)
    if (!times.length) times = Dates.ticks(lo, hi, ticks, 0)
    track.labels = datesOf(track, times)
  },
  label: datesOf,
  name: (_, at) => Dates.nameOf(at),
  read(_, cell) {
    if (typeof cell === 'string') return Dates.parse(cell)
    if (cell instanceof Date) cell = Number(cell)
    return Number.isFinite(cell) ? (cell as number) : undefined
  },
  unit: Dates.day,
}

/**
 * Finds the size of each dot from the numbers of a field. The area grows with
 * the number, because readers compare areas. A row without a number counts as
 * 0.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Dot, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { scale: Scale.linear } }),
 *   data: [
 *     { price: 45, votes: 78, weight: 84 },
 *     { price: 48, votes: 145, weight: 57 },
 *   ],
 *   marks: [
 *     Dot.create({ size: Scale.size('votes'), x: 'weight', y: 'price' }),
 *   ],
 * })
 * ```
 *
 * @param field - The field with the numbers.
 * @param range - The diameters of the smallest and of the largest number in
 * pixels.
 * @returns A size for `size` of a dot.
 */
export function size(
  field: string,
  range: readonly [small: number, large: number] = [6, 40],
): Size {
  const [small, large] = range
  return (items) => {
    for (const item of items) {
      const [x, y] = item.fields ?? ['', '']
      item.fields = [x, y, field]
      item.size = (item.row[field] ?? 0) as number
    }
    const [least, most] = rangeOf(items.map(({ size = 0 }) => size))
    return ({ size = 0 }) => {
      const share = most > least ? (size - least) / (most - least) : 1
      return Math.sqrt(small * small + (large * large - small * small) * share)
    }
  }
}

/** Writes the labels of numbers, for every scale that places numbers. */
function labelsOf(
  track: Axis.Track,
  values: readonly number[],
): Axis.Track['labels'] {
  const { format = track.isYears ? Numbers.text : Numbers.plain } = track
  return values.map((value) => [format(value, placesOf(value), true), value])
}

/** Names a position by its number. */
function nameOf(_: Axis.Track, at: number): string {
  return Numbers.text(at)
}

/** Reads a cell with a number. Another cell has no position. */
function readNumber(_: Axis.Track, cell: unknown): number | undefined {
  return Number.isFinite(cell) ? (cell as number) : undefined
}

/**
 * Returns the logarithm to the base 10. Engines disagree about the last digit
 * of `Math.log10`, so this function uses sums, products, and quotients alone.
 * It has the steps of the core: the series of the area tangent for a number
 * near 1, and the logarithm of 2 for each time that it doubles.
 */
function log10(value: number): number {
  let twos = 0
  for (; value > Math.SQRT2; twos++) value /= 2
  for (; value <= Math.SQRT1_2; twos--) value *= 2
  const over = value - 1
  const half = 0.5 * over * over
  const s = over / (value + 1)
  const z = s * s
  const pair = (odd: number) => 1 / odd + z * (1 / (odd + 2))
  const far = pair(11) + z * z * pair(15) + z * z * (z * z) * pair(19)
  const series = pair(3) + z * z * pair(7) + z * z * (z * z) * far
  // The first digits lose nothing in a product, and the rest follows on its
  // own.
  view.setFloat64(0, over - half)
  view.setInt32(4, 0)
  const high = view.getFloat64(0)
  const low = over - high - half + s * (half + 2 * z * series)
  const [whole, part] = [twos * 0.30102999566361177, high * 0.4342944818781689]
  const rest =
    twos * 3.694239077158931e-13 +
    (low + high) * 2.5082946711645275e-11 +
    low * 0.4342944818781689
  const sum = whole + part
  return rest + (whole - sum + part) + sum
}

/** Returns the powers of ten around a range. */
function decadesOf(lo: number, hi: number) {
  return [Math.floor(log10(lo) + 1e-9), Math.ceil(log10(hi) - 1e-9)] as const
}

/** Names dates. A name leaves out what the one before it already states. */
function datesOf(
  track: Axis.Track,
  times: readonly number[],
): Axis.Track['labels'] {
  const names = Dates.labels(times)
  return times.map((time, i) => [track.format?.(time) ?? names[i] ?? '', time])
}

/**
 * The values of an axis with the scale `log` reach zero, or go below it.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Scale } from '@wevm/sanguine'
 *
 * try {
 *   Chart.toSvg({
 *     axes: { y: { scale: Scale.log } },
 *     data: [{ users: 90, week: 'W1' }],
 *     marks: [Bar.create({ x: 'week', y: 'users' })],
 *   })
 * } catch (error) {
 *   if (error instanceof Scale.LogRangeError) console.log(error.message)
 * }
 * // a log axis has no zero, use dots or a line
 * ```
 */
export class LogRangeError extends Error {
  override readonly name = 'Scale.LogRangeError'
  /** Whether bars or areas start at zero. */
  readonly hasZero: boolean
  /** The first end of the axis. */
  readonly start: number
  constructor(options: LogRangeError.Options) {
    const { hasZero, start } = options
    super(
      hasZero
        ? 'a log axis has no zero, use dots or a line'
        : 'a log axis needs values above zero',
    )
    this.hasZero = hasZero
    this.start = start
  }
}

export declare namespace LogRangeError {
  type Options = {
    /** Whether bars or areas start at zero. */
    readonly hasZero: boolean
    /** The first end of the axis. */
    readonly start: number
  }
}
