/** @module Nested data as rings around rings. */
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import * as Circle from './internal/circle.js'
import type { Point } from './internal/path.js'
import * as Round from './internal/round.js'
import { shadeOf } from './internal/shade.js'
import * as Tree from './internal/tree.js'

/** Writes the words of a node. `shade` is the color of its slice. */
export type Label = (
  scene: Scene.Scene,
  part: Round.Part,
  slice: Circle.Slice,
  shade: Theme.Paint,
  options: create.Options,
) => void

/** A node with its slice. A level of 1 is the first ring. */
type Piece = readonly [node: Tree.Node, slice: Circle.Slice, level: number]

/**
 * Draws one ring for each level. A node lies in the angle of its parent.
 *
 * @example
 * ```ts
 * import { Chart, Label, Sunburst } from '@wevm/sanguine'
 *
 * const files = {
 *   children: [
 *     {
 *       children: [
 *         { name: 'dom', value: 130 },
 *         { name: 'events', value: 45 },
 *       ],
 *       name: 'client',
 *     },
 *     { name: 'server', value: 90 },
 *   ],
 * }
 * const marks = [Sunburst.create({ data: files, label: Label.sunburst() })]
 *
 * Chart.toSvg({ data: [], marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" …'
 * ```
 *
 * @param options - The nested data, and the form of the rings.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const nodes = Tree.read(scene, options, 'Sunburst chart', true)
    const disc = Round.open(scene)
    const mark = disc.heights.length
    disc.heights.push((width) => Math.min(width, 300) * 1.2)
    disc.circle ??= options
    return () => {
      const {
        drill,
        format,
        label,
        look = scene.look,
        name = 'Value',
      } = options
      const { gap = scene.theme.sizes?.cell?.gap ?? 2, outer = 1 } = options
      const open = Tree.openOf(nodes, options)
      const area = Tree.drawTrail(scene, drill, open, Round.areaOf(scene))
      const [center, reach] = Circle.fit(options, area)
      disc.center = [...center, outer * reach]
      const pieces = divide(nodes, open, options, center, reach, gap)
      const items = pieces.map((piece) => {
        const [node, slice, level] = piece
        const part = Tree.partOf(node, open)
        const { series } = part
        // The rings become paler, so that a node and its children stay apart.
        const strength = Math.max(1 - 0.22 * (level - 1), 0.3)
        const shade = shadeOf(scene, series, strength)
        const d = Circle.outline(scene, slice, gap)
        const item = { ...part, at: Circle.heartOf(slice) }
        const shape = paint(scene, look, series, shade, d)
        const shown = Round.show(scene, mark, item, shape, { slice })
        const from = scene.texts.length
        label?.(scene, part, slice, shade, options)
        Round.claim(scene, shown, from)
        return shown
      })
      if (drill) drill.nodes = pieces.map((piece) => piece[0])
      disc.groups = [...disc.groups, { format, hasShare: true, items, name }]
    }
  }
}

export declare namespace create {
  type Options = Tree.Options &
    Omit<Circle.Circle, 'inner'> & {
      /** The hole, as a share of the radius. @default 0.25 */
      readonly inner?: number | undefined
      /**
       * Writes the nodes, such as `Label.sunburst()`. Without it, they have no
       * name.
       */
      readonly label?: Label | undefined
    }
}

/**
 * Divides the rings among the nodes below the open one. `reach` is the radius
 * that the shares of the circle count from.
 */
function divide(
  nodes: readonly Tree.Node[],
  open: Tree.Node,
  options: create.Options,
  center: Point,
  reach: number,
  gap: number,
): readonly Piece[] {
  const { depth = Infinity, inner = 0.25, outer = 1, padding = gap } = options
  const [near, far] = [inner * reach, outer * reach]
  const [start, end] = Circle.endsOf(options)
  const below = Tree.below(nodes, open)
  const levels = below.reduce(
    (most, node) => Math.max(most, node.depth - open.depth),
    1,
  )
  const rings = Math.min(levels, depth)
  const between = Math.min(padding, (far - near) / rings / 2)
  const thick = (far - near - between * (rings - 1)) / rings
  const starts = new Map([[open, start]])
  const pieces: Piece[] = []
  for (const node of open.value > 0 ? below : []) {
    const from = starts.get(node)
    const level = node.depth - open.depth
    // A node without a size has no place, and neither has a node below it.
    if (from === undefined || level > rings) continue
    let next = from
    for (const child of Tree.ordered(node, options)) {
      starts.set(child, next)
      next += ((end - start) * child.value) / open.value
    }
    if (!level) continue
    const low = near + (thick + between) * (level - 1)
    const slice = {
      center,
      end: from + (end - start) * (node.value / open.value),
      inner: low,
      outer: low + thick,
      start: from,
    }
    pieces.push([node, slice, level])
  }
  return pieces
}

/**
 * Returns a slice in a shade of its series. A texture keeps its form in every
 * shade.
 */
function paint(
  scene: Scene.Scene,
  look: Round.Options['look'],
  series: number,
  shade: Theme.Paint,
  d: string,
): Scene.Shape | undefined {
  const own = scene.series[series]
  if (!d || !own) return undefined
  const pen = look?.edge(scene, series)
  scene.series[series] = { ...own, fill: shade }
  const texture = look?.body(scene, series)
  scene.series[series] = own
  const fill =
    typeof texture === 'string' ? texture : (look?.pale(shade, 1) ?? shade)
  return ['path', { d, ...pen, fill }]
}
