/**
 * @module Bars on polar axes: rings that grow around the circle, or slices that
 * grow outward.
 */
import * as Axes from './Axes.js'
import type * as Axis from './Axis.js'
import type * as Bar from './Bar.js'
import type * as Format from './Format.js'
import type * as Mark from './Mark.js'
import * as Scale from './Scale.js'
import type * as Scene from './Scene.js'
import * as Around from './internal/around.js'
import * as Circle from './internal/circle.js'
import * as Entries from './internal/entries.js'
import { fade } from './internal/paint.js'
import * as Round from './internal/round.js'
import { outerOf } from './internal/scene.js'
import * as Track from './internal/track.js'
import * as Wheel from './internal/wheel.js'

/**
 * Measures the words of the bars. It returns a function that writes them beside
 * one bar.
 */
export type Label = (
  scene: Scene.Scene,
  source: Scene.Source,
) => (entry: Scene.Entry, slice: Circle.Slice, isRing: boolean) => void

/**
 * The bars of one position: the start of the first one, the width of each, and
 * the distance from one to the next. They are pixels of a ring, or degrees of a
 * slice.
 */
type Bars = readonly [near: number, width: number, step: number]

/**
 * Draws one bar for each value around a circle. The names give slices that grow
 * outward. With `axes: Axes.polar({}, { angle: 'y' })`, the bars are rings.
 * Without `axes`, the mark brings the ones of `Axes.polar()`.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Label, PolarBar } from '@wevm/sanguine'
 *
 * const data = [
 *   { minutes: 24, ring: 'Stand' },
 *   { minutes: 41, ring: 'Exercise' },
 * ]
 * const label = Label.polar({ within: 'start' })
 * const marks = [PolarBar.create({ label, x: 'ring', y: 'minutes' })]
 *
 * Chart.toSvg({ axes: Axes.polar({}, { angle: 'y' }), data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" …'
 * ```
 *
 * @param options - The fields of the two axes, and the form of the bars.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    if (!scene.polar) Object.assign(scene, Axes.polar())
    const source = read(scene, options)
    const [base, , entries] = source
    const disc = Round.open(scene)
    ;(disc.bars ??= new Set()).add(base)
    if (options.format) disc.formats.set(source, options.format)
    return () => {
      const { background, corners, gap, minLength = 0 } = options
      const { shapes, texts, theme } = scene
      // The frame of polar axes sets it before the drawing.
      const wheel = disc.wheel!
      const { angle, end, inner, outer, start } = wheel
      const isRing = base !== angle
      const placeOf = (value: number) =>
        Wheel.placeOf(wheel, isRing ? angle : wheel.radius, value)
      const bars = divide(scene, options, wheel, base)
      const { stackGap = 1.5 } = theme.sizes?.bar ?? {}
      const writeLabel = options.label?.(scene, source)
      const isOuter = outerOf(scene)
      if (background)
        for (const entry of entries) {
          // The parts of a stack share one backdrop.
          if (entry.from && !entry.isRange) continue
          const [from, to] = isRing ? [start, end] : [inner, outer]
          const slice = sliceOf(wheel, base, bars, entry, from, to)
          const d = Circle.outline(scene, slice, 0, corners)
          if (d) shapes.push(['path', { d, fill: fade(theme.quiet, 0.12) }])
        }
      for (const entry of entries) {
        const { from, isRange, series, to, value } = entry
        const isInner = !!from && !isRange
        const isPart = isInner || !isOuter(entry)
        const slice = fit(
          sliceOf(wheel, base, bars, entry, placeOf(from), placeOf(to)),
          isRing,
          isInner && gap === undefined ? stackGap : 0,
          value ? minLength : 0,
        )
        const hasGap =
          gap === undefined && (isRing ? isPart : base.slots.size > 1)
        // An inner part of a stack has the corners of the mark alone, and not
        // those of the theme.
        const own = isPart && corners?.own === undefined ? undefined : corners
        const d = Circle.outline(scene, slice, hasGap ? stackGap : 0, own)
        const first = texts.length
        writeLabel?.(entry, slice, isRing)
        for (const text of texts.slice(first)) text[4] = [entry]
        const shape = Round.paint(scene, options, series, d)
        if (shape) entry.shape = shapes.push(shape)
        entry.slice = slice
        entry.box = [...Circle.heartOf(slice), 0, 0]
      }
      Around.answer(scene)
    }
  }
}

export declare namespace create {
  type Options = Omit<Bar.create.Options, 'label'> & {
    /** Whether a pale bar fills the space behind each bar. @default false */
    readonly background?: boolean | undefined
    /**
     * Rounds the corners, such as `Look.corners(4)`. Without it, they are
     * sharp.
     */
    readonly corners?: Circle.Corners | undefined
    /**
     * Writes the values in a panel. Without it, they have the format of their
     * axis.
     */
    readonly format?: Format.Format | undefined
    /**
     * The distance between bars side by side: pixels for rings, and degrees for
     * slices. Without it, the theme sets it.
     */
    readonly gap?: number | undefined
    /** Writes the values, such as `Label.polar()`. */
    readonly label?: Label | undefined
    /**
     * The shortest length of a bar in pixels. A value of zero has no bar.
     * @default 0
     */
    readonly minLength?: number | undefined
    /** The width of one ring in pixels. Without it, `width` decides. */
    readonly size?: number | undefined
    /**
     * The share of a position that its bars fill, from 0 to 1. Without it, the
     * theme sets it.
     */
    readonly width?: number | undefined
  }
}

/** Reads the values, and stacks them as the ones of straight bars. */
function read(scene: Scene.Scene, options: create.Options): Scene.Source {
  const { lasts, sources } = scene
  const { stack } = options
  const source = Entries.read(scene, options, Scale.band)
  const [base, values, entries] = source
  for (const entry of entries) {
    const place =
      stack?.place(entry, sources.length) ?? `${sources.length} ${entry.field}`
    const key = `${place} ${entry.at} ${entry.value < 0}`
    const { from, isRange, to } = entry
    const last = isRange ? 0 : (lasts.get(key)?.to ?? 0)
    entry.slot = Track.place(base.slots, place)
    // The larger end of a range lies outside.
    entry.from = Math.min(from, isRange ? to : from) + last
    entry.to = Math.max(to, isRange ? from : to) + last
    if (!isRange) lasts.set(key, entry)
    values.lo = Math.min(values.lo, entry.to)
    values.hi = Math.max(values.hi, entry.to)
  }
  base.pad = values.pad = 0
  stack?.settle(scene, source)
  return source
}

/** Divides the space of a position among its bars. */
function divide(
  scene: Scene.Scene,
  options: create.Options,
  wheel: Wheel.Wheel,
  base: Axis.Track,
): Bars {
  const {
    theme: { sizes },
  } = scene
  const {
    groupGap = 2,
    groupShare = 0.76,
    maxWidth = 56,
    share = 0.68,
  } = sizes?.bar ?? {}
  const isRing = base !== wheel.angle
  const count = Math.max(base.slots.size, 1)
  const usual = count > 1 ? groupShare : share
  const inner = Wheel.bandOf(wheel, base) * (options.width ?? usual)
  let gap =
    options.gap ?? (isRing && inner / count > groupGap * 3 ? groupGap : 0)
  if (gap * (count - 1) >= inner) gap = 0
  let width = (inner - gap * (count - 1)) / count
  if (options.width === undefined)
    width = Math.min(width, isRing ? maxWidth : 360)
  width = options.size ?? width
  return [-(width * count + gap * (count - 1)) / 2, width, width + gap]
}

/** Returns the slice of a bar between two places on the axis of the values. */
function sliceOf(
  wheel: Wheel.Wheel,
  base: Axis.Track,
  bars: Bars,
  entry: Scene.Entry,
  from: number,
  to: number,
): Circle.Slice {
  const { angle, center } = wheel
  const { at, slot = 0 } = entry
  const [near, width, step] = bars
  const place = Wheel.placeOf(wheel, base, at)
  const first = near + slot * step
  if (base !== angle) {
    // The first bar is the outermost one.
    const outer = Math.max(place - first, 0)
    const inner = Math.max(outer - width, 0)
    return { center, end: to, inner, outer, start: from }
  }
  const way = Wheel.wayOf(wheel)
  return {
    center,
    end: place + way * (first + width),
    inner: Math.min(from, to),
    outer: Math.max(from, to),
    start: place + way * first,
  }
}

/**
 * Takes a gap from the inside of a slice, and gives a short bar its smallest
 * length. Both are pixels.
 */
function fit(
  slice: Circle.Slice,
  isRing: boolean,
  gap: number,
  least: number,
): Circle.Slice {
  const { end, inner, outer, start } = slice
  if (!isRing) {
    const low = inner + Math.min(gap, (outer - inner) / 2)
    return { ...slice, inner: low, outer: Math.max(outer, low + least) }
  }
  const middle = Math.max((inner + outer) / 2, 1)
  const turn = Math.min(((least / middle) * 180) / Math.PI, 360)
  if (Math.abs(end - start) >= turn) return slice
  return { ...slice, end: start + (end > start ? turn : -turn) }
}
