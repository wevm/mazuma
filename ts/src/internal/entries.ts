/** @module Reads the marks that have one value at each position: areas, bars, and lines. */
import type { Paint } from '../theme.js'
import * as Numbers from './numbers.js'
import type { Direction, Entry, Scale, Scene, Source } from './scene.js'
import * as Track from './track.js'
import { fit } from './values.js'

export type Options = {
  /** Turns the mark, such as `level`. Without it, the values grow up. */
  readonly along?: Direction | undefined
  /** A field that makes one series of each of its values, or a color. */
  readonly fill?: string | Paint | undefined
  /** A field. The axis with numbers also takes a list, and each field becomes a series. */
  readonly x: string | readonly string[]
  readonly y: string | readonly string[]
}

/**
 * Finds the two axes of a mark, and reads its values. `scale` is the one of the base axis, when the
 * chart has no other. Only a mark with gaps keeps the entries without a value.
 */
export function read(scene: Scene, options: Options, scale: Scale, hasGaps?: boolean): Source {
  const { axes, data, names, series, sources, theme, tracks } = scene
  const { along, fill } = options
  scene.direction ??= along
  // The axis of the positions, and then the one of the values.
  const ways = along ? (['y', 'x'] as const) : (['x', 'y'] as const)
  const [base, values] = ways.map(
    (name, i) =>
      // The first mark on an axis decides how it reads its values.
      (tracks[name] ??= {
        hi: 0,
        labels: [],
        lo: 0,
        names: new Map(),
        scale: i ? { fit } : scale,
        ...axes?.[name],
      } as unknown as Track.Track),
  ) as [Track.Track, Track.Track]
  const entries: Entry[] = []
  const color = typeof fill === 'string' ? undefined : fill
  const { series: palette } = theme
  for (const field of [options[ways[1]]].flat() as string[])
    for (const row of data) {
      const at = base.scale.read(base, row[options[ways[0]] as string])
      const value = row[field] as number
      if (at === undefined || !(hasGaps || Number.isFinite(value))) continue
      const name = color === fill ? field : Numbers.text(row[fill as string])
      // Marks with the same color share a series.
      const place = Track.place(names, `${color}${name}`)
      series[place] ??= { fill: color ?? palette[place % palette.length]!, name }
      entries.push({ at, field, from: 0, series: place, to: value, value })
    }
  const source = { base, entries, values }
  sources.push(source)
  return source
}
