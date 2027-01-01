/** @module Reads nested data for a treemap and for a sunburst. */
import type * as Chart from '../Chart.js'
import type * as Drill from '../Drill.js'
import type * as Scene from '../Scene.js'
import * as Numbers from './numbers.js'
import * as Round from './round.js'

/** A node on its way to a shape. */
export type Node = {
  /** The nodes below it, in the order of the data. */
  readonly children: Node[]
  /** The number of nodes above it. */
  readonly depth: number
  /** The words that decide its color, when a field does. */
  readonly group: string
  /** The words of its label. */
  readonly name: string
  /** The node above it. The root has none. */
  readonly parent: Node | undefined
  /** Its place among its siblings. */
  readonly place: number
  /** Its place in the order of the data, from 0. */
  readonly row: number
  /** Its object in the data. */
  readonly cells: Chart.Row
  /** The place of its series in the scene. */
  readonly series: number
  /** Its value, or the sum of its children. */
  value: number
}

/** Nested data. Each object can hold `children`. */
export type Json = { readonly [field: string]: unknown }

/** The options of a treemap and of a sunburst. */
export type Options = Omit<Round.Options, 'data'> & {
  /** An object with children, or a list of such objects. */
  readonly data: Json | readonly Json[]
  /** The number of levels to show. @default Infinity */
  readonly depth?: number | undefined
  /**
   * Opens branches, such as `Drill.create()`. Without it, a click opens none.
   */
  readonly drill?: Drill.Drill | undefined
  /** Pixels between two nodes. Without it, the theme sets them. */
  readonly gap?: number | undefined
  /** The field with the names. @default 'name' */
  readonly names?: string | undefined
  /**
   * Pixels between a branch and its children. Without it, a treemap has none,
   * and a sunburst has those of `gap`.
   */
  readonly padding?: number | undefined
  /**
   * The branch that fills the plot, as a place in each list, such as `[0, 2]`.
   * @default []
   */
  readonly root?: readonly number[] | undefined
  /**
   * Whether the largest node comes first. With `false`, the nodes keep the
   * order of the data.
   * @default true
   */
  readonly sort?: boolean | undefined
  /** The field with the numbers. @default 'value' */
  readonly value?: string | undefined
}

/** An object without a node, with its place below its parent. */
type Waiting = readonly [cells: Json, parent: Node | undefined, place: number]

/** The height of the names of the open branches. */
const trail = 24

/** The largest number of branches with a color of their own. */
const branchesMax = 256

/** Reads every node, and names the series. A node comes before its children. */
export function read(
  scene: Scene.Scene,
  options: Options,
  kind: string,
  isOpen: boolean,
): readonly Node[] {
  const { data, fill, name: own = '', names = 'name' } = options
  const { value = 'value' } = options
  const mark = Round.open(scene).heights.length
  const shared = { ...options, data: undefined }
  const top: Json = Array.isArray(data) ? { children: data } : (data as Json)
  const first = childrenOf(top)
  // The palette repeats after a few colors, so colors cannot tell many branches
  // apart.
  const hasBranches =
    first.length <= branchesMax && first.some((cell) => childrenOf(cell)[0])
  const isSplit = typeof fill === 'string' || (!fill && hasBranches)
  const nodes: Node[] = []
  const waiting: Waiting[] = [[top, undefined, 0]]
  for (let next; (next = waiting.pop());) {
    const [cells, parent, place] = next
    const name = Numbers.text(cells[names])
    const group =
      (typeof fill === 'string' && parent && Numbers.text(cells[fill])) ||
      (parent?.group ?? '')
    const branch = fill ? group : name
    // Every branch of the root has a color, and its nodes share it.
    const isPlain = !parent || (!fill && parent.parent)
    const node: Node = {
      cells: cells as Chart.Row,
      children: [],
      depth: parent ? parent.depth + 1 : 0,
      group,
      name,
      parent,
      place,
      row: nodes.length,
      series: isPlain
        ? (parent?.series ?? 0)
        : Round.seriesOf(scene, shared, isSplit ? branch : own, isSplit, mark),
      value: Number(cells[value] ?? 0),
    }
    parent?.children.push(node)
    nodes.push(node)
    const below = childrenOf(cells).map((child, i) => [child, node, i] as const)
    waiting.push(...below.reverse())
  }
  addUp(nodes, isOpen)
  const [root] = nodes
  Round.describe(scene, kind, root?.children ?? [], shared)
  return nodes
}

/** Returns the objects inside another one. */
function childrenOf(cells: Json): readonly Json[] {
  return (cells['children'] ?? []) as readonly Json[]
}

/**
 * Gives each branch the sum of its children. A treemap has no space for a value
 * that they lack. A sunburst is open, and it shows this value as a gap.
 */
function addUp(nodes: readonly Node[], isOpen: boolean): void {
  for (const node of [...nodes].reverse()) {
    if (!node.children[0]) continue
    const sum = node.children.reduceRight((sum, child) => sum + child.value, 0)
    node.value = isOpen ? Math.max(node.value, sum) : sum
  }
}

/** Returns the node that fills the plot. */
export function openOf(nodes: readonly Node[], options: Options): Node {
  const { drill, root = [] } = options
  // The first node is the root, and every tree has one.
  let node = nodes[0]!
  for (const place of drill?.root ?? root) node = node.children[place] ?? node
  return node
}

/**
 * Writes the names above the open node, and returns the space below them. A
 * mark without `drill` keeps the whole space.
 */
export function drawTrail(
  scene: Scene.Scene,
  drill: Drill.Drill | undefined,
  open: Node,
  area: Scene.Rect,
): Scene.Rect {
  if (!drill) return area
  drill.draw(scene, open)
  return [area[0], area[1] + trail, area[2], Math.max(area[3] - trail, 1)]
}

/** Returns a node and every node below it, in the order of the data. */
export function below(nodes: readonly Node[], open: Node): readonly Node[] {
  const end = nodes.findIndex(
    ({ depth }, i) => i > open.row && depth <= open.depth,
  )
  return nodes.slice(open.row, end < 0 ? undefined : end)
}

/** Returns the children with a size. */
export function ordered(node: Node, options: Options): readonly Node[] {
  const { children } = node
  const { sort = true } = options
  const known = children.filter(({ value }) => value > 0)
  return sort ? known.sort((a, b) => b.value - a.value) : known
}

/** Returns a node as a part of the open one. */
export function partOf(node: Node, open: Node): Round.Part {
  const { cells, name, row, series, value } = node
  return {
    cells,
    name,
    row,
    series,
    share: value / open.value,
    value,
  }
}
