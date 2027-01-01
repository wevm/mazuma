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
  A: weekdayOf,
  B: monthOf,
  H: (at) => two(at.getUTCHours()),
  M: (at) => two(at.getUTCMinutes()),
  S: (at) => two(at.getUTCSeconds()),
  Y: (at) => at.getUTCFullYear(),
  a: (at) => weekdayOf(at).slice(0, 3),
  b: (at) => monthOf(at).slice(0, 3),
  d: (at) => two(at.getUTCDate()),
  e: (at) => at.getUTCDate(),
  m: (at) => two(at.getUTCMonth() + 1),
  y: (at) => two(at.getUTCFullYear() % 100),
}

/**
 * Reads a pattern for dates. It holds the codes of `strftime`.
 *
 * @example
 * ```ts
 * import { Chart, Format, Line, Scale } from '@wevm/sanguine'
 *
 * // The labels are Dec 28, Dec 29, and Dec 30.
 * Chart.toSvg({
 *   axes: { x: { format: Format.date('%b %d'), scale: Scale.time } },
 *   data: [
 *     { day: '2026-12-28', visits: 1204 },
 *     { day: '2026-12-29', visits: 1377 },
 *     { day: '2026-12-30', visits: 1291 },
 *   ],
 *   marks: [Line.create({ x: 'day', y: 'visits' })],
 * })
 * ```
 *
 * @param pattern - Words with the codes `%%`, `%A`, `%B`, `%H`, `%M`, `%S`,
 * `%Y`, `%a`, `%b`, `%d`, `%e`, `%m`, and `%y`.
 * @returns A format for `format` of an axis.
 */
export function date(pattern: string): Format {
  if (!/^([^%]|%[%ABHMSYabdemy])*$/.test(pattern))
    throw new InvalidPatternError({ examples: "'%b %d'", pattern })
  return (time) => {
    const at = whole(time)
    return pattern.replace(/%(.)/g, (_, code: string) => `${codes[code]?.(at)}`)
  }
}

export declare namespace date {
  type ErrorType = InvalidPatternError
}

/**
 * Reads a pattern in the order `$`, `,`, `.2`, `~`, and then `f`, `%`, or `s`.
 * Every part is optional.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Format } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: { y: { format: Format.number('$~s') } },
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @example
 * ```ts
 * import { Format } from '@wevm/sanguine'
 *
 * Format.number('$,.2f')(1234.5)
 * // '$1,234.50'
 * Format.number('.0%')(0.25)
 * // '25%'
 * ```
 *
 * @param pattern - The order of the signs, such as `$,.2f`.
 * @returns A format for `format` of an axis.
 */
export function number(pattern: string): Format {
  const found = /^(\$?)(,?)(?:\.(\d))?~?([%fs]?)$/.exec(pattern)
  if (!found)
    throw new InvalidPatternError({
      examples: "'$,.2f', '.0%', or '~s'",
      pattern,
    })
  const [, prefix = '', comma, digits, type] = found
  const isFree = !type && !digits
  const own = Number(digits ?? 0)
  const write: Format = (value, places, isTick) => {
    if (isFree)
      return isTick || places === undefined
        ? Numbers.plain(value, places, isTick)
        : Numbers.fixed(value, places)
    /** The decimals that the step of an axis needs. */
    const step = isTick ? (places ?? 0) : 0
    if (type === 's') return Numbers.compact(value, isTick ? step : 1)
    if (type !== '%') return Numbers.fixed(value, own)
    // They can be more than the pattern has. No axis shows more than 12.
    return Numbers.fixed(
      value * 100,
      Math.max(own, Math.min(step, 12) - 2),
      '%',
    )
  }
  return (value, places, isTick) => {
    const text = write(value, places, isTick)
    return (comma || isFree ? text : text.replace(/,/g, '')).replace(
      /^-?/,
      `$&${prefix && '$$'}`,
    )
  }
}

export declare namespace number {
  type ErrorType = InvalidPatternError
}

function monthOf(at: Date): string {
  return months[at.getUTCMonth()] ?? ''
}

function weekdayOf(at: Date): string {
  return weekdays[at.getUTCDay()] ?? ''
}

function two(value: number): string {
  return `${value}`.padStart(2, '0')
}

/**
 * A pattern for numbers or for dates that no code can read.
 *
 * @example
 * ```ts
 * import { Format } from '@wevm/sanguine'
 *
 * try {
 *   Format.date('%Q')
 * } catch (error) {
 *   if (error instanceof Format.InvalidPatternError) console.log(error.message)
 * }
 * // '%Q' is no pattern such as '%b %d'.
 * ```
 */
export class InvalidPatternError extends Error {
  override readonly name = 'Format.InvalidPatternError'
  readonly pattern: string
  constructor(options: InvalidPatternError.Options) {
    const { examples, pattern } = options
    super(`'${pattern}' is no pattern such as ${examples}.`)
    this.pattern = pattern
  }
}

export declare namespace InvalidPatternError {
  type Options = {
    /** Right patterns for the message. */
    readonly examples: string
    /** The pattern that the code cannot read. */
    readonly pattern: string
  }
}
