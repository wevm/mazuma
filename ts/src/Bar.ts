/** @module Bars. One axis names them, and the other axis measures them. */
import type * as Label from './Label.js'
import type * as Mark from './Mark.js'
import * as Scale from './Scale.js'
import type * as Scene from './Scene.js'
import type * as Stack from './Stack.js'
import * as Entries from './internal/entries.js'
import * as Numbers from './internal/numbers.js'
import * as Track from './internal/track.js'
import { upright } from './internal/upright.js'

/**
 * Draws one bar for each value. One axis names the bars, and the other axis
 * measures them from zero.
 *
 * @example
 * ```ts
 * import { Bar, Chart } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', revenue: 41200 },
 *   { month: 'Feb', revenue: 38900 },
 * ]
 * const marks = [Bar.create({ x: 'month', y: 'revenue' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @example
 * ### Stacks
 *
 * `fill` makes a series of each value of a field, and the series of one place
 * stack. `Stack.apart` places them beside each other.
 *
 * ```ts
 * import { Bar, Stack } from '@wevm/sanguine'
 *
 * const stacked = Bar.create({ fill: 'method', x: 'month', y: 'revenue' })
 * const beside = Bar.create({
 *   fill: 'method',
 *   stack: Stack.apart,
 *   x: 'month',
 *   y: 'revenue',
 * })
 * ```
 *
 * @param options - The fields of the two axes, and how the bars look.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const { label, look = scene.look, stack } = options
    const { lasts, sources } = scene
    scene.frame ??= upright
    scene.kind = 'Bar chart'
    const source = Entries.read(scene, options, Scale.band)
    const [base, values, entries] = source
    for (const entry of entries) {
      // Marks on one axis do not share their places.
      const place =
        stack?.place(entry, sources.length) ??
        `${sources.length} ${entry.field}`
      entry.slot = Track.place(base.slots, place)
      // Values above zero grow up from the last one, and values below zero grow
      // down.
      const key = `${place} ${entry.at} ${entry.value < 0}`
      if (!entry.isRange) {
        entry.from = lasts.get(key)?.to ?? 0
        entry.to += entry.from
      }
      lasts.set(key, entry)
      values.lo = Math.min(values.lo, entry.to)
      values.hi = Math.max(values.hi, entry.to)
    }
    base.pad = values.pad = 0
    stack?.settle(scene, source)
    const writeLabels = label?.(scene, source)
    return () => {
      if (look) look.bars(scene, source)
      else draw(scene, source)
      writeLabels?.()
    }
  }
}

export declare namespace create {
  type Options = Entries.Options & {
    /** Writes the values, such as `Label.create()`. */
    readonly label?: Label.Label | undefined
    /**
     * How the parts of one position add up, such as `Stack.together`. Without
     * it, the values of `fill` stack, and the fields of a list stand beside
     * each other.
     */
    readonly stack?: Stack.Stack | undefined
  }
}

/**
 * Draws the bars with the look of the default theme. `look.bars` does the same
 * with options.
 */
function draw(scene: Scene.Scene, source: Scene.Source): void {
  const [base, values, entries] = source
  const { isLevel, series, shapes } = scene
  const count = base.slots.size
  const inner = Track.bandOf(base) * (count > 1 ? 0.76 : 0.68)
  const gap = inner / count > 6 ? 2 : 0
  const width = Math.min((inner - gap * (count - 1)) / count, 56)
  const start = -(width * count + gap * (count - 1)) / 2
  const px = (value: number) =>
    Track.px(values, Numbers.clamp(value, values.lo, values.hi))
  base.step = width + gap
  for (const entry of entries) {
    // The mark gave each entry its slot before the drawing.
    const near = Track.px(base, entry.at) + start + entry.slot! * base.step
    const end = px(entry.to)
    let root = px(entry.from)
    // The gap between two parts of a stack comes from the part that lies
    // further out.
    if (entry.from && !entry.isRange)
      root += Numbers.clamp((end - root) / 2, -1.5, 1.5)
    const low = Math.min(root, end)
    const length = Math.abs(end - root)
    entry.box = isLevel
      ? [low, near, length, width]
      : [near, low, width, length]
    if (base.cut?.(entry) || !length) continue
    const [x, y, wide, high] = entry.box
    const [left, top, right, bottom] = [x, y, x + wide, y + high].map(
      Numbers.px,
    )
    entry.shape = shapes.push([
      'path',
      {
        d:
          `M${left} ${top}L${right} ${top}L${right} ${bottom}` +
          `L${left} ${bottom}L${left} ${top}Z`,
        fill: series[entry.series]?.fill,
      },
    ])
  }
}
