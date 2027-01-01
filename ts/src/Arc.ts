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
  const { outer } = options
  // A field sets the rim of each slice alone.
  const circle = {
    ...options,
    outer: typeof outer === 'string' ? undefined : outer,
  }
  return (scene) => {
    const { corners, format, gap, label, name = options.value, sort } = options
    const disc = Round.open(scene)
    const mark = disc.heights.length
    const [parts, total] = read(scene, options, circle, mark)
    const writeLabels = label?.(scene, parts, options)
    if (!writeLabels) disc.isUnnamed = true

    return () => {
      const { shapes, theme } = scene
      const isOwn = circle.outer !== undefined || circle.center
      const area = isOwn ? scene.plot : Round.areaOf(scene)
      const [center, reach] = Circle.fit(circle, area)
      const [start, end] = Circle.endsOf(circle)
      const { inner = 0, outer = 1 } = circle
      const ring: Circle.Slice = {
        center,
        end,
        inner: inner * reach,
        outer: outer * reach,
        start,
      }
      disc.center = [...center, Math.max(disc.center?.[2] ?? 0, ring.outer)]
      if (!total) {
        // An empty ring shows the space of data that is still to come.
        const d = Circle.outline(scene, ring, 0, corners)
        shapes.push(['path', { d, fill: fade(theme.quiet, 0.12) }])
      }
      const sorted = sort ? [...parts].sort((a, b) => b.share - a.share) : parts
      const apart = gap === undefined ? (theme.sizes?.bar?.stackGap ?? 1.5) : 0
      const pieces = divide(sorted, options, ring, reach).map(
        ([part, slice]): Piece => {
          const d = Circle.outline(scene, slice, apart, corners)
          const item = { ...part, at: Circle.heartOf(slice) }
          const shape = Round.paint(scene, options, part.series, d)
          return {
            item: Round.show(scene, mark, item, shape, { slice }),
            slice,
          }
        },
      )
      disc.first ??= pieces[0]?.slice
      const items = pieces.map(({ item }) => item)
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

/**
 * Reads the parts of a pie, and states what the other marks and the key number
 * need. It returns the parts with a share, and the sum of all parts.
 */
function read(
  scene: Scene.Scene,
  options: create.Options,
  circle: Circle.Circle,
  mark: number,
): readonly [parts: readonly Round.Part[], total: number] {
  const { data = scene.data, inner = 0, outer, value } = options
  const { weight = value } = options
  const disc = Round.open(scene)
  disc.heights.push(
    (width) => Math.min(width, 300) * Circle.flatness(circle) + 20,
  )
  disc.isChain = true
  const sizeOf = (cells: Chart.Row) => Round.numberOf(cells, weight)
  const total = data.reduce((sum, cells) => sum + sizeOf(cells), 0)
  const parts = Round.partsOf(
    scene,
    options,
    true,
    mark,
    (cells) => sizeOf(cells) / (total || 1),
  )
  const kind = inner > 0 ? 'Donut chart' : 'Pie chart'
  Round.describe(scene, kind, parts, options)
  disc.circle ??= circle
  disc.isOpen ??= inner >= 0.5 && typeof outer !== 'string'
  disc.total ||= total
  return [parts.filter(({ share }) => share > 0), total]
}

/**
 * Divides a ring among the parts. `reach` is the radius that the shares of the
 * rims count from.
 */
function divide(
  parts: readonly Round.Part[],
  options: create.Options,
  ring: Circle.Slice,
  reach: number,
): readonly (readonly [part: Round.Part, slice: Circle.Slice])[] {
  const { gap = 0, outer: field } = options
  const { center, end, inner, outer, start } = ring
  const { length: count } = parts
  const sweep = Math.abs(end - start)
  const way = end > start ? 1 : -1
  // A whole circle has a gap after its last slice, and a part of a circle has
  // none.
  const gaps = sweep >= Circle.full ? count : count - 1
  const space = count > 1 ? Math.min(gap, sweep / 2 / gaps) : 0
  const room = sweep - space * gaps
  let at = start
  return parts.map((part) => {
    const { cells = {}, share } = part
    const rim =
      typeof field === 'string' ? Round.numberOf(cells, field) * reach : outer
    const from = at
    const to = at + way * share * room
    at = to + way * space
    return [
      part,
      { center, end: to, inner: Math.min(inner, rim), outer: rim, start: from },
    ]
  })
}
