/** @module An axis with the logarithms of its numbers. */
import { type Bend, raise, setEnds } from '../internal/bent.js'
import { dataOf } from '../internal/ends.js'
import * as Numbers from '../internal/numbers.js'
import type { Scale } from '../internal/types.js'
import { label, name, read } from './linear.js'

const view = /*#__PURE__*/ new DataView(/* @__PURE__ */ new ArrayBuffer(8))

/**
 * Returns the logarithm to the base 10. Engines disagree about the last digit of `Math.log10`, so
 * this function uses sums, products, and quotients alone. It has the steps of the core: the series
 * of the area tangent for a number near 1, and the logarithm of 2 for each time that it doubles.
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
  // The first digits lose nothing in a product, and the rest follows on its own.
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

function decadesOf(lo: number, hi: number) {
  return [Math.floor(log10(lo) + 1e-9), Math.ceil(log10(hi) - 1e-9)] as const
}

/** A value of zero has no logarithm. It lies far below every axis. */
const bend: Bend = (value) => (value > 0 ? log10(value) : -1e4)
const straighten: Bend = (value) =>
  value < 0 ? 1 / raise(10, -value) : raise(10, value)

/**
 * Places numbers by their ratio, so each power of ten takes the same space. It holds numbers above
 * zero alone, and bars and areas that start at zero have no place on it.
 */
export const log: Scale = {
  fit(track, scene) {
    const { ticks } = track
    const count = ticks ?? 4
    let [least, most] = dataOf(scene, track)
    if (least > most) track.points = [least, most] = [1, 2]
    // An own range changes the domain, and its other results are for a straight axis.
    track.ends?.(scene, track)
    track.ticks = ticks
    const start = track.domain?.[0] ?? least
    const hasZero = scene.sources.some(
      ([, own], i) => own === track && !track.free?.has(i),
    )
    if (hasZero)
      throw new RangeError('a log axis has no zero, use dots or a line')
    if (start <= 0) throw new RangeError('a log axis needs values above zero')
    if (least <= 0) least = start
    const [lowest, highest] = decadesOf(least, Math.max(most, least))
    Object.assign(track, { bend, straighten })
    setEnds(track, scene, [
      Numbers.power(lowest),
      Numbers.power(Math.max(highest, lowest + 1)),
    ])

    const { hi, lo } = track
    // No value lies in the domain. An axis far from all of them leaves the plot empty.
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
    track.labels = label(track, shown)
  },
  // The multiples of a long step hold zero.
  label: (track, values) =>
    label(
      track,
      values.filter((value) => value > 0),
    ),
  name,
  read,
}
