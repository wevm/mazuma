/** @module What one axis shows: its title, its labels, and its range. */
import type * as Format from './Format.js'
import type * as Scale from './Scale.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import { dataOf, ends } from './internal/ends.js'
import { writeInside } from './internal/extent.js'
import { sizesOf } from './internal/frame.js'
import { draw, reachOf, setLabels, spaceOf } from './internal/labels.js'
import type { Job } from './internal/labels.js'
import { isMeasure } from './internal/scene.js'
import * as Text from './internal/text.js'

/** The options that every frame reads. */
export type Axis = {
  /** The two ends. Without one of them, the end follows the data. */
  domain?: readonly [low: number | null, high: number | null] | undefined
  /** Writes the values, such as `Format.number('$,.2f')`. */
  format?: Format.Format | undefined
  /** The options that the function `Axes.create` adds. */
  readonly extra?: Extra | undefined
  /**
   * Whether the axis has gridlines. Without it, the first axis that measures
   * has them.
   */
  readonly grid?: boolean | undefined
  /** Whether the axis has no labels. The plot then takes their space. */
  readonly hidden?: boolean | undefined
  /** How the axis reads its values. Without it, the mark decides. */
  readonly scale?: Scale.Scale | undefined
  /** The number of steps that the axis aims for. @default 3 */
  ticks?: number | undefined
}

/**
 * The options of an axis that only this frame reads. The function `Axes.create`
 * takes them.
 */
export type Extra = {
  /**
   * Places the labels in another way, such as `Axis.labels({ keep: 'even' })`.
   */
  readonly labels?: Labels | undefined
  /** The space before the first value and after the last one, in pixels. */
  readonly padding?: number | readonly [first: number, last: number] | undefined
  /** Whether the axis turns around. @default false */
  readonly reverse?: boolean | undefined
  /**
   * The side of the plot. A second axis takes the side opposite to the first
   * one.
   */
  readonly side?: Side | undefined
  /**
   * The space beside the plot in pixels. Without it, the labels and the title
   * decide.
   */
  readonly size?: number | undefined
  /** The words beside the axis, such as `Axis.title('Revenue')`. */
  readonly title?: Title | undefined
}

/** Returns the range of an axis, before its ends take round values. */
export type Ends = (
  scene: Scene.Scene,
  track: Track,
) => readonly [least: number, most: number]

/** The options of an axis, and what the marks and the scale add to them. */
export type Track = Omit<Axis, 'scale'> & {
  /** The space of one position, in units of the axis. @default 1 */
  band?: number | undefined
  /**
   * The positions of cells between the names. Each one takes the space of a
   * bar.
   */
  cells?: readonly number[] | undefined
  /**
   * Moves a value to a space where the axis is straight. A scale can replace
   * it.
   */
  bend: (value: number) => number
  /**
   * The smallest distance of two positions in units of the data, when `band`
   * differs from it.
   */
  gap?: number | undefined
  /**
   * Cuts the box of a bar at the edges of the plot, and returns whether nothing
   * is left. Only an axis that shows a part of its values has it. The function
   * `Axes.zoom` sets it.
   */
  cut?: ((entry: Scene.Entry) => boolean) | undefined
  /** Positions that decide the ticks as all of them do. A gesture sets them. */
  few?: readonly number[] | undefined
  /**
   * Returns the range before the ends take round values. Without it, the range
   * is the bars.
   */
  ends?: Ends | undefined
  /**
   * The places of the marks, from 0, that need no zero: lines, and values with
   * two ends.
   */
  free?: Set<number> | undefined
  /** The last value of the axis. */
  hi: number
  /** Moves the two ends away from the edges of the plot. */
  inset?: ((track: Track) => void) | undefined
  /** Whether whole numbers on the axis look like years. */
  isYears?: boolean | undefined
  /** The labels with their values. */
  labels: (readonly [text: string, at: number])[]
  /** The first value of the axis. */
  lo: number
  /** The place of each name, in the order of the first use. */
  readonly names: Map<string, number>
  /**
   * The space before the first position and after the last one, in pixels. A
   * line needs it for its width. Bars have space of their own, so they set it
   * to 0.
   */
  pad?: number | undefined
  /**
   * Values of marks without an entry, such as a rule. The range of the axis
   * holds them.
   */
  points?: number[] | undefined
  /** The pixels of the two ends. */
  range: readonly [from: number, to: number]
  /**
   * How the axis reads its values. The first mark on it decides without an own
   * one.
   */
  readonly scale: Scale.Scale
  /**
   * Returns the range of an axis with shares from 0 to 1. A stack of the whole
   * axis sets it.
   */
  share?:
    | ((least: number, most: number) => readonly [least: number, most: number])
    | undefined
  /** The names of the bars beside each other. */
  readonly slots: Map<string, number>
  /**
   * Moves a value back from the space of `bend`. Only a scale that bends its
   * values sets it.
   */
  straighten?: ((value: number) => number) | undefined
  /** The distance between two bars in pixels. */
  step?: number | undefined
  /** The axis before a range changed it. Its labels keep their space. */
  whole?: Track | undefined
}

/** A side of the plot. */
export type Side = 'bottom' | 'left' | 'right' | 'top'

/** The space on each side of the plot in pixels. */
export type Sides = Record<Side, number>

/** One axis with its place. */
export type Seat = {
  /** The options that this frame reads. */
  readonly extra: Extra
  /** Whether the axis runs from left to right. */
  readonly isLevel: boolean
  /**
   * Whether the axis measures values. Its labels then stay exactly at their
   * numbers.
   */
  readonly isExact: boolean
  /**
   * Whether it is the first such axis, or an upright one. It has a grid then.
   */
  readonly isFirst?: boolean | undefined
  /** The name of the axis, such as `x` or `y2`. */
  readonly name: string
  /** The distance from the plot to this axis. */
  offset: number
  /** The side of the plot where its labels lie. */
  readonly side: Side
  /** The space that the axis takes. */
  space: number
  /** The axis with its data. */
  readonly track: Track
}

/** Places and draws the labels of an axis. */
export type Labels = (
  scene: Scene.Scene,
  seat: Seat,
) => {
  /** Writes the labels. */
  readonly draw: () => void
  /**
   * Returns the space past the left and the right side that turned labels need.
   */
  readonly reach?: (() => readonly [left: number, right: number]) | undefined
  /** Returns the space beside the plot. `width` is the one of the plot. */
  readonly space: (width: number) => number
}

/** Places and draws the title of an axis. */
export type Title = {
  (
    scene: Scene.Scene,
    seat: Seat,
  ): {
    /** Writes the title. */
    readonly draw: () => void
    /** The space beside the plot, on the side of the axis. */
    readonly space: number
    /** The space above the plot. */
    readonly top?: number | undefined
  }
  /** The words of the title. A tooltip names the values of a dot with them. */
  readonly text?: string | undefined
}

/**
 * Names an axis. An upright axis has its title on top of its labels, where it
 * reads level.
 *
 * @example
 * ```ts
 * import { Axes, Axis, Bar, Chart } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ y: { title: Axis.title('Revenue') } }),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @param text - The words of the title.
 * @param options - The direction of the title.
 * @returns A title for `title` of an axis.
 */
export function title(text: string, options: title.Options = {}): Title {
  const { isTurned = false } = options
  const title: Title = (scene, seat) => {
    const { axis: type } = sizesOf(scene)
    const [size, line, , , toCase] = type as Theme.Type
    const { isLevel, side } = seat
    const isBeside = isLevel || isTurned
    return {
      draw() {
        const {
          plot: [x, y, across, down],
        } = scene
        const far = seat.offset + seat.space
        const isLeft = side === 'left'
        const place = (left: number, low: number, anchor?: string) =>
          writeInside(scene, toCase?.(text) ?? text, left, low, type, {
            'text-anchor': anchor,
            fill: scene.theme.quiet,
          })
        if (side === 'bottom')
          return place(x + across / 2, y + down + far - size * 0.25, 'middle')
        if (side === 'top')
          return place(x + across / 2, y - far + size * 0.8, 'middle')
        if (!isTurned)
          return place(
            isLeft ? x - far : x + across + far,
            y - line,
            isLeft ? undefined : 'end',
          )
        const left = isLeft ? x - far + size * 0.8 : x + across + far
        return Text.write(
          scene,
          toCase?.(text) ?? text,
          left,
          y + down / 2,
          type,
          {
            'text-anchor': 'middle',
            transform: Text.turn(-90, left, y + down / 2),
            fill: scene.theme.quiet,
          },
        )
      },
      space: isBeside ? line + 4 : 0,
      top: isBeside ? 0 : line + 4,
    }
  }
  return Object.assign(title, { text })
}

export declare namespace title {
  type Options = {
    /**
     * Whether the title of an upright axis reads from bottom to top beside its
     * labels.
     * @default false
     */
    readonly isTurned?: boolean | undefined
  }
}

/**
 * Lets the axis follow the data, also below bars.
 *
 * @example
 * ```ts
 * import { Axes, Axis, Bar, Chart } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ y: { ends: Axis.free } }),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @param scene - The chart on its way to a picture.
 * @param track - The axis with its data.
 * @returns The range, before its ends take round values.
 */
export function free(
  scene: Scene.Scene,
  track: Track,
): readonly [least: number, most: number] {
  return ends(scene, track, false)
}

/**
 * Lets the axis start at zero, also below a line.
 *
 * @example
 * ```ts
 * import { Axes, Axis, Chart, Line } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ y: { ends: Axis.fromZero } }),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Line.create({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @param scene - The chart on its way to a picture.
 * @param track - The axis with its data.
 * @returns The range, before its ends take round values.
 */
export function fromZero(
  scene: Scene.Scene,
  track: Track,
): readonly [least: number, most: number] {
  return ends(scene, track, true)
}

/**
 * Changes one end or both ends of the data, and keeps them without rounding.
 *
 * @example
 * ```ts
 * import { Axes, Axis, Chart, Line } from '@wevm/sanguine'
 *
 * // Leave a tenth of the largest value free above the line.
 * Chart.toSvg({
 *   axes: Axes.create({
 *     y: { ends: Axis.stretch(null, (most) => most * 1.1) },
 *   }),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Line.create({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @param low - Returns the first end from the smallest value. `null` leaves it
 * to the axis.
 * @param high - Returns the last end from the largest value. `null` leaves it
 * to the axis.
 * @param next - What decides the other ends, such as `Axis.free`.
 * @returns A range for `ends` of an axis.
 */
export function stretch(
  low: ((least: number) => number) | null,
  high: ((most: number) => number) | null,
  next?: Ends,
): Ends {
  return (scene, track) => {
    let [least, most] = dataOf(scene, track)
    if (least > most) [least, most] = [0, track.scale.unit ?? 1]
    const own = [low?.(least), high?.(most)]
    const [lo = own[0], hi = own[1]] = track.domain ?? []
    track.domain = [lo ?? own[0] ?? null, hi ?? own[1] ?? null]
    // An axis with positions alone follows them, and it needs no zero.
    return (next ?? (isMeasure(scene, track) ? ends : dataOf))(scene, track)
  }
}

/**
 * Changes the labels of an axis: their angle, their lines, and the values that
 * have one.
 *
 * @example
 * ```ts
 * import { Axes, Axis, Bar, Chart } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create({ x: { labels: Axis.labels({ rotate: -45 }) } }),
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 * })
 * ```
 *
 * @param options - How the labels stand, and which of them stay.
 * @returns Labels for `labels` of an axis.
 */
export function labels(options: labels.Options): Labels {
  const { isInside, minGap, rotate = 0 } = options
  const angle = (rotate * Math.PI) / 180
  return (scene, seat) => {
    const { isLevel, side, track } = seat
    setLabels(track, options)
    if (track.whole) setLabels(track.whole, options)
    const rises = (side === 'top') !== !!isInside
    const job: Job = {
      ...sizesOf(scene),
      cosine: Math.cos(angle),
      gap: minGap ?? (isLevel ? 4 : 0),
      isLeft: rotate < 0 !== rises,
      options,
      rises,
      rotate,
      scene,
      seat,
      sine: Math.abs(Math.sin(angle)),
    }
    return {
      draw: () => {
        if (track.labels.length) draw(job)
      },
      reach: () => reachOf(job),
      space: (width) => spaceOf(job, width),
    }
  }
}

export declare namespace labels {
  type Options = {
    /** The exact values with a label. Without it, the scale chooses them. */
    readonly at?: readonly number[] | undefined
    /** Shows one label of this many. Without it, as many as fit stay. */
    readonly every?: number | undefined
    /** Whether the labels lie inside the plot. @default false */
    readonly isInside?: boolean | undefined
    /** Whether a long name continues on a new line. @default false */
    readonly isWrapped?: boolean | undefined
    /**
     * The labels that stay when they do not fit beside each other. `all` keeps
     * each one, and `start` and `end` count from an end. `both` keeps the two
     * ends, and `even` keeps equal distances. Without it, a short list of names
     * shortens them.
     */
    readonly keep?: 'all' | 'both' | 'end' | 'even' | 'start' | undefined
    /**
     * The space between two labels in pixels.
     * @default 4 on a level axis, and 0 on an upright one
     */
    readonly minGap?: number | undefined
    /** Degrees, clockwise, from -90 to 90. @default 0 */
    readonly rotate?: number | undefined
    /**
     * The distance between two values with a label. Without it, the scale
     * chooses the values.
     */
    readonly step?: number | undefined
  }
}
