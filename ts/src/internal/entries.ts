/**
 * @module Reads the marks that have one value at each position: areas, bars,
 * and lines.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Field_ from '../Field.js'
import type * as Look from '../Look.js'
import type * as Scale from '../Scale.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import * as Numbers from './numbers.js'
import * as Track from './track.js'
import { measure } from './values.js'

/** What a mark with one value at each position reads. */
export type Options = {
  /** Other axes than `x` and `y`, such as `{ y: 'y2' }`. */
  readonly axis?:
    | {
        /** The name of the level axis. @default 'x' */
        readonly x?: string | undefined
        /** The name of the upright axis. @default 'y' */
        readonly y?: string | undefined
      }
    | undefined
  /** Rows for this mark alone. */
  readonly data?: readonly Chart.Row[] | undefined
  /** A field that makes one series of each of its values, or a color. */
  readonly fill?: string | Theme.Paint | undefined
  /**
   * The paint apart from the color, such as `Look.create({ opacity: 0.5 })`.
   */
  readonly look?: Look.Look | undefined
  /**
   * The name of the series of one field. Without it, the field names the
   * series.
   */
  readonly name?: string | undefined
  /**
   * A field. The axis with numbers also takes a list, and each field becomes a
   * series.
   */
  readonly x: Field | readonly Field[]
  /**
   * A field for the other axis. A chart with `Axes.level` has its names here.
   */
  readonly y: Field | readonly Field[]
}

type Way = 'x' | 'y'

/** A field, or two fields with the ends of each value. */
export type Field = string | Field_.Range

/**
 * Returns an axis by its name. The first mark on an axis decides how it reads
 * its values.
 */
export function trackOf(
  scene: Scene.Scene,
  name: string,
  scale: Scale.Scale,
): Axis.Track {
  return (scene.tracks[name] ??= {
    bend: (value: number) => value,
    hi: 0,
    labels: [],
    lo: 0,
    names: new Map(),
    scale,
    slots: new Map(),
    ...scene.axes?.[name],
  } as unknown as Axis.Track)
}

/**
 * Finds the two axes of a mark, and reads its values. `scale` is the one of the
 * base axis, when the chart has no other. Only a mark with gaps keeps the
 * entries without a value.
 */
export function read(
  scene: Scene.Scene,
  options: Options,
  scale: Scale.Scale,
  hasGaps?: boolean,
): Scene.Source {
  const {
    names,
    series,
    sources,
    theme: { series: palette },
  } = scene
  const { axis, data = scene.data, fill, look, name: own } = options
  // The axis of the positions, and then the one of the values.
  const ways = [...(scene.isLevel ? 'yx' : 'xy')] as [Way, Way]
  const [base, values] = ways.map((way, i) =>
    trackOf(scene, axis?.[way] ?? way, i ? measure : scale),
  ) as [Axis.Track, Axis.Track]
  const entries: Scene.Entry[] = []
  const isField = typeof fill === 'string'
  for (const field of [options[ways[1]]].flat() as (string &
    Partial<Field_.Range>)[])
    for (const row of data) {
      const at = base.scale.read(base, row[options[ways[0]] as string])
      const ends = {
        from: 0,
        to: row[field] as number,
        value: row[field] as number,
        ...field.read?.(row, values, scene),
      }
      if (at === undefined || !(hasGaps || Number.isFinite(ends.value)))
        continue
      const name = isField ? Numbers.text(row[fill]) : (own ?? `${field}`)
      // Marks with the same color share a series. A name in the data differs
      // from one of a field. Rows of its own keep a mark without a name apart.
      const place = Track.place(
        names,
        `${isField || fill}${name}` +
          `${isField || own !== undefined || !options.data || sources.length}`,
      )
      series[place] ??= {
        // The remainder is a place in the palette.
        fill: isField || !fill ? palette[place % palette.length]! : fill,
        look,
        name,
      }
      entries.push({ at, field: `${field}`, row, series: place, ...ends })
    }
  // The rows tell the place of an entry in the data. The new length of the list
  // is the place after the source.
  return sources[sources.push([base, values, entries, , , data]) - 1]!
}
