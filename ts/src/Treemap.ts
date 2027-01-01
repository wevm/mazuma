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

/**
 * A node with its rectangle. The children of an open branch cover it, and its
 * name can stand above them.
 */
type Tile = readonly [
  node: Tree.Node,
  box: Scene.Rect,
  isOpen: boolean,
  isNamed: boolean,
]

/**
 * Draws every node inside the rectangle of the node above it. The area of a
 * node is its value.
 *
 * @example
 * ```ts
 * import { Chart, Label, Treemap } from '@wevm/sanguine'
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
 * const marks = [Treemap.create({ data: files, label: Label.treemap() })]
 *
 * Chart.toSvg({ data: [], marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" …'
 * ```
 *
 * @param options - The nested data, and the form of the rectangles.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const nodes = Tree.read(scene, options, 'Treemap', false)
    const disc = Round.open(scene)
    const mark = disc.heights.length
    disc.heights.push((width) => width * 0.6)
    disc.isPlain = true
    return () => {
      const { drill, format, label, name = 'Value' } = options
      const open = Tree.openOf(nodes, options)
      const area = Tree.drawTrail(scene, drill, open, scene.plot)
      const tiles = divide(scene, nodes, open, options, area)
      const items = tiles.map((tile) => {
        const [node, box, isOpen, isNamed] = tile
        const [x, y, width, height] = box
        const part = Tree.partOf(node, open)
        const item = Round.show(
          scene,
          mark,
          { ...part, at: [x + width / 2, y + height / 2] },
          paint(scene, options, tile),
          { box },
        )
        const from = scene.texts.length
        if (isNamed) {
          const type = typeOf(scene)
          const words = Text.fit(node.name, type, width - 8)
          const base = y + header / 2 + type[0] * 0.35 - 1
          if (words) Text.write(scene, words, x + 1, base, type, haloOf(scene))
        }
        if (!isOpen) label?.(scene, part, box, options)
        Round.claim(scene, item, from)
        return item
      })
      if (drill) drill.nodes = tiles.map(([node]) => node)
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
    /** Whether the name of a branch stands above its children. @default true */
    readonly header?: boolean | undefined
    /**
     * Writes the nodes, such as `Label.treemap()`. Without it, they have no
     * name.
     */
    readonly label?: Label | undefined
  }
}

/** Divides an area among the nodes below the open one. */
function divide(
  scene: Scene.Scene,
  nodes: readonly Tree.Node[],
  open: Tree.Node,
  options: create.Options,
  area: Scene.Rect,
): readonly Tile[] {
  const { aspect = 1.5, depth = Infinity, gap, padding = 0 } = options
  const { header: hasHeader = true } = options
  const boxes = new Map<Tree.Node, Scene.Rect>()
  if (area[3] >= 16 && open.value > 0) boxes.set(open, area)
  const tiles: Tile[] = []
  for (const node of Tree.below(nodes, open)) {
    const box = boxes.get(node)
    if (!box || box[2] <= 0 || box[3] <= 0) continue
    const level = node.depth - open.depth
    const isOpen = !!node.children[0] && level < depth
    let [x, y, width, height] = box
    if (level) {
      const isNamed =
        isOpen && hasHeader && level < 2 && height > header * 2.5 && width > 48
      tiles.push([node, box, isOpen, isNamed])
      if (isNamed) [y, height] = [y + header, height - header]
      const side = Math.min(padding, Math.min(width, height) / 2)
      ;[x, y, width, height] = [
        x + side,
        y + side,
        width - side * 2,
        height - side * 2,
      ]
    }
    if (!isOpen) continue
    const inside: Scene.Rect = [x, y, width, height]
    const below = Tree.ordered(node, options)
    // A wider space separates the branches of the root.
    const wide = level || !hasHeader ? 1 : 2
    const space = gap ?? (scene.theme.sizes?.cell?.gap ?? 2) * wide
    for (const [child, own] of squarify(below, inside, aspect))
      boxes.set(child, apart(own, inside, space / 2))
  }
  return tiles
}

/** Returns the rectangle of a node. */
function paint(
  scene: Scene.Scene,
  options: create.Options,
  tile: Tile,
): Scene.Shape {
  const [{ series }, box, isOpen] = tile
  const { look = scene.look } = options
  const rx = Math.min(
    scene.theme.sizes?.bar?.radius ?? 0,
    Math.min(box[2], box[3]) / 2,
  )
  const pen = isOpen ? undefined : look?.edge(scene, series)
  const [x, y, width, height] = inset(
    box,
    pen?.['stroke-width'] as number | undefined,
  )
  // A branch is a pale area behind its children.
  const shade = shadeOf(scene, series, 0)
  const fill = isOpen
    ? (look?.pale(shade, 1) ?? shade)
    : (look?.body(scene, series) ?? scene.series[series]?.fill)
  return ['rect', { x, y, width, height, rx, ...pen, fill }]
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
