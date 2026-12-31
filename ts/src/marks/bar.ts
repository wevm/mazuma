/** @module Bars. One axis names them, and the other axis measures them. */
import type { Mark } from '../chart.js'
import * as Entries from '../internal/entries.js'
import * as Numbers from '../internal/numbers.js'
import type { Entry } from '../internal/scene.js'
import * as Track from '../internal/track.js'
import type { Label } from '../label.js'
import { band } from '../scales/band.js'

export declare namespace bar {
  type Options = Entries.Options & {
    /** Writes the values, such as `label()`. */
    readonly label?: Label | undefined
    /**
     * Whether the parts of one position add up. Without it, the values of `fill` stack, and the
     * fields of a list stand beside each other.
     */
    readonly stack?: boolean | undefined
  }
}

/** Draws one bar for each value. */
export const bar =
  (options: bar.Options): Mark =>
  (scene) => {
    const { label, stack } = options
    scene.kind = 'Bar'
    const source = Entries.read(scene, options, band)
    const { base, entries, values } = source
    const lasts: Record<string, Entry> = {}
    for (const entry of entries) {
      const { at, field, series, value } = entry
      // Marks on one axis do not share their places.
      const place = stack ? '' : `${scene.sources.length} ${stack === false ? series : field}`
      entry.slot = Track.place(values.names, place)
      // Values above zero grow up from the last one, and values below zero grow down.
      const key = `${entry.slot} ${at} ${value < 0}`
      const last = lasts[key]
      if (last) {
        entry.from = last.to
        entry.to += last.to
      }
      lasts[key] = entry
      values.lo = Math.min(values.lo, entry.to)
      values.hi = Math.max(values.hi, entry.to)
    }
    base.pad = 0
    label?.(scene, source)
    return () => {
      const count = values.names.size
      const inner = Track.bandOf(base) * (count > 1 ? 0.76 : 0.68)
      const gap = inner / count > 6 ? 2 : 0
      const width = Math.min((inner - gap * (count - 1)) / count, 56)
      const start = -(width * count + gap * (count - 1)) / 2
      const px = (value: number) => Track.px(values, Numbers.clamp(value, values.lo, values.hi))
      base.step = width + gap
      for (const entry of entries) {
        const near = Track.px(base, entry.at) + start + entry.slot! * base.step
        const end = px(entry.to)
        let root = px(entry.from)
        // The gap between two parts of a stack comes from the part that lies further out.
        if (entry.from) root += Numbers.clamp((end - root) / 2, -1.5, 1.5)
        const low = Math.min(root, end)
        const length = Math.abs(end - root)
        const [x, y, wide, high] = (entry.box = scene.direction
          ? [low, near, length, width]
          : [near, low, width, length])
        if (!length) continue
        const [left, top, right, bottom] = [x, y, x + wide, y + high].map(Numbers.px)
        const d =
          `M${left} ${top}L${right} ${top}L${right} ${bottom}` +
          `L${left} ${bottom}L${left} ${top}Z`
        entry.shape = scene.shapes.push(['path', { d, fill: scene.series[entry.series]!.fill }])
      }
    }
  }
