/**
 * @module Bars on polar axes: rings that grow around the circle, or slices that
 * grow outward.
 */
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

/** Draws one bar for each value of a chart with `axes: Axes.polar()`. */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const source = read(scene, options)
    const [base, , entries] = source
    const disc = Round.open(scene)
    ;(disc.bars ??= new Set()).add(base)
    if (options.format) disc.formats.set(source, options.format)
    return () => {
      const { background, corners, gap, minLength = 0 } = options
      const { shapes, theme } = scene
      const wheel = disc.wheel!
      const { angle, center, end, inner, outer, start } = wheel
      const isRing = base !== angle
      const along = isRing ? angle : wheel.radius
      const way = Wheel.wayOf(wheel)
      const count = Math.max(base.slots.size, 1)
      const [near, width, step] = divide(
        scene,
        options,
        Wheel.bandOf(wheel, base),
        count,
        isRing,
      )
      const { stackGap = 1.5 } = theme.sizes?.bar ?? {}
      const writeLabel = options.label?.(scene, source)
      const isOuter = outerOf(scene)

      /**
       * Returns the slice of a bar between two places on the axis of the
       * values.
       */
      const sliceOf = (
        { at, slot = 0 }: Scene.Entry,
        from: number,
        to: number,
      ): Circle.Slice => {
        const place = Wheel.placeOf(wheel, base, at)
        const first = near + slot * step
        if (isRing) {
          // The first bar is the outermost one.
          const outer = Math.max(place - first, 0)
          return {
            center,
            end: to,
            inner: Math.max(outer - width, 0),
            outer,
            start: from,
          }
        }
        return {
          center,
          end: place + way * (first + width),
          inner: Math.min(from, to),
          outer: Math.max(from, to),
          start: place + way * first,
        }
      }

      if (background)
        for (const entry of entries) {
          // The parts of a stack share one backdrop.
          if (entry.from && !entry.isRange) continue
          const slice = isRing
            ? sliceOf(entry, start, end)
            : sliceOf(entry, inner, outer)
          const d = Circle.outline(scene, slice, 0, corners)
          if (d) shapes.push(['path', { d, fill: fade(theme.quiet, 0.12) }])
        }
      for (const entry of entries) {
        const { from, isRange, series, to, value } = entry
        const isInner = !!from && !isRange
        const isPart = isInner || !isOuter(entry)
        let slice = sliceOf(
          entry,
          Wheel.placeOf(wheel, along, from),
          Wheel.placeOf(wheel, along, to),
        )
        if (!isRing && isInner && gap === undefined) {
          const apart = Math.min(stackGap, (slice.outer - slice.inner) / 2)
          slice = { ...slice, inner: slice.inner + apart }
        }
        if (value && minLength > 0) slice = lengthen(slice, minLength, isRing)
        const hasGap =
          gap === undefined && (isRing ? isPart : base.slots.size > 1)
        // An inner part of a stack has the corners of the mark alone, and not
        // those of the theme.
        const own = isPart && corners?.own === undefined ? undefined : corners
        const d = Circle.outline(scene, slice, hasGap ? stackGap : 0, own)
        const first = scene.texts.length
        writeLabel?.(entry, slice, isRing)
        for (const text of scene.texts.slice(first)) text[4] = [entry]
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
    /** Whether a pale bar fills the space behind each bar. */
    readonly background?: boolean | undefined
    /** Rounds the corners, such as `Look.corners(4)`. */
    readonly corners?: Circle.Corners | undefined
    /**
     * Writes the values in a panel. Without it, they have the format of their
     * axis.
     */
    readonly format?: Format.Format | undefined
    /**
     * The distance between bars side by side: pixels for rings, and degrees for
     * slices.
     */
    readonly gap?: number | undefined
    /** Writes the values, such as `Label.polar()`. */
    readonly label?: Label | undefined
    /** The shortest length of a bar in pixels. A value of zero has no bar. */
    readonly minLength?: number | undefined
    /** The width of one ring in pixels. */
    readonly size?: number | undefined
    /** The share of a position that its bars fill, from 0 to 1. */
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

/**
 * Divides the space of a position among its bars: pixels of a ring, or degrees
 * of a slice.
 */
function divide(
  scene: Scene.Scene,
  options: create.Options,
  band: number,
  count: number,
  isRing: boolean,
): readonly [near: number, width: number, step: number] {
  const {
    theme: { sizes },
  } = scene
  const {
    groupGap = 2,
    groupShare = 0.76,
    maxWidth = 56,
    share = 0.68,
  } = sizes?.bar ?? {}
  const inner = band * (options.width ?? (count > 1 ? groupShare : share))
  let gap =
    options.gap ?? (isRing && inner / count > groupGap * 3 ? groupGap : 0)
  if (gap * (count - 1) >= inner) gap = 0
  let width = (inner - gap * (count - 1)) / count
  if (options.width === undefined)
    width = Math.min(width, isRing ? maxWidth : 360)
  width = options.size ?? width
  return [-(width * count + gap * (count - 1)) / 2, width, width + gap]
}

/** Gives a short bar its smallest length in pixels. */
function lengthen(
  slice: Circle.Slice,
  least: number,
  isRing: boolean,
): Circle.Slice {
  const { end, inner, outer, start } = slice
  if (!isRing) return { ...slice, outer: Math.max(outer, inner + least) }
  const middle = Math.max((inner + outer) / 2, 1)
  const turn = Math.min(((least / middle) * 180) / Math.PI, 360)
  if (Math.abs(end - start) >= turn) return slice
  return { ...slice, end: start + (end > start ? turn : -turn) }
}
