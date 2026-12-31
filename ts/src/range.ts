/** @module Values with two ends. */
import { ends, free } from './internal/ends.js'
import * as Numbers from './internal/numbers.js'
import type { Range, Row } from './internal/types.js'

const nameOf = (end: number | string) => (typeof end === 'number' ? Numbers.plain(end) : end)

/**
 * Reads the two ends of a bar or of an area from two fields, such as `y: range('low', 'high')`. A
 * number is a fixed end.
 */
export function range(low: number | string, high: number | string): Range {
  const read = (row: Row, end: number | string) => (typeof end === 'number' ? end : row[end])
  return {
    read(row, values, { sources }) {
      values.ends ??= ends
      free(values, sources.length)
      const [from, to] = [read(row, low), read(row, high)] as [number, number]
      // A row without one of the ends has no value.
      const isKnown = Number.isFinite(from) && Number.isFinite(to)
      return { from, isRange: true, to, value: isKnown ? Math.abs(to - from) : NaN }
    },
    toString: () => `${nameOf(low)} to ${nameOf(high)}`,
  }
}
