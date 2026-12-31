/** @module Reads the marks that have one value at each position: areas, bars, and lines. */
import * as Numbers from './numbers.js'
import * as Track from './track.js'
import type { Entry, Look, Paint, Range, Row, Scale, Scene, Source } from './types.js'
import { measure } from './values.js'

export type Options = {
  /** Other axes than `x` and `y`, such as `{ y: 'y2' }`. */
  readonly axis?: { readonly x?: string | undefined; readonly y?: string | undefined } | undefined
  /** Rows for this mark alone. */
  readonly data?: readonly Row[] | undefined
  /** A field that makes one series of each of its values, or a color. */
  readonly fill?: string | Paint | undefined
  /** The paint apart from the color, such as `look({ opacity: 0.5 })`. */
  readonly look?: Look | undefined
  /** The name of the series of one field. Without it, the field names the series. */
  readonly name?: string | undefined
  /** A field. The axis with numbers also takes a list, and each field becomes a series. */
  readonly x: Field | readonly Field[]
  readonly y: Field | readonly Field[]
}

type Way = 'x' | 'y'

/** A field, or two fields with the ends of each value. */
export type Field = string | Range

/** Returns an axis by its name. The first mark on an axis decides how it reads its values. */
export const trackOf = ({ axes, tracks }: Scene, name: string, scale: Scale): Track.Track =>
  (tracks[name] ??= {
    bend: (value: number) => value,
    hi: 0,
    labels: [],
    lo: 0,
    names: new Map(),
    scale,
    slots: new Map(),
    ...axes?.[name],
  } as unknown as Track.Track)

/**
 * Finds the two axes of a mark, and reads its values. `scale` is the one of the base axis, when the
 * chart has no other. Only a mark with gaps keeps the entries without a value.
 */
export function read(scene: Scene, options: Options, scale: Scale, hasGaps?: boolean): Source {
  const { names, series, sources, theme: { series: palette } } = scene
  const { axis, data = scene.data, fill, look, name: own } = options
  // The axis of the positions, and then the one of the values.
  const ways = [...(scene.isLevel ? 'yx' : 'xy')] as [Way, Way]
  const [base, values] = ways.map((way, i) =>
    trackOf(scene, axis?.[way] ?? way, i ? measure : scale),
  ) as [Track.Track, Track.Track]
  const entries: Entry[] = []
  const color = typeof fill === 'object' ? fill : undefined
  for (const field of [options[ways[1]]].flat() as (string & Partial<Range>)[])
    for (const row of data) {
      const at = base.scale.read(base, row[options[ways[0]] as string])
      const value = row[field] as number
      const ends = { from: 0, to: value, value, ...field.read?.(row, values, scene) }
      if (at === undefined || !(hasGaps || Number.isFinite(ends.value))) continue
      const name = color === fill ? own ?? `${field}` : Numbers.text(row[fill as string])
      // Marks with the same color share a series. A value of a field is no name of another field.
      const place = Track.place(names, `${color ?? !fill}${name}`)
      series[place] ??= { fill: color ?? palette[place % palette.length]!, look, name }
      entries.push({ at, field: `${field}`, row, series: place, ...ends })
    }
  // The rows tell the place of an entry in the data.
  return sources[sources.push([base, values, entries, , , data]) - 1]!
}
