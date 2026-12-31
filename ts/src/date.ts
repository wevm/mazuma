/** @module Patterns for dates. */
import { whole } from './internal/dates.js'
import type { Format } from './internal/numbers.js'

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const weekdays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

function two(value: number) {
  return `${value}`.padStart(2, '0')
}

/** The codes of a pattern, as in `strftime`. */
const codes: Readonly<Record<string, (at: Date) => number | string>> = {
  '%': () => '%',
  A: (at) => weekdays[at.getUTCDay()]!,
  B: (at) => months[at.getUTCMonth()]!,
  H: (at) => two(at.getUTCHours()),
  M: (at) => two(at.getUTCMinutes()),
  S: (at) => two(at.getUTCSeconds()),
  Y: (at) => at.getUTCFullYear(),
  a: (at) => weekdays[at.getUTCDay()]!.slice(0, 3),
  b: (at) => months[at.getUTCMonth()]!.slice(0, 3),
  d: (at) => two(at.getUTCDate()),
  e: (at) => at.getUTCDate(),
  m: (at) => two(at.getUTCMonth() + 1),
  y: (at) => two(at.getUTCFullYear() % 100),
}

/** Reads a pattern for an axis with dates, such as `%b %d`. It holds the codes of `strftime`. */
export function date(pattern: string): Format {
  if (!/^([^%]|%[%ABHMSYabdemy])*$/.test(pattern))
    throw new TypeError(`'${pattern}' is no pattern such as '%b %d'.`)
  return (time) =>
    pattern.replace(
      /%(.)/g,
      (_, code: string) => `${codes[code]!(whole(time))}`,
    )
}
