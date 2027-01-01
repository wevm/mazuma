/** @module Words at the places of the data. */
import type * as Format from './Format.js'
import * as Label from './Label.js'
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import type { Item } from './internal/items.js'
import * as Numbers from './internal/numbers.js'
import * as Spots from './internal/spots.js'

/**
 * Writes words at `x` and `y`: a field, fixed words, or the number there.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Words } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', revenue: 41200 },
 *   { month: 'Feb', revenue: 38900 },
 * ]
 * const marks = [
 *   Bar.create({ x: 'month', y: 'revenue' }),
 *   Words.create({ at: 'max', position: 'top', x: 'month', y: 'revenue' }),
 * ]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param options - The fields of the places, the words, and how they look.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const { at, format, isUpright = !scene.isLevel, text } = options
    scene.kind ??= 'Text chart'
    const [spots, across, down] = Spots.readLists(scene, options)
    const [base, values] = isUpright ? [across, down] : [down, across]
    const isCell = text !== undefined && typeof text !== 'function'
    const channel = isCell ? text : undefined
    const entries = spots.map(([spot]): Item => {
      const { row, x, y } = spot
      const [[at], [to]] = isUpright ? [x, y] : [y, x]
      const cell = Spots.cellOf(row, channel)
      // Words keep the number of their place, and `at` compares it.
      const isMissing =
        values.scale.isBand || (isCell && Numbers.text(cell) === '')
      const place = isMissing ? NaN : to
      const value = typeof cell === 'number' ? cell : place
      return { at, field: '', from: 0, row, series: -1, spot, to, value }
    })
    const say = ({ format, places, row, value }: Label.Words) => {
      const cell = Spots.cellOf(row, channel)
      return typeof cell === 'number'
        ? format(value, places)
        : Numbers.text(cell)
    }
    const words = Label.create({
      format,
      place: Label.place(options),
      text: isCell ? say : text,
    })
    const write = words(scene, [base, values, entries], 'center')

    return () => {
      for (const entry of entries) {
        const box = Spots.boxOf(scene, entry.spot, across, down)
        if (box) entry.box = box
      }
      write(at ? choose(entries, at) : entries)
    }
  }
}

export declare namespace create {
  type Options = Spots.Lists &
    Label.place.Options & {
      /** Writes one item alone. Without it, each item has its words. */
      readonly at?: 'first' | 'last' | 'max' | 'min' | undefined
      /**
       * Writes the numbers, such as `Format.number('$,')`. Without it, they
       * have the format of their axis.
       */
      readonly format?: Format.Format | undefined
      /**
       * Whether `y` holds the numbers. Without it, the direction of the chart
       * decides.
       */
      readonly isUpright?: boolean | undefined
      /**
       * A field, a number, fixed words such as `{ value: 'Launch' }`, or a
       * function. Without it, the words are the number of the item.
       */
      readonly text?:
        | Spots.Channel
        | ((words: Label.Words) => string)
        | undefined
    }
}

/**
 * Returns the first or the last item, or the one with the largest or the
 * smallest number.
 */
function choose(
  all: readonly Scene.Entry[],
  at: 'first' | 'last' | 'max' | 'min',
): readonly Scene.Entry[] {
  if (at === 'first') return all.slice(0, 1)
  if (at === 'last') return all.slice(-1)
  const way = at === 'max' ? 1 : -1
  return all
    .filter(({ value }) => Number.isFinite(value))
    .sort((a, b) => (b.value - a.value) * way)
    .slice(0, 1)
}
