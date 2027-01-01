/** @module Nested data as rings around rings. */
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import * as Circle from './internal/circle.js'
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

/** Draws one ring for each level. A node lies in the angle of its parent. */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const nodes = Tree.read(scene, options, 'Sunburst chart', true)
    const disc = scene.disc!
    const mark = disc.heights.length
    disc.heights.push((width) => Math.min(width, 300) * 1.2)
    disc.circle ??= options
    return () => {
      const {
        depth = Infinity,
        drill,
        format,
        label,
        look = scene.look,
      } = options
      const { inner = 0.25, name = 'Value', outer = 1 } = options
      const { gap = scene.theme.sizes?.cell?.gap ?? 2, padding = gap } = options
      const open = Tree.openOf(nodes, options)
      let area = Round.areaOf(scene)
      if (drill) {
        drill.draw(scene, open)
        const [x, y, width, height] = area
        area = [x, y + Tree.trail, width, Math.max(height - Tree.trail, 1)]
      }
      const [center, reach] = Circle.fit(options, area)
      const [near, far] = [inner * reach, outer * reach]
      const below = Tree.below(nodes, open)
      const levels = below.reduce(
        (most, node) => Math.max(most, node.depth - open.depth),
        1,
      )
      const rings = Math.min(levels, depth)
      const between = Math.min(padding, (far - near) / rings / 2)
      const thick = (far - near - between * (rings - 1)) / rings
      const [start, end] = Circle.endsOf(options)
      disc.center = [...center, far]
      const starts = new Map([[open, start]])
      const shown: Tree.Node[] = []
      const items: Round.Item[] = []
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
        const part = Tree.partOf(node, open)
        const ring = near + (thick + between) * (level - 1)
        const slice = {
          center,
          end: from + (end - start) * part.share,
          inner: ring,
          outer: ring + thick,
          start: from,
        }
        // The rings become paler, so that a node and its children stay apart.
        const shade = shadeOf(
          scene,
          node.series,
          Math.max(1 - 0.22 * (level - 1), 0.3),
        )
        const d = Circle.outline(scene, slice, gap)
        const item = { ...part, at: Circle.heartOf(slice) }
        shown.push(node)
        const own = Round.show(
          scene,
          mark,
          item,
          paint(scene, look, node.series, shade, d),
          { slice },
        )
        items.push(own)
        const first = scene.texts.length
        label?.(scene, part, slice, shade, options)
        Round.claim(scene, own, first)
      }
      if (drill) drill.nodes = shown
      disc.groups = [...disc.groups, { format, hasShare: true, items, name }]
    }
  }
}

export declare namespace create {
  type Options = Tree.Options &
    Circle.Circle & {
      /** Writes the nodes, such as `Label.sunburst()`. */
      readonly label?: Label | undefined
    }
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
  if (!d) return undefined
  const own = scene.series[series]!
  const pen = look?.edge(scene, series)
  scene.series[series] = { ...own, fill: shade }
  const texture = look?.body(scene, series)
  scene.series[series] = own
  const fill =
    typeof texture === 'string' ? texture : (look?.pale(shade, 1) ?? shade)
  return ['path', { d, ...pen, fill }]
}
