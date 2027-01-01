/** @module Patterns that write numbers and dates. */
import { whole } from './internal/dates.js'
import * as Numbers from './internal/numbers.js'

/**
 * Writes a value. Without `places`, it stands in a text, and shows the decimals
 * that it has. With `isTick`, it stands on an axis, and `places` is the count
 * of decimals that the step needs.
 */
export type Format = (
  value: number,
  places?: number,
  isTick?: boolean,
) => string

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

/**
 * Reads a pattern for an axis with dates, such as `%b %d`. It holds the codes
 * of `strftime`.
 */
export function date(pattern: string): Format {
  if (!/^([^%]|%[%ABHMSYabdemy])*$/.test(pattern))
    throw new TypeError(`'${pattern}' is no pattern such as '%b %d'.`)
  return (time) =>
    pattern.replace(
      /%(.)/g,
      (_, code: string) => `${codes[code]!(whole(time))}`,
    )
}

/**
 * Reads a pattern in the order `$`, `,`, `.2`, `~`, and then `f`, `%`, or `s`.
 * Every part is optional. `$,.2f` writes `$1,234.50`, `.0%` writes `25%`, and
 * `$~s` writes `$1.5K`.
 */
export function number(pattern: string): Format {
  const found = /^(\$?)(,?)(?:\.(\d))?~?([%fs]?)$/.exec(pattern)
  if (!found)
    throw new TypeError(
      `'${pattern}' is no pattern such as '$,.2f', '.0%', or '~s'.`,
    )
  const [, prefix = '', comma, digits, type] = found
  const isFree = !type && !digits
  const own = Number(digits ?? 0)
  const write: Format = (value, places, isTick) => {
    if (type === 's') return Numbers.compact(value, isTick ? places! : 1)
    if (isFree && (isTick || places === undefined))
      return Numbers.plain(value, places, isTick)
    if (isFree) return Numbers.fixed(value, places!)
    if (type !== '%') return Numbers.fixed(value, own)
    // The step of an axis can need more decimals than the pattern has. No axis
    // shows more than 12.
    const needed = isTick ? Math.max(own, Math.min(places!, 12) - 2) : own
    return Numbers.fixed(value * 100, needed, '%')
  }
  return (value, places, isTick) => {
    const text = write(value, places, isTick)
    return (comma || isFree ? text : text.replace(/,/g, '')).replace(
      /^-?/,
      `$&${prefix && '$$'}`,
    )
  }
}

function two(value: number) {
  return `${value}`.padStart(2, '0')
}
