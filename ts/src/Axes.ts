/**
 * @module The axes of a chart: with every option, level, around a circle, or
 * with a range.
 */
import type * as Axis from './Axis.js'
import type * as Chart from './Chart.js'
import type * as Controls from './Controls.js'
import type * as Ends from './Ends.js'
import type * as Scene from './Scene.js'
import { hold, place } from './internal/brush.js'
import * as Circle from './internal/circle.js'
import * as Cut from './internal/cut.js'
import type { Placer } from './internal/cut.js'
import { frame } from './internal/frame.js'
import { areaOf, drawGrid, titleOf } from './internal/polarGrid.js'
import * as Round from './internal/round.js'
import type { Wheel } from './internal/wheel.js'

/**
 * Decides the height, the area of the marks, and the pixels of the axes. It
 * returns a function that draws the card, the gridlines, and the labels. The
 * usual one is `upright`.
 */
export type Frame = (
  scene: Scene.Scene,
  heading: Chart.Heading,
) => (() => void) | void

/**
 * The options of each axis by its name. The functions `Axes.create` and
 * `Axes.level` take more of them, and they bring a frame. Another frame can
 * place the marks without straight axes.
 */
export type Axes = {
  readonly [name: `${'x' | 'y'}${string}`]: Axis.Axis | undefined
  /** Places the axes. The function `Axes.create` brings one. */
  readonly frame?: Frame | undefined
  /**
   * Whether the values grow to the right. The function `Axes.level` sets it.
   */
  readonly isLevel?: boolean | undefined
  /** The space that fixes the plot, in pixels. */
  readonly margin?: Axis.Sides | undefined
}

/** Draws the whole axis below the plot, and lets a reader move the range. */
export type Brush = Placer & {
  /**
   * Moves the range with the handles, with the part between them, and with
   * keys.
   */
  readonly hold: Controls.Control
}

/**
 * Takes titles, sides, turned labels, and more than two axes. A chart without
 * this function takes the options of `Axis.Axis` alone, and it loads less code.
 *
 * @example
 * ```ts
 * import { Axes, Axis, Chart, Format, Marks } from 'mazuma'
 *
 * Chart.toSvg({
 *   axes: Axes.create({
 *     y: { side: 'left', title: Axis.title('Revenue') },
 *     y2: { format: Format.number('.0%') },
 *   }),
 *   data: [
 *     { month: 'Jan', refunds: 0.02, revenue: 41200 },
 *     { month: 'Feb', refunds: 0.04, revenue: 38900 },
 *   ],
 *   marks: [
 *     Marks.bar({ x: 'month', y: 'revenue' }),
 *     Marks.line({ axis: { y: 'y2' }, x: 'month', y: 'refunds' }),
 *   ],
 * })
 * ```
 *
 * @param options - The options of each axis by its name. A name that starts
 * with `x` is level, and `y` is upright.
 * @param space - The space between the card and the marks.
 * @returns A value for `axes` of a chart.
 */
export function create(
  options: create.Options = {},
  space: create.Space = {},
): Axes {
  return {
    ...optionsOf(options, space),
    frame,
  }
}

export declare namespace create {
  type Options = {
    readonly [name: `${'x' | 'y'}${string}`]:
      | (Axis.Axis & Axis.Extra & Range)
      | undefined
  }
  type Range = {
    /**
     * Decides the range before the ends take round values, such as `Ends.free`.
     * Without it, bars start at zero, and a line follows its data.
     */
    readonly ends?: Ends.Ends | undefined
  }
  type Space = {
    /**
     * Fixes the pixels between the card and the marks. The labels lie in this
     * space.
     */
    readonly margin?: number | Partial<Axis.Sides> | undefined
  }
}

/**
 * Lets the values grow to the right, and puts the names on the left. It takes
 * the place of `Axes.create`. `x` of each mark then holds the numbers.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Marks } from 'mazuma'
 *
 * Chart.toSvg({
 *   axes: Axes.level(),
 *   data: [
 *     { country: 'Norway', visits: 5200 },
 *     { country: 'Chile', visits: 3100 },
 *   ],
 *   marks: [Marks.bar({ x: 'visits', y: 'country' })],
 * })
 * ```
 *
 * @param options - The options of each axis by its name, as in `Axes.create`.
 * @param space - The space between the card and the marks.
 * @returns A value for `axes` of a chart.
 */
export function level(
  options: create.Options = {},
  space?: create.Space,
): Axes {
  return { ...create(options, space), isLevel: true, order } as Axes
}

/**
 * Turns the two axes into an angle and a radius. The marks of such a chart are
 * `Marks.polarArea`, `Marks.polarBar`, and `Marks.polarLine`. Rings leave a
 * quarter of the circle to their names.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Marks } from 'mazuma'
 *
 * Chart.toSvg({
 *   axes: Axes.polar({ y: { domain: [0, 100], ticks: 4 } }),
 *   data: [
 *     { score: 80, skill: 'Speed' },
 *     { score: 64, skill: 'Range' },
 *     { score: 72, skill: 'Price' },
 *   ],
 *   marks: [Marks.polarLine({ x: 'skill', y: 'score' })],
 * })
 * ```
 *
 * @param options - The options of each axis by its name, as in `Axes.create`.
 * @param space - The form of the circle, and the axis that runs around it.
 * @returns A value for `axes` of a chart.
 */
export function polar(
  options: create.Options = {},
  space: polar.Options = {},
): Axes {
  const { angle = 'x', isLevel, margin, start = 90 } = space
  const ring = angle === 'y' ? { end: start - 270, inner: 0.25 } : {}
  const known = Object.entries(space).filter(
    ([, option]) => option !== undefined,
  )
  const circle: polar.Options = { ...ring, ...Object.fromEntries(known) }
  const frame: Frame = (scene, heading) => {
    const disc = Round.open(scene)
    disc.heights = [(width) => Math.min(width, 340)]
    disc.circle = circle
    disc.isSingle = space.isSingle
    const usual = angle === 'x' ? 'Radar chart' : 'Radial bar chart'
    scene.title = titleOf(scene, heading.title, usual)
    const drawCard = Round.frame(scene, heading)
    // The marks around a circle have these two axes alone.
    const { x, y } = scene.tracks as Record<'x' | 'y', Axis.Track>
    const [around, along] = angle === 'x' ? [x, y] : [y, x]
    for (const [name, track] of [
      ['x', x],
      ['y', y],
    ] as const)
      track.extra?.labels?.(scene, {
        extra: track.extra,
        isExact: track === scene.sources[0]?.[1],
        isLevel: name === 'x',
        name,
        offset: 0,
        side: 'bottom',
        space: 0,
        track,
      })
    // Words in the middle of the circle find it in the same space.
    disc.area = (plot) =>
      circle.outer === undefined ? areaOf(scene, around, plot) : plot
    const [center, reach] = Circle.fit(circle, disc.area(scene.plot))
    const [from, to] = Circle.endsOf(circle)
    const outer = (circle.outer ?? 1) * reach
    const wheel: Wheel = {
      angle: around,
      bars: disc.bars ?? new Set(),
      center,
      end: to,
      inner: (circle.inner ?? 0) * reach,
      outer,
      radius: along,
      start: from,
    }
    disc.wheel = wheel
    disc.center = [...center, outer]
    // A pale area under a line fades from the top, also when the values lie on
    // the level axis.
    Object.assign(scene, { isLevel: false })
    return () => {
      drawCard()
      drawGrid(scene, wheel, circle.labelAngle)
    }
  }
  return {
    ...optionsOf(options, { margin }),
    frame,
    isLevel,
    polar: frame,
  } as Axes
}

export declare namespace polar {
  type Options = Circle.Circle &
    create.Space & {
      /**
       * The axis that runs around the circle: `x` for a radar or a rose, `y`
       * for rings.
       * @default 'x'
       */
      readonly angle?: 'x' | 'y' | undefined
      /**
       * Whether a reader points at one value, and not at each one of an angle
       * or of a ring.
       */
      readonly isSingle?: boolean | undefined
      /** Whether `x` holds the values. Without it, `y` does. */
      readonly isLevel?: boolean | undefined
      /**
       * The angle of the values on the radius. Without it, they stand at the
       * start.
       */
      readonly labelAngle?: number | undefined
    }
}

/**
 * Shows a part of an axis. A reader changes the range when the chart has the
 * part `Parts.explore`.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Marks } from 'mazuma'
 *
 * Chart.toSvg({
 *   axes: Axes.zoom({ range: ['Feb', 'Mar'] }, Axes.level()),
 *   data: [
 *     { month: 'Jan', orders: 412 },
 *     { month: 'Feb', orders: 389 },
 *     { month: 'Mar', orders: 530 },
 *   ],
 *   marks: [Marks.bar({ x: 'orders', y: 'month' })],
 * })
 * ```
 *
 * @param options - The range, and how it changes the axes.
 * @param axes - The other options of the axes, such as the ones of
 * `Axes.create`.
 * @returns A value for `axes` of a chart.
 */
export function zoom(options: zoom.Options = {}, axes: Axes = {}): Axes {
  return Cut.withFrame(options, axes)
}

export declare namespace zoom {
  type Options = Omit<Cut.Options, 'brush'> & {
    /** Shows the whole level axis below the plot, such as `Axes.brush`. */
    readonly brush?: Brush | undefined
  }
}

/**
 * Shows the whole axis below the plot, with a window over the visible part. The
 * part `Parts.explore` lets a reader move it. A picture shows it too.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Marks, Parts } from 'mazuma'
 *
 * Chart.mount(document.body, {
 *   axes: Axes.zoom({ brush: Axes.brush, range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', orders: 120 },
 *     { month: 'Feb', orders: 98 },
 *     { month: 'Mar', orders: 143 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'orders' })],
 *   parts: [Parts.explore([])],
 * })
 * ```
 */
export const brush: Brush = { hold, place }

/**
 * Moves the options that only a frame reads into `extra`, and completes the
 * margin.
 */
function optionsOf(options: create.Options, room: create.Space): Axes {
  const { margin } = room
  const own = Object.entries(options).map(([name, axis]) => {
    // The scale writes its own list of labels.
    const { labels: _, ...rest } = axis ?? {}
    return [name, { ...rest, extra: axis ?? {} }]
  })
  const none = { bottom: 0, left: 0, right: 0, top: 0 }
  const space =
    typeof margin === 'number'
      ? { bottom: margin, left: margin, right: margin, top: margin }
      : margin && { ...none, ...margin }
  return { ...Object.fromEntries(own), margin: space }
}

/**
 * Returns the axes in the order of their first use. The level axis of a mark is
 * the first one.
 */
function order(scene: Scene.Scene): readonly (readonly [string, Axis.Track])[] {
  const { sources, tracks } = scene
  const all = Object.entries(tracks)
  const known = new Set<Axis.Track>()
  // A mark of a level chart makes its upright axis first.
  for (const [base, values] of sources) {
    const at = all.findIndex(([, track]) => track === base)
    const [own, next] = all.slice(at, at + 2)
    if (own && next && next[1] === values && !known.has(base))
      all.splice(at, 2, next, own)
    known.add(base)
  }
  return all
}
