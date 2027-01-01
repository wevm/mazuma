/**
 * @module A chart on its way to a picture. Each part of a chart reads it, and
 * adds to it.
 */
import type * as Axes from './Axes.js'
import type * as Axis from './Axis.js'
import type * as Chart from './Chart.js'
import type * as Curve from './Curve.js'
import type * as Fill from './Fill.js'
import type * as Look from './Look.js'
import type * as Marker from './Marker.js'
import type * as Offset from './Offset.js'
import type * as Theme from './Theme.js'
import type { Slice } from './internal/circle.js'
import type { Disc } from './internal/round.js'
import * as Track from './internal/track.js'

/**
 * The attributes of an element. A paint becomes a color, its opacity, and a
 * class for the dark.
 */
export type Attributes = Record<
  string,
  Theme.Paint | number | string | undefined
>

/** An element of the picture, with its text or with the elements inside it. */
export type Shape = [
  name: string,
  attributes: Attributes,
  content?: string | readonly Shape[] | undefined,
  /** The letters of a text, for the parts that measure it. */
  type?: Theme.Type | undefined,
  /**
   * The values that it shows, when it is no `shape` of an entry: a line, a
   * point, or a label.
   */
  entries?: readonly Entry[],
]

/** A box in pixels, from its top left corner. */
export type Rect = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
]

/**
 * One value of a bar, a line, or an area, or one item of a cell mark or of a
 * dot mark.
 */
export type Entry = {
  /** The position on the base axis. */
  readonly at: number
  /**
   * The place of the value in pixels. A point of a line has no width and no
   * height.
   */
  box?: Rect | undefined
  /** The place of its point in the picture, from 1, on a line of a radar. */
  dot?: number | undefined
  /** The first end of a range that a line does not draw. */
  first?: number | undefined
  /** The end of the last part of the stack, or 0. */
  from: number
  /** The field, or both fields of a range. */
  readonly field: string
  /**
   * The place of a part, of a node, or of a link in its data, from 0. It can
   * have no row.
   */
  readonly index?: number | undefined
  /**
   * The color of words inside its shape. Without it, the words have a line
   * around them.
   */
  ink?: Theme.Paint | undefined
  /**
   * The names of the fields that place an item, and of the one that sets its
   * size.
   */
  fields?: readonly [x: string, y: string, size?: string] | undefined
  /** The names of its line and of its row. A motion sets them. */
  id?: readonly [line: string, row: string] | undefined
  /** Whether two fields hold its ends. */
  readonly isRange?: boolean | undefined
  /** The kind of an item. A bar, a line, and an area have none. */
  readonly kind?: 'cell' | 'dot' | undefined
  /** The number of its mark, from 1. A stack sets it. */
  mark?: number | undefined
  /** The middle of an item on both axes, in units of the data. */
  readonly place?: readonly [x: number, y: number] | undefined
  /** The row of the data that holds the value. */
  readonly row: Chart.Row
  /** The place of its series in the scene, from 0. */
  readonly series: number
  /**
   * The place of its shape in the picture, from 1. A line has one shape for all
   * of its values.
   */
  shape?: number | undefined
  /**
   * The place of the value between the smallest and the largest one, from 0 to
   * 1.
   */
  share?: number | undefined
  /** The number behind the diameter of a dot. */
  size?: number | undefined
  /** Its part of a ring in pixels. */
  slice?: Slice | undefined
  /** The place of a bar beside others. */
  slot?: number | undefined
  /** The name of the stack of an area. The slot names the one of a bar. */
  stack?: string | undefined
  /**
   * The end of the value on the axis. In a stack, it lies above the last part.
   */
  to: number
  /** The number of the row. A range has its length. */
  readonly value: number
}

/** One value that a tooltip shows. */
export type Reading = {
  /** The box of its shape in pixels. A value without a box is a point. */
  readonly box?: Rect | undefined
  /**
   * The place of the line that its point moves along, from 1. A point of 0
   * stands still.
   */
  readonly line?: number | undefined
  /** The word for the value. Without it, the series names it. */
  readonly name?: string | undefined
  /** The place of its row in the data, from 0. */
  readonly row: number
  /** The place of its series in the scene. */
  readonly series?: number | undefined
  /** The place of its shape in the picture, from 1. */
  readonly shape?: number | undefined
  /** The value as a text. */
  readonly text: string
  /** The value as a number. */
  readonly value: number
  /** The place of the value from the left, in pixels. */
  readonly x: number
  /** The place of the value from the top, in pixels. */
  readonly y: number
}

/** A position that a reader can choose. */
export type Stop = {
  /** The position on the base axis, in units of the data. */
  readonly at: number
  /** The number of its values. */
  readonly count?: number | undefined
  /** Whether its values have a sum. */
  readonly hasTotal?: boolean | undefined
  /**
   * Returns the values, and the words above them. A chart can have thousands of
   * stops.
   */
  readonly read: () => {
    /** The values, in the order of the panel. */
    readonly readings: readonly Reading[]
    /** The name of the position, such as a month. */
    readonly title: string
    /** The sum of a stack. */
    readonly total?: string | undefined
  }
  /** The box of a position with one mark, in pixels. */
  readonly box?: Rect | undefined
  /** The place of the shape of such a position, from 1. */
  readonly shape?: number | undefined
  /** The place of the position from the left, in pixels. */
  readonly x: number
  /** The place of the position from the top, in pixels. */
  readonly y: number
}

/** How a reader points at a chart without straight axes. */
export type Round = {
  /**
   * What counts: the nearest angle, the nearest radius, or the shape below the
   * pointer.
   */
  readonly aim: 'angle' | 'radius' | 'shape'
  /**
   * The center and the radius of the circle. The radius is 0 without a circle.
   */
  readonly center: readonly [x: number, y: number, radius: number]
  /** Whether the last stop meets the first one. */
  readonly isChain?: boolean | undefined
  /** Whether a line from the center shows the position, as in a radar. */
  readonly hasRule?: boolean | undefined
  /** Whether the other shapes become pale. */
  readonly hasVeil?: boolean | undefined
  /** Whether a position holds several values. */
  readonly isShared?: boolean | undefined
  /**
   * The number of stops in each ring of a chart with several pies, from the
   * last ring on.
   */
  readonly rings?: readonly number[] | undefined
  /** The positions that a reader can choose, in their order. */
  readonly stops: readonly Stop[]
}

/** The two axes of a mark, and its values. */
export type Source = [
  base: Axis.Track,
  values: Axis.Track,
  entries: readonly Entry[],
  /** Every position, when some of them have no value. */
  positions?: readonly number[] | undefined,
  /**
   * Every entry of a mark that joins its gaps in a stack. A later mark can fill
   * one of them.
   */
  gaps?: readonly Entry[] | undefined,
  /** The rows that the mark reads. */
  data?: readonly Chart.Row[],
  /**
   * Every entry of a line or of an area, also the ones without a value or
   * outside a range.
   */
  every?: readonly Entry[],
  /**
   * The number of lines and bars before a mark with dots or cells. Such a mark
   * joins the list late, and a reader meets it in its own order.
   */
  place?: number,
] & {
  /** Returns the runs of a line or of an area, after every mark. */
  runsOf?: (() => Groups) | undefined
}

/** The runs of each series. A gap in the data ends a run. */
export type Groups = ReadonlyMap<number, Runs>
/** Lists of values that follow each other without a gap. */
export type Runs = readonly (readonly Entry[])[]

/**
 * The runs that a range shows, the runs whose points can have a mark, and the
 * curve.
 */
export type Shown = readonly [shown: Runs, all: Runs, curve: Curve.Curve]

/**
 * Two ends in units of an axis. An infinite one reaches the edge of the plot.
 */
export type Pair = readonly [from: number, to: number]

/** The values of a rule, a text, a dot, or a cell on its two axes. */
export type Spot = readonly [
  across: Axis.Track,
  down: Axis.Track,
  x: Pair,
  y: Pair,
  isCell: boolean,
]

/** What a chart that zooms shows. */
export type Zoom = {
  /** The axes that a reader can enlarge. The first one has the brush. */
  readonly axes: readonly Zoomed[]
  /** The place of the brush. */
  brush?: Rect | undefined
  /** The ends that fit the visible rows, by the name of each axis. */
  readonly goals: Readonly<Record<string, Pair>>
}

/** An axis that a reader can enlarge. A name has its place as its value. */
export type Zoomed = {
  /** The first and the last value. */
  readonly full: Pair
  /** The shortest range. */
  readonly least: number
  /** The name of the axis, such as `x`. */
  readonly name: string
  /** The part that the chart shows. */
  readonly range: Pair
  /** The axis with its data. */
  readonly track: Axis.Track
}

/**
 * What the values of one name share: their color and their sample in the
 * legend.
 */
export type Series = {
  /** The shape of its dots. The legend repeats it. */
  readonly dot?: Marker.Marker | undefined
  /** The color of its shapes. */
  fill: Theme.Paint
  /** The place in the palette that the chart keeps for the name. */
  hue?: number | undefined
  /** The paint of its first mark. The legend repeats it. */
  readonly look?: Look.Look | undefined
  /** The name in the legend and in a tooltip. */
  readonly name: string
  /**
   * A wide sample in the legend, such as the one of `Legend.ramp`. It writes
   * its own texts.
   */
  sample?:
    | {
        /** Draws the sample beside its name, from a place in pixels. */
        readonly draw: (
          x: number,
          middle: number,
          name: string,
        ) => readonly Shape[]
        /** The width of the sample, and then the one of each text beside it. */
        readonly widths: readonly [sample: number, ...texts: number[]]
      }
    | undefined
  /** Its colors. The function `Legend.ramp` shows them in the legend. */
  scale?: Fill.Shades | undefined
  /** Draws the sample in the legend. Without it, the legend shows a box. */
  symbol?: Marker.Marker | undefined
}

/**
 * A chart with everything that its parts know about it. `Chart.layout` returns
 * it.
 */
export type Scene = {
  /** The options of each axis by its name. */
  readonly axes?: Readonly<Record<string, Axis.Axis | undefined>> | undefined
  /** What the scene comes from. */
  readonly chart: Chart.Heading
  /** The rows of the chart. */
  readonly data: readonly Chart.Row[]
  /** What the marks without straight axes share. */
  disc?: Disc | undefined
  /** The space of the legend below the axis. */
  below: number
  /**
   * Returns the place in `stage.positions` that a pointer means. Without it,
   * the nearest position on the base axis answers.
   */
  find?:
    | ((
        stage: { readonly positions: readonly number[]; readonly scene: Scene },
        x: number,
        y: number,
      ) => number)
    | undefined
  /**
   * The space of the axes below the plot. Only the frame of `Axes.create` sets
   * it.
   */
  foot?: number | undefined
  /**
   * Places the header and the axes. The chart, the theme, or the first mark
   * brings it.
   */
  frame: Axes.Frame
  /** The opacity of the box behind a text. */
  boxes?: Map<Shape, number> | undefined
  /** Space below the plot for the labels of bars that hang down. */
  hang: number
  /**
   * Pixels. It has the height that the chart asks for, or the frame decides.
   */
  height: number
  /**
   * The number of rules, dots, and other marks without a value for each
   * position.
   */
  itemCount?: number | undefined
  /** The words for a chart without lines and bars, such as `with 4 items`. */
  items?: string | undefined
  /** The words for the marks in the description, with a capital. */
  kind?: string | undefined
  /**
   * Take the place of the motion for some of the marks. The function
   * `Marks.moved` adds one.
   */
  drives?: ((start: unknown) => void)[] | undefined
  /** The end of each stack, by its slot, its position, and its sign. */
  readonly lasts: Map<string, Entry>
  /**
   * Whether the values grow to the right. The function `Axes.level` sets it.
   */
  readonly isLevel?: boolean | undefined
  /**
   * Returns the axes in the order of their first use. The function `Axes.level`
   * sets it.
   */
  readonly order?:
    | ((scene: Scene) => readonly (readonly [string, Axis.Track])[])
    | undefined
  /** Paints the marks without a paint of their own. The theme sets it. */
  look?: Look.Look | undefined
  /** The box of each name in the legend, in the order of the series. */
  named?: readonly Rect[] | undefined
  /** The space that fixes the plot. The function `Axes.create` takes it. */
  readonly margin?: Axis.Sides | undefined
  /** The marks of the chart. */
  readonly marks: readonly unknown[]
  /**
   * Measures the labels of the bars again, when a later mark changed their
   * stacks.
   */
  measures?: (() => void)[] | undefined
  /** The place of each series, by its color and its name. */
  readonly names: Map<string, number>
  /**
   * Space on the card outside the axes, such as a legend on the right. `least`
   * is the smallest height that it needs. Only the frame of `Axes.create` reads
   * it.
   */
  outside?: (Axis.Sides & { readonly least?: number | undefined }) | undefined
  /** The labels that leave when they would cover another text. */
  optional?: Set<Shape> | undefined
  /**
   * How the stack of each mark adds up, by the number of the mark. `stack` is a
   * shared one.
   */
  offsets?:
    | Map<number, Offset.Offset & { readonly stack?: string | undefined }>
    | undefined
  /** The area of the marks. */
  plot: Rect
  /**
   * The frame of polar axes. It keeps its place beside a mark that brings
   * another one.
   */
  readonly polar?: Axes.Frame | undefined
  /** Changes what a key of the slider does. */
  press?: ((event: KeyboardEvent) => void) | undefined
  /**
   * Space past the bars for their labels. Only the frame of `Axes.create` reads
   * it.
   */
  room?: { left: number; right: number } | undefined
  /** The stops of a chart without straight axes. Its frame sets them. */
  round?: Round | undefined
  /** The series in the order of their first use. */
  readonly series: Series[]
  /** Runs after every mark. `runLate` adds a step. */
  settle?: (() => void) | undefined
  /** The elements of the picture, from the back to the front. */
  readonly shapes: Shape[]
  /** The values of each mark. */
  readonly sources: Source[]
  /** The values of the marks without a value for each position. */
  spots?: Spot[] | undefined
  /** The texts, which lie above every other shape. */
  readonly texts: Shape[]
  /** The colors, the fonts, and the sizes. */
  readonly theme: Theme.Theme
  /** One sentence for a reader who does not see the chart. */
  title: string
  /** The axes in the order of their first use, by their name. */
  readonly tracks: Record<string, Axis.Track>
  /**
   * Returns what a range shows of the runs. `place` gives the entries of a run
   * their boxes, and `hasLabels` states that each entry needs one.
   */
  trim?:
    | ((
        source: Source,
        all: Runs,
        curve: Curve.Curve,
        place: (run: readonly Entry[]) => void,
        hasLabels: boolean,
      ) => Shown)
    | undefined
  /** The width of the picture in pixels. */
  readonly width: number
  /**
   * Returns the area that shows a path with these attributes, in place of the
   * plot.
   */
  window?: ((style: Attributes) => Rect) | undefined
  /**
   * Writes the gradients and the patterns of a picture. `addServer` sets it.
   */
  writeServers?:
    | ((
        scene: Scene,
        open: (shape: Shape) => string,
        body: string,
      ) => readonly [servers: string, body: string])
    | undefined
  /** What a reader can enlarge. The function `Axes.zoom` sets it. */
  zoom?: Zoom | undefined
}

/** An axis of a drawn chart. */
export type AxisScale = {
  /**
   * Returns the value at a pixel: a name, a number, or milliseconds since 1970.
   * A pixel outside the axis has the value of its end.
   */
  readonly invert: (px: number) => number | string
  /** Returns the pixel of a value, or `undefined` for an unknown name. */
  readonly px: (value: Date | number | string) => number | undefined
  /** The pixels at the two ends. */
  readonly range: readonly [from: number, to: number]
  /**
   * Returns the value nearest to a pixel: one of the data, or one with a label.
   */
  readonly snap: (
    px: number,
    to?: 'data' | 'ticks',
  ) => number | string | undefined
  /** The values with a label. */
  readonly ticks: readonly (number | string)[]
}

/**
 * Returns an axis of a drawn chart, in pixels of the chart.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Scene } from 'mazuma'
 *
 * const scene = Chart.layout({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'revenue' })],
 * })
 * const months = Scene.scaleOf(scene, 'x')
 * months?.ticks
 * // ['Jan', 'Feb']
 * months?.invert(600)
 * // 'Feb'
 * ```
 *
 * @param scene - The result of `Chart.layout`, or the scene of a part.
 * @param name - The name of the axis, such as `x` or `y2`.
 * @returns The axis, or `undefined` for a name that the chart does not have.
 */
export function scaleOf(scene: Scene, name: string): AxisScale | undefined {
  const track = scene.tracks[name]
  if (!track) return undefined
  const { hi, labels, lo, names, range, scale } = track
  const all = [...names.keys()]
  /**
   * Returns the value at a place of the axis. An axis with names counts them
   * from 0.
   */
  const valueOf = (at: number) => (scale.isBand ? (all[at] ?? '') : at || 0)
  const at = (value: Date | number | string) => {
    if (scale.isBand) return names.get(`${value}`)
    return scale.read
      ? scale.read(track, value instanceof Date ? Number(value) : value)
      : Number(value)
  }
  const data = scene.sources.flatMap(([base, values, entries]) => [
    ...(base === track ? entries.map((entry) => entry.at) : []),
    ...(values === track ? entries.map((entry) => entry.to) : []),
  ])
  return {
    invert(px) {
      // Each half of the axis is closer to the pixel than the last one. This
      // also holds for a scale that bends its values.
      let [low, high] = [lo, hi]
      const isUp = range[1] > range[0]
      for (let i = 0; i < 60; i++) {
        const middle = (low + high) / 2
        if (Track.px(track, middle) < px === isUp) low = middle
        else high = middle
      }
      return valueOf(
        scale.isBand
          ? Math.min(Math.max(Math.round(low), 0), all.length - 1)
          : low,
      )
    },
    px(value) {
      const place = at(value)
      return place === undefined || Number.isNaN(place)
        ? undefined
        : Track.px(track, place)
    },
    range,
    snap(px, to = 'data') {
      const far = (place: number) => Math.abs(Track.px(track, place) - px)
      const places = to === 'ticks' ? labels.map(([, place]) => place) : data
      if (!places.length) return undefined
      return valueOf(
        places.reduce((near, place) => (far(place) < far(near) ? place : near)),
      )
    },
    ticks: labels.map(([, place]) => valueOf(place)),
  }
}
