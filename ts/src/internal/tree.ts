/** @module Reads nested data for a treemap and for a sunburst. */
import type * as Chart from '../Chart.js'
import type * as Drill from '../Drill.js'
import type * as Scene from '../Scene.js'
import * as Numbers from './numbers.js'
import * as Round from './round.js'

/** A node on its way to a shape. */
export type Node = {
  readonly children: Node[]
  readonly depth: number
  /** The words that decide its color, when a field does. */
  readonly group: string
  readonly name: string
  readonly parent: Node | undefined
  /** Its place among its siblings. */
  readonly place: number
  /** Its place in the order of the data, from 0. */
  readonly row: number
  /** Its object in the data. */
  readonly cells: Chart.Row
  readonly series: number
  /** Its value, or the sum of its children. */
  value: number
}

/** Nested data. Each object can hold `children`. */
export type Json = { readonly [field: string]: unknown }

export type Options = Omit<Round.Options, 'data'> & {
  /** An object with children, or a list of such objects. */
  readonly data: Json | readonly Json[]
  /** The number of levels to show. Without it, a chart shows all of them. */
  readonly depth?: number | undefined
  /** Opens branches, such as `Drill.create()`. */
  readonly drill?: Drill.Drill | undefined
  /** Pixels between two nodes. */
  readonly gap?: number | undefined
  /** The field with the names. @default 'name' */
  readonly names?: string | undefined
  /** Pixels between a branch and its children. */
  readonly padding?: number | undefined
  /**
   * The branch that fills the plot, as a place in each list, such as `[0, 2]`.
   */
  readonly root?: readonly number[] | undefined
  /**
   * `false` keeps the order of the data. Without it, the largest node comes
   * first.
   */
  readonly sort?: boolean | undefined
  /** The field with the numbers. @default 'value' */
  readonly value?: string | undefined
}

/** The height of the names of the open branches. */
export const trail = 24

/** The largest number of branches with a color of their own. */
const branchesMax = 256

/** Reads every node, and names the series. A node comes before its children. */
export function read(
  scene: Scene.Scene,
  options: Options,
  kind: string,
  isOpen: boolean,
): readonly Node[] {
  const {
    data,
    fill,
    name: own = '',
    names = 'name',
    value = 'value',
  } = options
  const disc = Round.open(scene)
  const mark = disc.heights.length
  const root = Array.isArray(data)
    ? { children: data as readonly Json[] }
    : (data as Json)
  const first = (root['children'] ?? []) as readonly Json[]
  // The palette repeats after a few colors, so colors cannot tell many branches
  // apart.
  const isFlat =
    first.length > branchesMax ||
    !first.some(
      ({ children }) => (children as readonly Json[] | undefined)?.[0],
    )
  const isSplit = typeof fill === 'string' || (!fill && !isFlat)
  const shared = { ...options, data: undefined }
  const nodes: Node[] = []
  const waiting: (readonly [
    cell: Json,
    parent: Node | undefined,
    place: number,
  ])[] = [[root, undefined, 0]]
  for (let next; (next = waiting.pop());) {
    const [cell, parent, place] = next
    const name = Numbers.text(cell[names])
    const group =
      (typeof fill === 'string' && parent && Numbers.text(cell[fill])) ||
      (parent?.group ?? '')
    const word = isSplit ? (fill ? group : name) : own
    // Every branch of the root has a color, and its nodes share it.
    const isPlain = !parent || (!fill && parent.parent)
    const node: Node = {
      cells: cell as Chart.Row,
      children: [],
      depth: parent ? parent.depth + 1 : 0,
      group,
      name,
      parent,
      place,
      row: nodes.length,
      series: isPlain
        ? (parent?.series ?? 0)
        : Round.seriesOf(scene, shared, word, isSplit, mark),
      value: Number(cell[value] ?? 0),
    }
    parent?.children.push(node)
    nodes.push(node)
    const below = ((cell['children'] ?? []) as readonly Json[]).map(
      (child, i) => [child, node, i] as const,
    )
    waiting.push(...below.reverse())
  }
  // A treemap has no space for a value that its children lack. A sunburst shows
  // it as a gap.
  for (const node of [...nodes].reverse()) {
    if (!node.children[0]) continue
    const sum = node.children.reduceRight((sum, child) => sum + child.value, 0)
    node.value = isOpen ? Math.max(node.value, sum) : sum
  }
  const parts = nodes[0]!.children
  Round.describe(scene, kind, parts, shared)
  return nodes
}

/** Returns the node that fills the plot. */
export function openOf(nodes: readonly Node[], options: Options): Node {
  const [root] = nodes
  const { drill, root: way = [] } = options
  let node = root!
  for (const place of drill?.root ?? way) node = node.children[place] ?? node
  return node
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
