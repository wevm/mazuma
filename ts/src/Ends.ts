/** @module Where an axis starts and ends. */
import type * as Axis from './Axis.js'
import type * as Scene from './Scene.js'
import { dataOf, ends } from './internal/ends.js'
import { isMeasure } from './internal/scene.js'

/** Returns the range of an axis, before its ends take round values. */
export type Ends = (
  scene: Scene.Scene,
  track: Axis.Track,
) => readonly [least: number, most: number]

/**
 * Lets the axis follow the data, also below bars.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Ends, Marks } from 'mazuma'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ y: { ends: Ends.free } }),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @param scene - The chart on its way to a picture.
 * @param track - The axis with its data.
 * @returns The range, before its ends take round values.
 */
export function free(
  scene: Scene.Scene,
  track: Axis.Track,
): readonly [least: number, most: number] {
  return ends(scene, track, false)
}

/**
 * Lets the axis start at zero, also below a line.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Ends, Marks } from 'mazuma'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ y: { ends: Ends.fromZero } }),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.line({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @param scene - The chart on its way to a picture.
 * @param track - The axis with its data.
 * @returns The range, before its ends take round values.
 */
export function fromZero(
  scene: Scene.Scene,
  track: Axis.Track,
): readonly [least: number, most: number] {
  return ends(scene, track, true)
}

/**
 * Changes one end or both ends of the data, and keeps them without rounding.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Ends, Marks } from 'mazuma'
 *
 * // Leave a tenth of the largest value free above the line.
 * Chart.toSvg({
 *   axes: Axes.create({
 *     y: { ends: Ends.stretch(null, (most) => most * 1.1) },
 *   }),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.line({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @param low - Returns the first end from the smallest value. `null` leaves it
 * to the axis.
 * @param high - Returns the last end from the largest value. `null` leaves it
 * to the axis.
 * @param next - What decides the other ends, such as `Ends.free`.
 * @returns A range for `ends` of an axis.
 */
export function stretch(
  low: ((least: number) => number) | null,
  high: ((most: number) => number) | null,
  next?: Ends,
): Ends {
  return (scene, track) => {
    let [least, most] = dataOf(scene, track)
    if (least > most) [least, most] = [0, track.scale.unit ?? 1]
    const own = [low?.(least), high?.(most)]
    const [lo = own[0], hi = own[1]] = track.domain ?? []
    track.domain = [lo ?? own[0] ?? null, hi ?? own[1] ?? null]
    // An axis with positions alone follows them, and it needs no zero.
    return (next ?? (isMeasure(scene, track) ? ends : dataOf))(scene, track)
  }
}
