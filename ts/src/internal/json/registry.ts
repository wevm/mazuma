/** @module What a part of the library adds to the format of chart files. */
import type * as Chart from '../../Chart.js'
import type * as Events from '../../Events.js'
import type * as Explore from '../../Explore.js'
import type * as Mark from '../../Mark.js'
import type * as Motion from '../../Motion.js'
import type * as Names from '../../Names.js'
import type * as Scale from '../../Scale.js'
import type * as Theme from '../../Theme.js'
import type { Json, Reader } from './reader.js'

/** A field, a number, or a fixed name or date. */
export type Channel = number | string | { readonly value: string }

/** A mark of the file, before its parts are known. */
export type Found = {
  /** The names of its two axes. */
  readonly axis: { readonly x: string; readonly y: string }
  /** The rows of the mark, or the ones of the chart. */
  readonly data: readonly Chart.Row[]
  /** How the library reads a mark of this type. */
  readonly kind: Kind
  /** Whether its values grow up. */
  readonly isUpright: boolean
  /** The keys of the mark in the file. */
  readonly own: Reader
  /** The fields and the constants on the level axis. */
  readonly x: readonly Channel[]
  /** The fields and the constants on the upright axis. */
  readonly y: readonly Channel[]
}

/** What a reader of a mark knows about its chart. */
export type Context = {
  /** Every mark of the chart. */
  readonly found: readonly Found[]
  /** Whether every mark grows to the right. */
  readonly isLevel: boolean
  /** What the application hears, and how the chart moves. */
  readonly options: Options
  /** The look of the chart. */
  readonly theme: Theme.Theme
}

/** The functions of an application. A chart file cannot hold them. */
export type Options = Events.create.Options & {
  /** How the marks move. `false` turns the motion off. */
  readonly motion?: Motion.create.Options | false | undefined
  /**
   * Runs when a reader points at a name in the legend, leaves it, or clicks it.
   */
  readonly onLegend?: Names.create.Options['run'] | undefined
  /** Receives the start and the end of each motion. */
  readonly onMotion?: Motion.create.Options['onMotion'] | undefined
  /** Hears each new range of a chart that zooms. */
  readonly onZoom?: Explore.create.Options['onZoom'] | undefined
}

/** One kind of mark. */
export type Kind = {
  /**
   * Whether a mark without a range names each number of its fields, as a
   * heatmap does.
   */
  readonly isGrid?: boolean | undefined
  /**
   * Whether a mark with numbers on its base axis names each of them, as in one
   * bar for a year.
   */
  readonly isNamed?: boolean | undefined
  /**
   * Whether the mark has one value at each position, as areas, bars, and lines
   * do.
   */
  readonly isSeries?: boolean | undefined
  /** The keys of the mark, beside the ones of every mark. */
  readonly keys: string
  /** Makes the mark from its keys. */
  readonly read: (found: Found, context: Context) => Mark.Mark
}

/**
 * What one module adds. `chart` reads keys of the chart. It returns what they
 * change, after the marks and the axes are known.
 */
export type Registration = {
  /** Whether its options need the frame of `Axes.create`. */
  readonly needsFrame?:
    | ((own: Reader, found: readonly Found[]) => boolean)
    | undefined
  /** Reads keys of the chart. */
  readonly chart?:
    | {
        readonly keys?: string | undefined
        readonly read: (
          own: Reader,
          chart: Chart.Chart,
          context: Context,
        ) => Partial<Chart.Chart>
      }
    | undefined
  /** Reads a whole file in another way, such as one without straight axes. */
  readonly file?:
    | {
        readonly claims: (file: Json | null) => boolean
        /** The keys of such a file, beside the ones of every chart. */
        readonly keys?: string | undefined
        /**
         * Returns the marks. `finish` changes what the other keys of the file
         * made.
         */
        readonly read: (
          own: Reader,
          theme: Theme.Theme,
          scales: Readonly<Record<string, Scale.Scale>>,
        ) => {
          readonly chart: Pick<Chart.Chart, 'axes' | 'data' | 'marks'>
          readonly finish: (chart: Chart.Chart) => Partial<Chart.Chart>
        }
      }
    | undefined
  /** The marks by the name of their type. */
  readonly marks?: Readonly<Record<string, Kind>> | undefined
  /**
   * The scales by the name of their type. A scale with options reads them from
   * its axis.
   */
  readonly scales?:
    | Readonly<Record<string, Scale.Scale | ((own: Reader) => Scale.Scale)>>
    | undefined
}
