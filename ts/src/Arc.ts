/** @module Slices of a whole, as in a pie, in a ring, or in a gauge. */
import type * as Chart from './Chart.js'
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import * as Circle from './internal/circle.js'
import { fade } from './internal/paint.js'
import * as Round from './internal/round.js'

/** A slice with its part. */
export type Piece = {
  readonly item: Round.Item
  readonly slice: Circle.Slice
}

/**
 * Reserves the space for the words of a pie. It returns a function that writes
 * them, or nothing when the pie would be too small.
 */
export type Label = (
  scene: Scene.Scene,
  parts: readonly Round.Part[],
  options: create.Options,
) => ((pieces: readonly Piece[]) => void) | undefined

/** Draws one slice for each row. */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const {
      data = scene.data,
      gap,
      inner = 0,
      label,
      outer,
      sort,
      value,
      weight = value,
    } = options
    const disc = Round.open(scene)
    const mark = disc.heights.length
    const circle = {
      ...options,
      outer: typeof outer === 'string' ? undefined : outer,
    }
    disc.heights.push(
      (width) => Math.min(width, 300) * Circle.flatness(circle) + 20,
    )
    disc.isChain = true
    const total = data.reduce(
      (sum, cells) => sum + Round.numberOf(cells, weight),
      0,
    )
    const shareOf = (cells: Chart.Row) =>
      Round.numberOf(cells, weight) / (total || 1)
    const parts = Round.partsOf(scene, options, true, mark, shareOf)
    Round.describe(
      scene,
      inner > 0 ? 'Donut chart' : 'Pie chart',
      parts,
      options,
    )
    disc.circle ??= circle
    disc.isOpen ??= inner >= 0.5 && typeof outer !== 'string'
    disc.total ||= total
    const known = parts.filter(({ share }) => share > 0)
    const writeLabels = label?.(scene, known, options)
    if (!writeLabels) disc.isUnnamed = true

    return () => {
      const { plot, theme } = scene
      const { bar } = theme.sizes ?? {}
      const isOwn = circle.outer !== undefined || circle.center
      const [center, reach] = Circle.fit(
        circle,
        isOwn ? plot : Round.areaOf(scene),
      )
      const rim = (circle.outer ?? 1) * reach
      const [start, end] = Circle.endsOf(circle)
      disc.center = [...center, Math.max(disc.center?.[2] ?? 0, rim)]
      const ring = { center, end, inner: inner * reach, outer: rim, start }
      if (!total) {
        // An empty ring shows the space of data that is still to come.
        const d = Circle.outline(scene, ring, 0, options.corners)
        scene.shapes.push(['path', { d, fill: fade(theme.quiet, 0.12) }])
      }
      const sweep = Math.abs(end - start)
      const way = end > start ? 1 : -1
      const count = known.length
      // A whole circle has a gap after its last slice, and a part of a circle
      // has none.
      const gaps = sweep >= Circle.full ? count : count - 1
      const space = count > 1 ? Math.min(gap ?? 0, sweep / 2 / gaps) : 0
      const room = sweep - space * gaps
      const sorted = sort ? [...known].sort((a, b) => b.share - a.share) : known
      let at = start
      const pieces = sorted.map((part): Piece => {
        const { cells, series, share } = part
        const from = at
        const to = at + way * share * room
        const outer =
          typeof options.outer === 'string'
            ? Round.numberOf(cells!, options.outer) * reach
            : rim
        const slice = {
          center,
          end: to,
          inner: Math.min(ring.inner, outer),
          outer,
          start: from,
        }
        at = to + way * space
        const apart = gap === undefined ? (bar?.stackGap ?? 1.5) : 0
        const d = Circle.outline(scene, slice, apart, options.corners)
        const item = { ...part, at: Circle.heartOf(slice) }
        const shape = Round.paint(scene, options, series, d)
        return { item: Round.show(scene, mark, item, shape, { slice }), slice }
      })
      disc.first ??= pieces[0]?.slice
      const items = pieces.map(({ item }) => item)
      const { format, name = value } = options
      // The keys start at the last ring, because it lies outside and has the
      // most detail.
      disc.groups = [{ format, hasShare: true, items, name }, ...disc.groups]
      writeLabels?.(pieces)
    }
  }
}

export declare namespace create {
  type Options = Round.Rows &
    Omit<Circle.Circle, 'outer'> & {
      /** Rounds the corners, such as `Look.corners(8)`. */
      readonly corners?: Circle.Corners | undefined
      /**
       * Degrees between two slices. Without it, the gap has a width in pixels.
       */
      readonly gap?: number | undefined
      /** Writes the parts, such as `Label.arc()`. */
      readonly label?: Label | undefined
      /**
       * The rim, as a share of the radius, or a field with the share of each
       * slice.
       * @default 1
       */
      readonly outer?: number | string | undefined
      /** `true` puts the largest slice first. */
      readonly sort?: boolean | undefined
      /** A field that sets the angle in place of `value`. */
      readonly weight?: string | undefined
    }
}
