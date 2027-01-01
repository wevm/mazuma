/** @module Words at the places of the data. */
import type * as Chart from './Chart.js'
import type * as Format from './Format.js'
import * as Label from './Label.js'
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import * as Numbers from './internal/numbers.js'
import * as Spots from './internal/spots.js'

/**
 * Writes words at `x` and `y`, such as
 * `Words.create({ position: 'top', x: 'month', y: 'sales' })`.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const { at, format, isUpright = !scene.isLevel, text: own } = options
    scene.kind ??= 'Text chart'
    const steps: (readonly Spots.Spot[])[] = []
    const [, across, down] = Spots.readLists(scene, options, (spots) =>
      steps.push(spots),
    )
    const [base, values] = isUpright ? [across, down] : [down, across]
    const spots = steps.flat()

    const isCell = own !== undefined && typeof own !== 'function'
    const cellOf = (row: Chart.Row): Chart.Value =>
      typeof own === 'string'
        ? row[own]
        : typeof own === 'object'
          ? own.value
          : (own as number)
    const entries = spots.map(({ row, x, y }): Scene.Entry => {
      const [[from], [to]] = isUpright ? [x, y] : [y, x]
      const cell = isCell ? cellOf(row) : undefined
      // Words keep the number of their place, and `at` compares it.
      const isMissing =
        values.scale.isBand || (isCell && Numbers.text(cell) === '')
      const value = typeof cell === 'number' ? cell : isMissing ? NaN : to
      return { at: from, field: '', from: 0, row, series: -1, to, value }
    })
    const say = ({ format, places, row, value }: Label.Words) =>
      typeof cellOf(row) === 'number'
        ? format(value, places)
        : Numbers.text(cellOf(row))
    const words = Label.create({
      format,
      place: Label.place(options),
      text: isCell ? say : own,
    })
    const write = words(scene, [base, values, entries], 'center')

    return () => {
      for (const [i, entry] of entries.entries()) {
        const box = Spots.boxOf(scene, spots[i]!, across, down)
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
      readonly format?: Format.Format | undefined
      /** Whether `y` holds the numbers. @default true, without `Axes.level` */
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
  const known = all.filter(({ value }) => Number.isFinite(value))
  const best = known.reduce<Scene.Entry | undefined>(
    (best, own) =>
      !best || (at === 'max' ? own.value > best.value : own.value < best.value)
        ? own
        : best,
    undefined,
  )
  return best ? [best] : []
}
