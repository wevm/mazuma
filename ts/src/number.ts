/** @module Patterns for numbers. */
import * as Numbers from './internal/numbers.js'

/**
 * Reads a pattern in the order `$`, `,`, `.2`, `~`, and then `f`, `%`, or `s`. Every part is
 * optional. `$,.2f` writes `$1,234.50`, `.0%` writes `25%`, and `$~s` writes `$1.5K`.
 */
export function number(pattern: string): Numbers.Format {
  const found = /^(\$?)(,?)(?:\.(\d))?~?([%fs]?)$/.exec(pattern)
  if (!found)
    throw new TypeError(
      `'${pattern}' is no pattern such as '$,.2f', '.0%', or '~s'.`,
    )
  const [, prefix = '', comma, digits, type] = found
  const isFree = !type && !digits
  const own = Number(digits ?? 0)
  const write: Numbers.Format = (value, places, isTick) => {
    if (type === 's') return Numbers.compact(value, isTick ? places! : 1)
    if (isFree && (isTick || places === undefined))
      return Numbers.plain(value, places, isTick)
    if (isFree) return Numbers.fixed(value, places!)
    if (type !== '%') return Numbers.fixed(value, own)
    // The step of an axis can need more decimals than the pattern has. No axis shows more than 12.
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
