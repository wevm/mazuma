/**
 * @module A layer of a chart, and what changes its order, its paint, its
 * shapes, or its motion.
 */
import type * as Chart from './Chart.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import type { Slice } from './internal/circle.js'
import { each } from './internal/drawn.js'
import type { Moving } from './internal/drawn.js'
import { innerOf } from './internal/identity.js'
import { replace } from './internal/moved.js'
import { veil } from './internal/paint.js'
import type { Start } from './internal/ways.js'

/**
 * A layer of a chart. `Bar.create` and `Line.create` make one. It reads the
 * rows, and tells the axes what it needs. It returns a function that adds the
 * shapes, after the axes have their pixels.
 */
export type Mark = (scene: Scene.Scene) => () => void

/**
 * Draws marks in the order of their layers, and reads them in the order of the
 * list. The first mark then keeps the first color, also when it lies above the
 * others.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Line, Mark } from '@wevm/sanguine'
 *
 * // The line has the first color, and it lies above the bars.
 * Chart.toSvg({
 *   data: [
 *     { goal: 40000, month: 'Jan', revenue: 41200 },
 *     { goal: 42000, month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Mark.layered(
 *       { layer: 1, mark: Line.create({ x: 'month', y: 'goal' }) },
 *       { mark: Bar.create({ x: 'month', y: 'revenue' }) },
 *     ),
 *   ],
 * })
 * ```
 *
 * @param layers - The marks with their layers.
 * @returns A mark for `marks` of a chart.
 */
export function layered(...layers: readonly layered.Layer[]): Mark {
  return (scene) => {
    const drawings = layers.map(({ layer = 0, mark }) => ({
      draw: mark(scene),
      layer,
    }))
    drawings.sort((a, b) => a.layer - b.layer)
    return () => {
      for (const { draw } of drawings) draw()
    }
  }
}

export declare namespace layered {
  type Layer = {
    /** A mark with a larger number lies above the others. @default 0 */
    readonly layer?: number | undefined
    /** The mark, such as `Bar.create({ x: 'month', y: 'revenue' })`. */
    readonly mark: Mark
  }
}

/**
 * A shape in the picture: its geometry in pixels, its colors, and what it
 * shows.
 */
export type Drawn = Partial<Slice> & {
  /** The color of its inside, or of its line. */
  readonly colors: Theme.Paint | undefined
  /** The outline of a path. */
  readonly d: string | undefined
  /**
   * The row of the data. The line of a series has many rows, so it has none
   * here.
   */
  readonly datum: Chart.Row | undefined
  /** The start of its value on the axis, after stacking. */
  readonly from: number | undefined
  /** Pixels. A point has no height. */
  readonly height: number
  /** The name of a slice, of a node, or of a link. */
  readonly label?: string | undefined
  /** The motion of the marks. It is absent for a chart at rest. */
  readonly motion?: Moving | undefined
  /** The name of the series. */
  readonly name: string | undefined
  /** The place of the row in the data, from 0. */
  readonly row: number | undefined
  /** The end of its value on the axis, after stacking. */
  readonly to: number | undefined
  /** The element of SVG, such as `path` or `circle`. */
  readonly type: string
  /** The value in the data. */
  readonly value: number | undefined
  /** Pixels. A point has no width. */
  readonly width: number
  /** The left end in pixels. A point has its middle here. */
  readonly x: number
  /** The top end in pixels. A point has its middle here. */
  readonly y: number
}

/** A shape at one moment of a motion. The keys depend on the mark. */
export type Moved =
  | Moved.Bar
  | Moved.Dot
  | Moved.Line
  | Moved.Rule
  | Moved.Slice

export declare namespace Moved {
  type Opacity = {
    /** From 0 to 1. @default 1 */
    readonly opacity?: number | undefined
  }
  /** A bar, a cell, or a stage of a funnel, as the box around it. */
  type Bar = Opacity & {
    readonly height: number
    readonly width: number
    readonly x: number
    readonly y: number
  }
  /** A dot, or a point of a line. The place is its middle. */
  type Dot = Opacity & {
    readonly diameter: number
    readonly x: number
    readonly y: number
  }
  /**
   * A line or an area. The points are the ones of its path, with those that
   * bend its curves.
   */
  type Line = Opacity & {
    readonly points: readonly (readonly [x: number, y: number])[]
  }
  /** A rule from one place to another. */
  type Rule = Opacity & {
    readonly x1: number
    readonly x2: number
    readonly y1: number
    readonly y2: number
  }
  /**
   * A slice of a pie, or a bar around a circle. The angles are degrees, and the
   * center is x, y.
   */
  type Slice = Opacity & {
    readonly end: number
    readonly inner: number
    readonly outer: number
    readonly start: number
    readonly x: number
    readonly y: number
  }
}

/** One moment of the motion of one shape. */
export type Moment<shape extends Moved = Moved.Bar> = {
  /** The center of a chart without straight axes. */
  readonly center?: readonly [x: number, y: number] | undefined
  /** The number of shapes of this mark that move. */
  readonly count: number
  /** The old shape. It is absent for a shape that enters. */
  readonly from?: shape | undefined
  /** The place of the shape among the ones of its mark, from 0. */
  readonly index: number
  /** Whether the chart appears now, and does not change. */
  readonly isEntry: boolean
  /** The area of the marks. */
  readonly plot: Omit<Moved.Bar, 'opacity'>
  /** The share of the way, from 0 to 1. A curve that overshoots passes 1. */
  readonly progress: number
  /** The new shape. It is absent for a shape that leaves. */
  readonly to?: shape | undefined
}

/**
 * Moves the shapes of a mark with a function. It runs for each shape in each
 * frame, and it returns the shape at this moment. A list of shapes draws each
 * of them, up to eight. `undefined` at the start keeps the motion of the chart.
 * The labels of the mark keep it too.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Mark, Motion } from '@wevm/sanguine'
 *
 * const bars = Bar.create({ x: 'month', y: 'rain' })
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', rain: 48 },
 *     { month: 'Feb', rain: 35 },
 *   ],
 *   marks: [
 *     // Each new bar becomes visible in its place.
 *     Mark.moved(bars, ({ from, progress, to }) =>
 *       to && !from ? { ...to, opacity: progress } : undefined,
 *     ),
 *   ],
 *   parts: [Motion.create()],
 * })
 * ```
 *
 * @param mark - The mark whose shapes move.
 * @param move - Returns the shape at a moment of the motion.
 * @returns A mark for `marks` of a chart.
 */
export function moved<shape extends Moved = Moved.Bar>(
  mark: Mark,
  move: (moment: Moment<shape>) => shape | readonly shape[] | undefined,
): Mark {
  return (scene) => {
    const draw = mark(scene)
    return () => {
      const { drives = [], shapes } = scene
      const mover = drives.length
      const first = shapes.length
      draw()
      for (const shape of shapes.slice(first))
        Object.assign(innerOf(shape), { mover })
      scene.drives = [
        ...drives,
        (start) => replace(scene, start as Start, mover, move),
      ]
    }
  }
}

/**
 * Draws the result of a function in place of each shape of a mark. A shape
 * without a result stays. The library writes every text in a safe form. During
 * a motion, the function runs for each frame, and `motion` has the share of the
 * way.
 *
 * @example
 * ```ts
 * import { Bar, Mark } from '@wevm/sanguine'
 *
 * // A circle at the corner of each bar.
 * const bars = Bar.create({ x: 'month', y: 'revenue' })
 * const dots = Mark.shaped(bars, ({ x, y }) => [
 *   'circle',
 *   { cx: x, cy: y, r: 4 },
 * ])
 * ```
 *
 * @param mark - The mark whose shapes change.
 * @param by - Returns a shape, or `undefined` to keep the one of the mark.
 * @returns A mark for `marks` of a chart.
 */
export function shaped(
  mark: Mark,
  by: (drawn: Drawn) => Scene.Shape | readonly Scene.Shape[] | undefined,
): Mark {
  return each(
    mark,
    (drawn) => {
      const own = by(drawn)
      const shapes =
        own && typeof own[0] === 'string'
          ? [own as Scene.Shape]
          : (own as readonly Scene.Shape[])
      return shapes && ['g', {}, shapes]
    },
    true,
  )
}

/** A color for light and for dark pages, or one color as text for CSS. */
type Color = Theme.Paint | string

/**
 * Paints each shape of a mark with the result of a function. A property that
 * the function leaves out keeps the paint of the mark.
 *
 * @example
 * ```ts
 * import { Bar, Mark } from '@wevm/sanguine'
 *
 * // Each loss is red.
 * const bars = Bar.create({ x: 'month', y: 'profit' })
 * const marks = [
 *   Mark.styled(bars, ({ value = 0 }) => (value < 0 ? { fill: 'red' } : {})),
 * ]
 * ```
 *
 * @param mark - The mark whose shapes change.
 * @param by - Returns the paint of a shape, or `undefined` to keep it.
 * @returns A mark for `marks` of a chart.
 */
export function styled(
  mark: Mark,
  by: (drawn: Drawn) => styled.Style | undefined,
): Mark {
  return each(mark, (drawn, shape) => {
    const {
      dash,
      fill,
      fillOpacity = 1,
      opacity = 1,
      stroke,
      strokeWidth,
    } = by(drawn) ?? {}
    const [name, own, content] = shape
    const attributes = { ...own }
    // The opacity is a part of the color, because a tooltip changes the one of
    // the element.
    const paint = (key: string, share: number, color = own[key]) => {
      if (typeof color === 'object') attributes[key] = veil(color, share)
      else if (color !== undefined) {
        attributes[key] = color
        if (share < 1) attributes[`${key}-opacity`] = `${share}`
      }
    }
    paint('fill', opacity * fillOpacity, fill)
    paint('stroke', opacity, stroke)
    if (dash) attributes['stroke-dasharray'] = dash.join(' ')
    if (strokeWidth !== undefined) attributes['stroke-width'] = strokeWidth
    return [name, attributes, content]
  })
}

export declare namespace styled {
  type Style = {
    /** The lengths of a dash and of the space after it. */
    readonly dash?: readonly number[] | undefined
    /** The color of the inside. */
    readonly fill?: Color | undefined
    /** The opacity of the inside alone, from 0 to 1. @default 1 */
    readonly fillOpacity?: number | undefined
    /** The opacity of the whole shape, from 0 to 1. @default 1 */
    readonly opacity?: number | undefined
    /** The color of the line around the shape, or of the line itself. */
    readonly stroke?: Color | undefined
    /** The width of the line in pixels. */
    readonly strokeWidth?: number | undefined
  }
}
