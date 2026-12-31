/** @module What a part of the library adds to the format of chart files. */
import type { Chart, Mark } from '../chart.js'
import type { events } from '../events.js'
import type { explore } from '../explore.js'
import type { Row, Scale, Theme } from '../internal/types.js'
import type { motion } from '../motion.js'
import type { names } from '../names.js'
import type { Json, Reader } from './reader.js'

/** A field, a number, or a fixed name or date. */
export type Channel = number | string | { readonly value: string }

/** A mark of the file, before its parts are known. */
export type Found = {
  /** The names of its two axes. */
  readonly axis: { readonly x: string; readonly y: string }
  readonly data: readonly Row[]
  readonly kind: Kind
  /** Whether its values grow up. */
  readonly isUpright: boolean
  readonly own: Reader
  /** The fields and the constants on each axis. */
  readonly x: readonly Channel[]
  readonly y: readonly Channel[]
}

/** What a reader of a mark knows about its chart. */
export type Context = {
  readonly found: readonly Found[]
  /** Whether every mark grows to the right. */
  readonly isLevel: boolean
  /** What the application hears, and how the chart moves. */
  readonly options: Options
  readonly theme: Theme
}

/** The functions of an application. A chart file cannot hold them. */
export type Options = events.Options & {
  /** How the marks move. `false` turns the motion off. */
  readonly motion?: motion.Options | false | undefined
  /** Runs when a reader points at a name in the legend, leaves it, or clicks it. */
  readonly onLegend?: names.Options['run']
  /** Receives the start and the end of each motion. */
  readonly onMotion?: motion.Options['onMotion']
  /** Hears each new range of a chart that zooms. */
  readonly onZoom?: explore.Options['onZoom']
}

/** One kind of mark. */
export type Kind = {
  /** Whether a mark without a range names each number of its fields, as a heatmap does. */
  readonly isGrid?: boolean
  /** Whether a mark with numbers on its base axis names each of them, as in one bar for a year. */
  readonly isNamed?: boolean
  /** Whether the mark has one value at each position, as areas, bars, and lines do. */
  readonly isSeries?: boolean
  /** The keys of the mark, beside the ones of every mark. */
  readonly keys: string
  readonly read: (found: Found, context: Context) => Mark
}

/**
 * What one module adds. `chart` reads keys of the chart. It returns what they change, after the
 * marks and the axes are known.
 */
export type Registration = {
  /** Whether its options need the frame of `axes`. */
  readonly needsFrame?: (own: Reader, found: readonly Found[]) => boolean
  readonly chart?: {
    readonly keys?: string
    readonly read: (
      own: Reader,
      chart: Chart,
      context: Context,
    ) => Partial<Chart>
  }
  /** Reads a whole file in another way, such as one without straight axes. */
  readonly file?: {
    readonly claims: (file: Json | null) => boolean
    /** The keys of such a file, beside the ones of every chart. */
    readonly keys?: string
    /** Returns the marks. `finish` changes what the other keys of the file made. */
    readonly read: (
      own: Reader,
      theme: Theme,
      scales: Readonly<Record<string, Scale>>,
    ) => {
      readonly chart: Pick<Chart, 'axes' | 'data' | 'marks'>
      readonly finish: (chart: Chart) => Partial<Chart>
    }
  }
  readonly marks?: Readonly<Record<string, Kind>>
  /** The scales by the name of their type. A scale with options reads them from its axis. */
  readonly scales?: Readonly<Record<string, Scale | ((own: Reader) => Scale)>>
}
