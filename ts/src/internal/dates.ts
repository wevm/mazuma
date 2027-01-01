/** @module Dates in UTC, as milliseconds since 1970. */

export const day = 864e5

/**
 * Cuts a time to a whole second. Fractions of doubles can lie just below one.
 */
export function whole(time: number): Date {
  return new Date(Math.floor(time / 1000 + 1e-6) * 1000)
}

/**
 * Reads `2026-12-30`, or `2026-12-30T10:15:00Z` with an optional zone such as
 * `+11:00`. The time may omit its seconds, and a space may replace the `T`. A
 * time without a zone is in UTC.
 */
export function parse(text: string): number | undefined {
  const found =
    /^((?!0000)\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d)(:\d\d)?(\.\d*)?(Z|[+-]\d\d:\d\d)?)?$/.exec(
      text,
    )
  if (!found) return undefined
  const [
    ,
    date = '',
    time = '00:00',
    seconds = ':00',
    fraction = '.',
    zone = 'Z',
  ] = found
  const local = `${date}T${time}${seconds}`
  const at = Date.parse(`${local}Z`)
  // A browser moves a day such as February 30 to the next month, or refuses it.
  if (new Date(at).getUTCDate() !== Number(date.slice(8))) return undefined
  if (zone === 'Z' && fraction === '.') return at
  return Date.parse(local + `${fraction}000`.slice(0, 4) + zone)
}

/**
 * Names a moment, such as `Dec 30, 2026`. A time of the day follows when it is
 * not midnight.
 */
export function nameOf(time: number): string {
  const at = whole(time)
  const clock = time % day ? `, ${at.toISOString().slice(11, 16)}` : ''
  return `${dayOf(at)}, ${at.getUTCFullYear()}${clock}`
}

/**
 * Returns round moments in a range, with about `count` of them, and never
 * closer than `least`.
 */
export function ticks(
  lo: number,
  hi: number,
  count: number,
  least: number,
): readonly number[] {
  // The kind of each step, its size, and its usual length: seconds, days, and
  // then months.
  const steps = [
    ...[1, 5, 15, 30, 60, 300, 900, 1800, 3600, 10800, 21600, 43200].map(
      (size) => [0, size * 1000, size * 1000] as const,
    ),
    // The days start again with each month, so the last step of 14 days is a
    // longer one.
    ...[1, 2, 7, 14].map(
      (size) => [1, size, (size > 7 ? 15 : size) * day] as const,
    ),
    ...[1, 3, 6, 12, 24, 60, 120, 240, 600, 1200, 12000].map(
      (size) => [2, size, Math.floor(size * 30.4375) * day] as const,
    ),
  ]
  const wanted = (hi - lo) / count
  // The step whose length is closest to the wanted one, as a ratio, wins.
  const far = (length: number) => Math.max(length / wanted, wanted / length)
  const [kind, size] = steps.reduceRight((best, step) =>
    step[2] >= least * 0.99 && far(step[2]) <= far(best[2]) ? step : best,
  )
  const at = whole(lo)
  const month = at.getUTCFullYear() * 12 + at.getUTCMonth()
  const length = kind ? day : size
  const first =
    kind > 1 ? Math.floor(month / size) : Math.ceil(lo / length - 1e-9)
  const found: number[] = []
  for (let i = first; found.length < 1000; i++) {
    // The months count from the start of year 0.
    const time = kind > 1 ? Date.UTC(1970, i * size - 1970 * 12) : i * length
    if (time > hi) break
    // Days start again with each month: 1, 8, 15, and 22. A tick near the next
    // month stays out, except in a range of one month.
    const date = new Date(time).getUTCDate()
    const isNearEnd =
      (size > 2 && hi - lo > 45 * day && date > 28) || (size > 7 && date > 15)
    if (time >= lo && (kind !== 1 || !((date - 1) % size || isNearEnd)))
      found.push(time)
  }
  return found
}

/** Names ticks. A name leaves out what the tick before it already states. */
export function labels(times: readonly number[]): readonly string[] {
  const [first = 0, second = first + day] = times
  const step = second - first
  return times.map((time, i) => {
    const at = whole(time)
    const text = at.toISOString()
    const last = times[i - 1]
    /**
     * Returns whether the start of the text differs: its year, its month, or
     * its day.
     */
    const isNew = (length: number) =>
      last === undefined ||
      !whole(last).toISOString().startsWith(text.slice(0, length))
    if (step >= 360 * day || (step >= 28 * day && i && isNew(4)))
      return `${at.getUTCFullYear()}`
    if (step >= 28 * day) return monthOf(at)
    if (step >= day && !isNew(7)) return `${at.getUTCDate()}`
    if (step >= day || (i && isNew(10))) return dayOf(at)
    return text.slice(11, step < 6e4 ? 19 : 16)
  })
}

/** The standard fixes this text, such as `Wed, 30 Dec 2026 10:15:00 GMT`. */
function monthOf(at: Date) {
  return at.toUTCString().slice(8, 11)
}

function dayOf(at: Date) {
  return `${monthOf(at)} ${at.getUTCDate()}`
}
