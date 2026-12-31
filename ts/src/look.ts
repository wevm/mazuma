/** @module The paint and the form of a mark, apart from its color. */
import { addServer } from './internal/defs.js'
import * as Numbers from './internal/numbers.js'
import { fade, inset, veil } from './internal/paint.js'
import { outerOf } from './internal/scene.js'
import * as Track from './internal/track.js'
import type {
  Attributes,
  Dash,
  Entry,
  Look,
  Paint,
  Rect,
  Scene,
  Shape,
  Source,
  Texture,
} from './internal/types.js'

/** Changes how a mark looks, such as `look({ opacity: 0.5 })`. Its color is `fill` of the mark. */
export function look(options: look.Options = {}): Look {
  const { dash, fillOpacity, opacity = 1, stroke, strokeWidth } = options
  /** Returns a dash. A look without one keeps `preset`. */
  const dashOf = (own: Dash | undefined, preset?: Dash) => {
    const pair =
      dash === undefined ? preset : dash === true ? (own ?? [4, 3]) : dash
    return pair ? pair.map(Numbers.px).join(' ') : undefined
  }

  const textureOf = (scene: Scene, own: number) =>
    options.texture ?? patternOf(scene, own)
  const self: Look = {
    area: (scene, series, isStacked) =>
      paintArea(scene, series, isStacked, self, options),
    bars: (scene, source) => drawBars(scene, source, self, options),
    body(scene, own, place) {
      const {
        series,
        theme: { sizes },
      } = scene
      const { fill } = series[own]!
      return (
        textureOf(scene, own)?.(
          scene,
          fill,
          opacity * (fillOpacity ?? 1),
          place,
        ) ?? veil(fill, opacity * (fillOpacity ?? sizes?.bar?.opacity ?? 1))
      )
    },
    dot: (scene, paint, diameter) => paintDot(scene, paint, diameter, options),
    edge({ series, theme: { sizes } }, own) {
      const preset = sizes?.bar?.edge ?? 0
      const wide = strokeWidth ?? (stroke ? Math.max(preset, 1) : preset)
      if (wide <= 0) return undefined
      return {
        'stroke-width': wide,
        'stroke-dasharray': dashOf(sizes?.rule?.dash),
        stroke: veil(stroke ?? series[own]!.fill, opacity),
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
      const { sizes } = scene.theme
      return {
        'stroke-width': strokeWidth ?? sizes?.line?.width ?? 2,
        'stroke-dasharray': dashOf(sizes?.rule?.dash),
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
      'stroke-dasharray': dashOf(sizes?.rule?.dash, own),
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

export declare namespace look {
  type Options = {
    /** Whether a pale bar fills the plot behind each bar. */
    readonly background?: boolean | undefined
    /** `true` takes the dash of the rules, and `false` makes a line solid. */
    readonly dash?: Dash | boolean | undefined
    /** The ends of a line and of its dashes. @default 'round' */
    readonly ends?: 'flat' | 'round' | undefined
    /** The opacity of the inside of a shape, from 0 to 1. */
    readonly fillOpacity?: number | undefined
    /** The distance between bars side by side in pixels. */
    readonly gap?: number | undefined
    /** The shortest length of a bar in pixels. A value of zero has no bar. */
    readonly minLength?: number | undefined
    /** The opacity of the whole mark, from 0 to 1. */
    readonly opacity?: number | undefined
    /** The corners at the end of a bar in pixels. */
    readonly radius?: number | undefined
    /** The width of one bar in pixels. */
    readonly size?: number | undefined
    /** The color of the line around a shape. */
    readonly stroke?: Paint | undefined
    readonly strokeWidth?: number | undefined
    /**
     * Fills bars and areas, such as `gradient({ stops })` or `pattern(dots)`. A line takes a
     * gradient alone.
     */
    readonly texture?: Texture | undefined
    /** The share of a position that its bars fill, from 0 to 1. */
    readonly width?: number | undefined
  }
}

/** Returns the pattern that the theme gives the color of a series. */
function patternOf(scene: Scene, own: number): Texture | undefined {
  const { names, series, theme } = scene
  // The key of a color that the author fixed starts with the color, and it has no pattern.
  if ([...names.keys()][own]!.startsWith('#')) return undefined
  return theme.sizes?.patterns?.[
    (series[own]!.hue ?? own) % theme.series.length
  ]
}

function paintSample(
  scene: Scene,
  series: number,
  box: Rect,
  look: Look,
): Shape {
  const pen = look.edge(scene, series)
  const wide = pen && Math.min(pen['stroke-width'] as number, box[2] / 6)
  const [x, y, width, height] = inset(box, wide)
  const rx = Math.min(scene.theme.sizes?.bar?.radius ?? 0, box[2] / 3)
  const edge = pen && { 'stroke-width': wide, stroke: pen['stroke'] }
  const fill = look.body(scene, series, 'sample')
  return ['rect', { x, y, width, height, rx, ...edge, fill }]
}

function paintArea(
  scene: Scene,
  series: number,
  isStacked: boolean,
  look: Look,
  options: look.Options,
): Attributes {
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
  const { fill } = scene.series[series]!
  const { fade: share = 1, opacity: strength = 0.16 } = sizes?.area ?? {}
  const near = look.pale(fill, strength)
  return { fill: share === 1 ? near : fadeOut(scene, near, share) }
}

function paintDot(
  scene: Scene,
  paint: Paint,
  diameter: number,
  options: look.Options,
): Attributes {
  const {
    theme: { background, sizes },
  } = scene
  const { fillOpacity, opacity = 1, stroke, strokeWidth = 1 } = options
  const { edge = 1, hollow } = sizes?.dot ?? {}
  const own = veil(paint, opacity)
  let fill = own
  let pen: Attributes = {}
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
function fadeOut(scene: Scene, near: Paint, share: number): string {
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

/** Returns the width of a bar, the gap beside it, and half of the gap between parts of a stack. */
function divide(
  scene: Scene,
  base: Track.Track,
  options: look.Options,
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
  scene: Scene,
  source: Source,
  look: Look,
  options: look.Options,
): void {
  const { isLevel, plot, shapes, theme } = scene
  const [base, values, entries] = source
  const [width, gap, apart] = divide(scene, base, options)
  const { minLength = 0, radius = theme.sizes?.bar?.radius ?? 0 } = options
  const start = -(width * base.slots.size + gap * (base.slots.size - 1)) / 2
  base.step = width + gap
  const nearOf = (entry: Entry) =>
    Track.px(base, entry.at) + start + entry.slot! * base.step!
  const edge = (value: number) =>
    Track.px(values, Numbers.clamp(value, values.lo, values.hi))
  if (options.background)
    for (const entry of entries) {
      // The parts of a stack share one backdrop.
      if (entry.from && !entry.isRange) continue
      const [x, y, wide, high] = plot
      const near = nearOf(entry)
      const box: Rect = isLevel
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
  entry: Entry,
  isOuter: boolean,
): readonly [start: boolean, end: boolean] {
  const { from, isRange, to } = entry
  if (isRange) return [true, true]
  return [isOuter && to < from, isOuter && to >= from]
}

/** Writes a bar as a path. */
function outline(
  box: Rect,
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
  // An upright bar grows up, so its end is the top.
  const [topLeft, topRight, lowRight, lowLeft] = (
    isLevel ? [start, end, end, start] : [end, end, start, start]
  ).map((isRound) => (isRound ? r : 0)) as [number, number, number, number]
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
