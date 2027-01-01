/** @module Values with two ends. */
import type * as Axis from './Axis.js'
import type * as Chart from './Chart.js'
import type * as Scene from './Scene.js'
import { ends, free } from './internal/ends.js'
import * as Numbers from './internal/numbers.js'

/**
 * Two fields with the ends of a value, such as `Field.range('low', 'high')`.
 */
export type Range = {
  /**
   * Returns what differs from an entry with one value, and tells the axis about
   * it.
   */
  readonly read: (
    row: Chart.Row,
    values: Axis.Track,
    scene: Scene.Scene,
  ) => Partial<Scene.Entry>
  /** Returns the name of the series. */
  readonly toString: () => string
}

/**
 * Reads the two ends of a bar or of an area from two fields. A number is a
 * fixed end, and so is a date such as `{ value: '2026-12-30' }`.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Field } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { high: 9, low: 2, month: 'Jan' },
 *     { high: 12, low: 4, month: 'Feb' },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: Field.range('low', 'high') })],
 * })
 * ```
 *
 * @param low - The end where a value starts.
 * @param high - The end where a value stops.
 * @returns A field for `x` or `y` of a mark.
 */
export function range(low: range.End, high: range.End): Range {
  return {
    read(row, values, { sources }) {
      const { read = (_: unknown, cell: unknown) => cell } = values.scale
      values.ends ??= ends
      free(values, sources.length)
      const [from, to] = [low, high].map((end) =>
        read(values, cellOf(row, end)),
      ) as [number, number]
      // A row without one of the ends has no value.
      const isKnown = Number.isFinite(from) && Number.isFinite(to)
      return {
        from,
        isRange: true,
        to,
        value: isKnown ? Math.abs(to - from) : NaN,
      }
    },
    toString: () => `${nameOf(low)} to ${nameOf(high)}`,
  }
}

export declare namespace range {
  /** A field, a number, or a fixed date. */
  type End =
    | number
    | string
    | {
        /** The date, such as `2026-12-30`. */
        readonly value: string
      }
}

/** Returns the cell of an end: a fixed one, or the one of a field. */
function cellOf(row: Chart.Row, end: range.End): Chart.Value {
  if (typeof end === 'number') return end
  return typeof end === 'object' ? end.value : row[end]
}

function nameOf(end: range.End): string {
  if (typeof end === 'number') return Numbers.plain(end)
  return typeof end === 'object' ? end.value : end
}
