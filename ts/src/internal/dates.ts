/** @module Dates in UTC, as milliseconds since 1970. */

export const day = 864e5

/** Returns the first moment of a month. `month` counts from the start of year 0. */
function monthAt(month: number): number {
  const at = new Date(0)
  return at.setUTCFullYear(0, month, 1)
}

/** Cuts a time to a whole second. Fractions of doubles can lie just below one. */
export const whole = (time: number): Date => new Date(Math.floor(time / 1000 + 1e-6) * 1000)

/**
 * Reads `2026-12-30`, or `2026-12-30T10:15:00Z` with an optional zone such as `+11:00`. The time
 * may omit its seconds, and a space may replace the `T`. A time without a zone is in UTC.
 */
export function parse(text: string): number | undefined {
  const found =
    /^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d)(:\d\d)?(\.\d*)?(Z|[+-]\d\d:\d\d)?)?$/.exec(text)
  if (!found) return undefined
  const [, date, time = '00:00', seconds = ':00', fraction = '.', zone = 'Z'] = found
  const local = `${date}T${time}${seconds}`
  // A browser moves a day such as February 30 to the next month, or refuses it.
  const at = Date.parse(`${local}Z`)
  if (isNaN(at) || !new Date(at).toISOString().startsWith(local)) return undefined
  return Date.parse(local + `${fraction}000`.slice(0, 4) + zone)
}

const monthOf = (at: Date) => 'JanFebMarAprMayJunJulAugSepOctNovDec'.substr(at.getUTCMonth() * 3, 3)

/** Names a moment, such as `Dec 30, 2026`. A time of the day follows when it is not midnight. */
export function nameOf(time: number): string {
  const at = whole(time)
  const clock = time % day ? `, ${at.toISOString().slice(11, 16)}` : ''
  return `${monthOf(at)} ${at.getUTCDate()}, ${at.getUTCFullYear()}${clock}`
}

/** The steps between two ticks: seconds, and then days and months with their usual days. */
const clocks = [1, 5, 15, 30, 60, 300, 900, 1800, 3600, 10800, 21600, 43200]
const days = [[1, 1], [2, 2], [7, 7], [14, 15]] as const
const months = [
  [1, 30], [3, 91], [6, 182], [12, 365], [24, 730], [60, 1826], [120, 3652], [240, 7305],
  [600, 18262], [1200, 36524], [12000, 365242],
] as const

/** Returns round moments in a range, with about `count` of them, and never closer than `least`. */
export function ticks(lo: number, hi: number, count: number, least: number): readonly number[] {
  const steps = [
    ...clocks.map((seconds) => [0, seconds * 1000, seconds * 1000] as const),
    ...days.map(([size, length]) => [1, size, length * day] as const),
    ...months.map(([size, length]) => [2, size, length * day] as const),
  ]
  const wanted = (hi - lo) / count
  // The step whose length is closest to the wanted one, as a ratio, wins.
  const far = (length: number) => Math.max(length / wanted, wanted / length)
  const [unit, size] = steps.reduceRight((best, step) =>
    step[2] >= least * 0.99 && far(step[2]) <= far(best[2]) ? step : best,
  )
  const at = whole(lo)
  const month = at.getUTCFullYear() * 12 + at.getUTCMonth()
  const length = unit ? day : size
  const first = unit > 1 ? Math.floor(month / size) : Math.ceil(lo / length - 1e-9)
  const found: number[] = []
  for (let i = first; found.length < 1000; i++) {
    const time = unit > 1 ? monthAt(i * size) : i * length
    if (time > hi) break
    // Days start again with each month: 1, 8, 15, and 22. A tick near the next month stays out,
    // except in a range of one month.
    const date = new Date(time).getUTCDate()
    const isNearEnd = (size > 2 && hi - lo > 45 * day && date > 28) || (size > 7 && date > 15)
    if (time >= lo && (unit !== 1 || !((date - 1) % size || isNearEnd))) found.push(time)
  }
  return found
}

/** Names ticks. A name leaves out what the tick before it already states. */
export function labels(times: readonly number[]): readonly string[] {
  const step = times[1] === undefined ? day : times[1] - times[0]!
  let last: Date | undefined
  return times.map((time) => {
    const at = whole(time)
    const isNewYear = at.getUTCFullYear() !== last?.getUTCFullYear()
    const isNewMonth = isNewYear || at.getUTCMonth() !== last?.getUTCMonth()
    const isNewDay = last && at.getUTCDate() !== last.getUTCDate()
    const isLater = !!last
    last = at
    if (step >= 360 * day || (step >= 28 * day && isNewYear && isLater))
      return `${at.getUTCFullYear()}`
    if (step >= 28 * day) return monthOf(at)
    if (step >= day && !isNewMonth) return `${at.getUTCDate()}`
    if (step >= day || isNewDay) return `${monthOf(at)} ${at.getUTCDate()}`
    return at.toISOString().slice(11, step < 6e4 ? 19 : 16)
  })
}
