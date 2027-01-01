/** @module Nested data as rectangles in rectangles. */
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import { haloOf, typeOf } from './internal/beside.js'
import { inset } from './internal/paint.js'
import * as Round from './internal/round.js'
import { shadeOf } from './internal/shade.js'
import { squarify } from './internal/squarify.js'
import * as Text from './internal/text.js'
import * as Tree from './internal/tree.js'

/** Writes the words of a node without open children. */
export type Label = (
  scene: Scene.Scene,
  part: Round.Part,
  box: Scene.Rect,
  options: create.Options,
) => void
/** The height of the name above a branch. */
const header = 20

/** Draws every node inside the rectangle of the node above it. */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const nodes = Tree.read(scene, options, 'Treemap', false)
    const disc = scene.disc!
    const mark = disc.heights.length
    disc.heights.push((width) => width * 0.6)
    disc.isPlain = true
    return () => {
      const {
        aspect = 1.5,
        depth = Infinity,
        drill,
        format,
        gap,
        label,
      } = options
      const {
        header: hasHeader = true,
        look = scene.look,
        name = 'Value',
        padding = 0,
      } = options
      const { bar, cell } = scene.theme.sizes ?? {}
      const open = Tree.openOf(nodes, options)
      let area = scene.plot
      if (drill) {
        drill.draw(scene, open)
        area = [area[0], area[1] + Tree.trail, area[2], area[3] - Tree.trail]
      }
      const boxes = new Map<Tree.Node, Scene.Rect>()
      if (area[3] >= 16 && open.value > 0) boxes.set(open, area)
      const shown: Tree.Node[] = []
      const items: Round.Item[] = []
      for (const node of Tree.below(nodes, open)) {
        const box = boxes.get(node)
        const level = node.depth - open.depth
        if (!box || box[2] <= 0 || box[3] <= 0) continue
        const isOpen = node.children[0] !== undefined && level < depth
        let [x, y, width, height] = box
        if (level) {
          const part = Tree.partOf(node, open)
          const rx = Math.min(bar?.radius ?? 0, Math.min(width, height) / 2)
          const pen = isOpen ? undefined : look?.edge(scene, node.series)
          const [left, top, wide, high] = inset(
            box,
            pen?.['stroke-width'] as number | undefined,
          )
          // A branch is a pale area behind its children.
          const shade = shadeOf(scene, node.series, 0)
          const fill = isOpen
            ? (look?.pale(shade, 1) ?? shade)
            : (look?.body(scene, node.series) ??
              scene.series[node.series]!.fill)
          const item = { ...part, at: [x + width / 2, y + height / 2] as const }
          shown.push(node)
          const own = Round.show(
            scene,
            mark,
            item,
            [
              'rect',
              { x: left, y: top, width: wide, height: high, rx, ...pen, fill },
            ],
            { box },
          )
          items.push(own)
          const from = scene.texts.length
          if (!isOpen) label?.(scene, part, box, options)
          else if (
            hasHeader &&
            level < 2 &&
            height > header * 2.5 &&
            width > 48
          ) {
            const type = typeOf(scene)
            const words = Text.fit(node.name, type, width - 8)
            const base = y + header / 2 + type[0] * 0.35 - 1
            if (words)
              Text.write(scene, words, x + 1, base, type, haloOf(scene))
            y += header
            height -= header
          }
          Round.claim(scene, own, from)
          const side = Math.min(padding, Math.min(width, height) / 2)
          ;[x, y, width, height] = [
            x + side,
            y + side,
            width - side * 2,
            height - side * 2,
          ]
        }
        if (!isOpen) continue
        const below = Tree.ordered(node, options)
        const inside: Scene.Rect = [x, y, width, height]
        // A wider space separates the branches of the root.
        const space = gap ?? (cell?.gap ?? 2) * (level || !hasHeader ? 1 : 2)
        for (const [i, own] of squarify(
          below.map(({ value }) => value),
          inside,
          aspect,
        ).entries())
          boxes.set(below[i]!, apart(own, inside, space / 2))
      }
      if (drill) drill.nodes = shown
      disc.groups = [...disc.groups, { format, hasShare: true, items, name }]
    }
  }
}

export declare namespace create {
  type Options = Tree.Options & {
    /**
     * The width of a node for each pixel of its height that the layout aims
     * for.
     * @default 1.5
     */
    readonly aspect?: number | undefined
    /** `false` hides the names of the branches. @default true */
    readonly header?: boolean | undefined
    /** Writes the nodes, such as `Label.treemap()`. */
    readonly label?: Label | undefined
  }
}

/** Takes half of the gap from each side that touches another node. */
function apart(box: Scene.Rect, outer: Scene.Rect, half: number): Scene.Rect {
  const [x, y, width, height] = box
  const left = x > outer[0] + 0.01 ? half : 0
  const top = y > outer[1] + 0.01 ? half : 0
  const right = x + width < outer[0] + outer[2] - 0.01 ? half : 0
  const low = y + height < outer[1] + outer[3] - 0.01 ? half : 0
  return [
    x + left,
    y + top,
    Math.max(width - left - right, 0),
    Math.max(height - top - low, 0),
  ]
}
