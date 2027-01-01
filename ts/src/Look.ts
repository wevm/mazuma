/** @module The paint and the form of a mark, apart from its color. */
import type * as Axis from './Axis.js'
import type * as Scene from './Scene.js'
import type * as Texture from './Texture.js'
import type * as Theme from './Theme.js'
import * as Circle from './internal/circle.js'
import { addServer } from './internal/defs.js'
import * as Numbers from './internal/numbers.js'
import { fade, inset, veil } from './internal/paint.js'
import type { Point } from './internal/path.js'
import { outerOf } from './internal/scene.js'
import * as Track from './internal/track.js'

/**
 * Two lengths of a dash and of the space after it, or `null` for a solid line.
 */
export type Dash = readonly [on: number, off: number] | null

/**
 * Paints the shapes of a mark. `Look.create` makes one, and a theme can bring
 * one for every mark. Each mark has its default look in its own module.
 */
export type Look = {
  /**
   * Returns the attributes of an area. `isStacked` states that another area
   * lies on it.
   */
  readonly area: (
    scene: Scene.Scene,
    series: number,
    isStacked: boolean,
  ) => Scene.Attributes
  /** Draws bars, and gives each entry its box and its shape. */
  readonly bars: (scene: Scene.Scene, source: Scene.Source) => void
  /**
   * Returns the color inside a shape, or inside the sample of its series in the
   * legend.
   */
  readonly body: (
    scene: Scene.Scene,
    series: number,
    place?: 'sample',
  ) => Theme.Paint | string
  /** Returns the attributes of a point. */
  readonly dot: (
    scene: Scene.Scene,
    paint: Theme.Paint,
    diameter: number,
  ) => Scene.Attributes
  /** Returns the attributes of the line around a shape. */
  readonly edge: (
    scene: Scene.Scene,
    series: number,
  ) => Scene.Attributes | undefined
  /** Whether one solid color fills the shapes of a series. */
  readonly isFlat: (scene: Scene.Scene, series: number) => boolean
  /**
   * Whether the author set the line around a shape. A cell has none without it.
   */
  readonly isOutlined: boolean
  /** Whether the author turned the dash of a rule off. */
  readonly isSolid: boolean
  /**
   * Returns a pale form of a color, or the strength that the author chose for
   * the inside.
   */
  readonly pale: (paint: Theme.Paint, strength: number) => Theme.Paint
  /**
   * Returns the attributes of a line with its points, or of the edge of an
   * area.
   */
  readonly line: (
    scene: Scene.Scene,
    paint: Theme.Paint,
    points?: readonly (readonly [x: number, y: number])[],
  ) => Scene.Attributes
  /** Changes the color, the width, and the dash of a rule. */
  readonly rule: (
    scene: Scene.Scene,
    paint: Theme.Paint,
    width: number,
    dash: Dash | undefined,
  ) => Scene.Attributes
  /** Returns the box of a series in the legend. */
  readonly sample: (
    scene: Scene.Scene,
    series: number,
    box: Scene.Rect,
  ) => Scene.Shape
  /** Returns the attributes of the point of a series in the legend. */
  readonly symbol: (
    scene: Scene.Scene,
    paint: Theme.Paint,
    diameter: number,
  ) => Scene.Attributes
}

/**
 * Rounds the corners of each slice, as far as they fit.
 *
 * @example
 * ```ts
 * import { Arc, Chart, Look } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { method: 'Card', share: 62 },
 *     { method: 'Bank', share: 38 },
 *   ],
 *   marks: [
 *     Arc.create({
 *       corners: Look.corners(4),
 *       inner: 0.6,
 *       names: 'method',
 *       value: 'share',
 *     }),
 *   ],
 * })
 * ```
 *
 * @param own - The radius in pixels. Without it, the corners follow the bars of
 * the theme.
 * @returns Corners for `corners` of an arc or of polar bars.
 */
export function corners(own?: number): Circle.Corners {
  return {
    bend(
      center,
      radius,
      { along, distance, turn },
      edge,
      way,
      half,
      isToArc,
      sign,
    ) {
      const onEdge = Circle.aside(center, along, edge, half * way)
      const angle = edge + turn * way
      const onArc = Circle.polar(center, radius, angle)
      const [from, to] = isToArc ? [onEdge, onArc] : [onArc, onEdge]
      if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 1e-6) return ''
      // The circle of the corner touches the arc here, so its center lies on
      // the same line.
      const middle = Circle.polar(center, distance, angle)
      const [start, size] = seen(middle, from)
      const [end] = seen(middle, to)
      // A corner turns by 180 degrees or less, and the last bit of a half turn
      // can point back.
      const sweep = end - start
      const turns = Math.floor((sweep - sign * 90) / 360 + 0.5)
      return Circle.arc(middle, size, start, start + (sweep - turns * 360))
    },
    fit(scene, { inner, outer }, radius, half, sine, isInner) {
      const most = Math.min(
        own ?? scene.theme.sizes?.bar?.radius ?? 0,
        (outer - inner) / 2,
      )
      // The circle of a corner lies inside the outer arc, and outside the inner
      // one.
      const room = (radius * sine - half) / (isInner ? 1 - sine : 1 + sine)
      return Math.max(Math.min(most, room), 0)
    },
    own,
  }
}

/**
 * Changes how a mark looks. Its color is `fill` of the mark.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Look } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [
 *     Bar.create({
 *       look: Look.create({ opacity: 0.5, radius: 4 }),
 *       x: 'month',
 *       y: 'revenue',
 *     }),
 *   ],
 * })
 * ```
 *
 * @param options - What differs from the theme.
 * @returns A look for `look` of a mark.
 */
export function create(options: create.Options = {}): Look {
  const { dash, fillOpacity, opacity = 1, stroke, strokeWidth } = options
  const textureOf = (scene: Scene.Scene, own: number) =>
    options.texture ?? patternOf(scene, own)
  const self: Look = {
    area: (scene, series, isStacked) =>
      paintArea(scene, series, isStacked, self, options),
    bars: (scene, source) => drawBars(scene, source, self, options),
    body(scene, own, place) {
      const fill = fillOf(scene, own)
      const { bar } = scene.theme.sizes ?? {}
      const share = opacity * (fillOpacity ?? 1)
      return (
        textureOf(scene, own)?.(scene, fill, share, place) ??
        veil(fill, opacity * (fillOpacity ?? bar?.opacity ?? 1))
      )
    },
    dot: (scene, paint, diameter) => paintDot(scene, paint, diameter, options),
    edge(scene, series) {
      const { bar, rule } = scene.theme.sizes ?? {}
      const preset = bar?.edge ?? 0
      const wide = strokeWidth ?? (stroke ? Math.max(preset, 1) : preset)
      if (wide <= 0) return undefined
      return {
        'stroke-width': wide,
        'stroke-dasharray': dashOf(dash, rule?.dash),
        stroke: veil(stroke ?? fillOf(scene, series), opacity),
      }
    },
    isFlat: (scene, series) =>
      opacity === 1 && fillOpacity === undefined && !textureOf(scene, series),
    isOutlined: !!stroke || strokeWidth !== undefined,
    isSolid: dash === false,
    pale: (paint, strength) =>
      veil(
        fillOpacity === undefined
          ? fade(paint, strength)
          : veil(paint, fillOpacity),
        opacity,
      ),
    line(scene, paint, points) {
      const { line, rule } = scene.theme.sizes ?? {}
      return {
        'stroke-width': strokeWidth ?? line?.width ?? 2,
        'stroke-dasharray': dashOf(dash, rule?.dash),
        stroke:
          (points && options.texture?.(scene, paint, opacity, points)) ??
          veil(stroke ?? paint, opacity),
        fill: 'none',
        'stroke-linejoin': 'round',
        'stroke-linecap': options.ends === 'flat' ? undefined : 'round',
      }
    },
    rule: ({ theme: { sizes } }, paint, width, own) => ({
      'stroke-width': strokeWidth ?? width,
      'stroke-dasharray': dashOf(dash, sizes?.rule?.dash, own),
      stroke: veil(paint, opacity),
      'stroke-linecap': options.ends === 'round' ? 'round' : undefined,
    }),
    sample: (scene, series, box) => paintSample(scene, series, box, self),
    symbol({ theme: { background, sizes } }, paint, diameter) {
      const { edge = 1, hollow } = sizes?.dot ?? {}
      const own = veil(paint, opacity)
      if (!hollow || diameter <= edge * 2) return { fill: own }
      return { 'stroke-width': edge, stroke: own, fill: background }
    },
  }
  return self
}

export declare namespace create {
  type Options = {
    /** Whether a pale bar fills the plot behind each bar. @default false */
    readonly background?: boolean | undefined
    /**
     * `true` takes the dash of the rules, and `false` makes a line solid.
     * Without it, a rule has its dash, and every other line is solid.
     */
    readonly dash?: Dash | boolean | undefined
    /** The ends of a line and of its dashes. @default 'round' */
    readonly ends?: 'flat' | 'round' | undefined
    /**
     * The opacity of the inside of a shape, from 0 to 1. Without it, the theme
     * decides.
     */
    readonly fillOpacity?: number | undefined
    /**
     * The distance between bars side by side in pixels. Without it, the theme
     * decides.
     */
    readonly gap?: number | undefined
    /**
     * The shortest length of a bar in pixels. A value of zero has no bar.
     * @default 0
     */
    readonly minLength?: number | undefined
    /** The opacity of the whole mark, from 0 to 1. @default 1 */
    readonly opacity?: number | undefined
    /**
     * The corners at the end of a bar in pixels. Without it, the theme decides.
     */
    readonly radius?: number | undefined
    /**
     * The width of one bar in pixels. Without it, the bars share the space of
     * their position.
     */
    readonly size?: number | undefined
    /**
     * The color of the line around a shape. Without it, the line has the color
     * of the series.
     */
    readonly stroke?: Theme.Paint | undefined
    /**
     * The width of a line, or of the line around a shape, in pixels. Without
     * it, the theme decides.
     */
    readonly strokeWidth?: number | undefined
    /**
     * Fills bars and areas, such as `Texture.gradient({ stops })` or
     * `Texture.pattern(Texture.dots)`. A line takes a gradient alone.
     */
    readonly texture?: Texture.Texture | undefined
    /**
     * The share of a position that its bars fill, from 0 to 1. Without it, the
     * theme decides.
     */
    readonly width?: number | undefined
  }
}

/** Returns the angle and the distance of a point from a center. */
function seen(
  center: Point,
  place: Point,
): readonly [angle: number, distance: number] {
  const [x, y] = center
  const [left, top] = place
  const [dx, dy] = [left - x, y - top]
  return [(Math.atan2(dy, dx) * 180) / Math.PI, Math.sqrt(dx * dx + dy * dy)]
}

/** Returns the color of a series. */
function fillOf(scene: Scene.Scene, series: number): Theme.Paint {
  // A mark adds the series before it asks for its color.
  return scene.series[series]!.fill
}

/** Returns a dash. A look without one keeps `preset`. */
function dashOf(
  dash: create.Options['dash'],
  own: Dash | undefined,
  preset?: Dash,
): string | undefined {
  let pair = dash === true ? (own ?? [4, 3]) : dash
  if (pair === undefined) pair = preset
  return pair ? pair.map(Numbers.px).join(' ') : undefined
}

/** Returns the pattern that the theme gives the color of a series. */
function patternOf(
  scene: Scene.Scene,
  own: number,
): Texture.Texture | undefined {
  const { names, series, theme } = scene
  // The key of a color that the author fixed starts with the color, and it has
  // no pattern.
  if ([...names.keys()][own]?.startsWith('#')) return undefined
  const place = series[own]?.hue ?? own
  return theme.sizes?.patterns?.[place % theme.series.length]
}

function paintSample(
  scene: Scene.Scene,
  series: number,
  box: Scene.Rect,
  look: Look,
): Scene.Shape {
  const pen = look.edge(scene, series)
  const wide = pen && Math.min(pen['stroke-width'] as number, box[2] / 6)
  const [x, y, width, height] = inset(box, wide)
  const rx = Math.min(scene.theme.sizes?.bar?.radius ?? 0, box[2] / 3)
  const edge = pen && { 'stroke-width': wide, stroke: pen['stroke'] }
  const fill = look.body(scene, series, 'sample')
  return ['rect', { x, y, width, height, rx, ...edge, fill }]
}

function paintArea(
  scene: Scene.Scene,
  series: number,
  isStacked: boolean,
  look: Look,
  options: create.Options,
): Scene.Attributes {
  const { stroke, texture } = options
  const {
    theme: { background, sizes },
  } = scene
  if (isStacked) {
    // A thin line in the color of the card separates the layers of a stack.
    const hasEdge = stroke || sizes?.bar?.edge
    const line = hasEdge
      ? look.edge(scene, series)
      : { 'stroke-width': 1, stroke: background }
    return { ...line, fill: look.body(scene, series) }
  }
  if (texture) return { fill: look.body(scene, series) }
  const { fade: share = 1, opacity: strength = 0.16 } = sizes?.area ?? {}
  const near = look.pale(fillOf(scene, series), strength)
  return { fill: share === 1 ? near : fadeOut(scene, near, share) }
}

function paintDot(
  scene: Scene.Scene,
  paint: Theme.Paint,
  diameter: number,
  options: create.Options,
): Scene.Attributes {
  const {
    theme: { background, sizes },
  } = scene
  const { fillOpacity, opacity = 1, stroke, strokeWidth = 1 } = options
  const { edge = 1, hollow } = sizes?.dot ?? {}
  const own = veil(paint, opacity)
  let fill = own
  let pen: Scene.Attributes = {}
  if (hollow && diameter > edge * 2) {
    fill = background
    pen = { 'stroke-width': edge, stroke: own }
    // An edge in the color of the card separates points that touch.
  } else if (diameter >= 5 && edge > 0)
    pen = { 'stroke-width': edge, stroke: background }
  if (fillOpacity !== undefined) fill = veil(paint, fillOpacity * opacity)
  if (stroke)
    pen = { 'stroke-width': strokeWidth, stroke: veil(stroke, opacity) }
  return { ...pen, fill }
}

/** Returns a paint that becomes paler toward the base of an area. */
function fadeOut(scene: Scene.Scene, near: Theme.Paint, share: number): string {
  const ends = scene.isLevel
    ? { x1: 1, y1: 0.5, x2: 0, y2: 0.5 }
    : { x1: 0.5, y1: 0, x2: 0.5, y2: 1 }
  return addServer(scene, [
    'linearGradient',
    ends,
    [
      ['stop', { offset: 0, 'stop-color': near }],
      ['stop', { offset: 1, 'stop-color': veil(near, share) }],
    ],
  ])
}

/**
 * Returns the width of a bar, the gap beside it, and half of the gap between
 * parts of a stack.
 */
function divide(
  scene: Scene.Scene,
  base: Axis.Track,
  options: create.Options,
): readonly [width: number, gap: number, apart: number] {
  const {
    theme: { sizes },
  } = scene
  const {
    groupGap = 2,
    groupShare = 0.76,
    maxWidth = 56,
    share = 0.68,
    stackGap = 1.5,
  } = sizes?.bar ?? {}
  const count = Math.max(base.slots.size, 1)
  const inner =
    Track.bandOf(base) * (options.width ?? (count > 1 ? groupShare : share))
  let gap = options.gap ?? (inner / count > groupGap * 3 ? groupGap : 0)
  if (gap * (count - 1) >= inner) gap = 0
  const wide = (inner - gap * (count - 1)) / count
  const width =
    options.size ??
    (options.width === undefined ? Math.min(wide, maxWidth) : wide)
  return [width, gap, options.gap === undefined ? stackGap : 0]
}

function drawBars(
  scene: Scene.Scene,
  source: Scene.Source,
  look: Look,
  options: create.Options,
): void {
  const { isLevel, plot, shapes, theme } = scene
  const [base, values, entries] = source
  const [width, gap, apart] = divide(scene, base, options)
  const { minLength = 0, radius = theme.sizes?.bar?.radius ?? 0 } = options
  const start = -(width * base.slots.size + gap * (base.slots.size - 1)) / 2
  const step = width + gap
  base.step = step
  const nearOf = ({ at, slot = 0 }: Scene.Entry) =>
    Track.px(base, at) + start + slot * step
  const edge = (value: number) =>
    Track.px(values, Numbers.clamp(value, values.lo, values.hi))
  if (options.background)
    for (const entry of entries) {
      // The parts of a stack share one backdrop.
      if (entry.from && !entry.isRange) continue
      const [x, y, wide, high] = plot
      const near = nearOf(entry)
      const box: Scene.Rect = isLevel
        ? [x, near, wide, width]
        : [near, y, width, high]
      const back = { ...entry, box }
      if (base.cut?.(back)) continue
      const [left, top, across, down] = back.box
      const place = { x: left, y: top, width: across, height: down }
      shapes.push(['rect', { ...place, rx: 0, fill: fade(theme.quiet, 0.12) }])
    }

  const isOuter = outerOf(scene)
  for (const entry of entries) {
    const { from, isRange, to } = entry
    let root = edge(isRange ? Math.min(from, to) : from)
    let end = edge(isRange ? Math.max(from, to) : to)
    if (from && !isRange) {
      const space = Math.min(apart, Math.abs(end - root) / 2)
      root += end > root ? space : -space
    }
    if (Math.abs(end - root) < minLength && entry.value) {
      const isBack = end === root ? isLevel : end > root
      end = root + (isBack ? minLength : -minLength)
    }
    const [low, length] = [Math.min(root, end), Math.abs(end - root)]
    entry.box = isLevel
      ? [low, nearOf(entry), length, width]
      : [nearOf(entry), low, width, length]
    if (base.cut?.(entry) || length <= 0) continue
    const pen = look.edge(scene, entry.series)
    const box = inset(entry.box, pen?.['stroke-width'] as number | undefined)
    const round = Math.min(radius, entry.box[isLevel ? 3 : 2] / 2)
    const d = outline(box, roundsOf(entry, isOuter(entry)), round, !!isLevel)
    entry.shape = shapes.push([
      'path',
      { d, ...pen, fill: look.body(scene, entry.series) },
    ])
  }
}

/** Returns the round ends of a bar. An inner part of a stack has none. */
function roundsOf(
  entry: Scene.Entry,
  isOuter: boolean,
): readonly [start: boolean, end: boolean] {
  const { from, isRange, to } = entry
  if (isRange) return [true, true]
  return [isOuter && to < from, isOuter && to >= from]
}

/** Writes a bar as a path. */
function outline(
  box: Scene.Rect,
  rounds: readonly [boolean, boolean],
  radius: number,
  isLevel: boolean,
): string {
  const [x, y, wide, high] = box
  const [start, end] = rounds
  const room = isLevel ? wide : high
  const r = Math.min(radius, start && end ? room / 2 : room)
  const [right, low] = [x + wide, y + high]
  const point = (command: string, ...at: number[]) =>
    command + at.map(Numbers.px).join(' ')
  const corner = (r: number, x: number, y: number) =>
    r ? `${point('A', r, r)} 0 0 1 ${point('', x, y)}` : ''
  const topRight = end ? r : 0
  const lowLeft = start ? r : 0
  const [topLeft, lowRight] = isLevel
    ? [lowLeft, topRight]
    : [topRight, lowLeft]
  return [
    point('M', x + topLeft, y),
    point('L', right - topRight, y),
    corner(topRight, right, y + topRight),
    point('L', right, low - lowRight),
    corner(lowRight, right - lowRight, low),
    point('L', x + lowLeft, low),
    corner(lowLeft, x, low - lowLeft),
    point('L', x, y + topLeft),
    corner(topLeft, x + topLeft, y),
    'Z',
  ].join('')
}
