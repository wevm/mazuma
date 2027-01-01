/** @module Amounts that move between nodes, as in a Sankey diagram. */
import type * as Chart from './Chart.js'
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import * as Circle from './internal/circle.js'
import * as Numbers from './internal/numbers.js'
import { fade, inset } from './internal/paint.js'
import type { Point } from './internal/path.js'
import * as Round from './internal/round.js'

/** A node with its box, for the words beside it. */
export type Box = {
  /** The place of the node in pixels. */
  readonly box: Scene.Rect
  /** The name and the amount of the node. */
  readonly item: Round.Item
}

/**
 * Writes the words beside the nodes. `edge` is the left edge of the last
 * column. `room` is the space between two columns, or 0 for one.
 */
export type Label = (
  scene: Scene.Scene,
  nodes: readonly Box[],
  edge: number,
  room: number,
  options: create.Options,
) => void

/** A node on its way to a place. */
type Node = {
  column: number
  height: number
  readonly ins: Link[]
  readonly name: string
  readonly outs: Link[]
  readonly series: number
  value: number
  /** Its left edge. */
  x: number
  y: number
}

/** A link on its way to a place. */
type Link = {
  readonly cells: Chart.Row
  /** The distance from the top of its last node. */
  end: number
  readonly from: Node
  readonly row: number
  /** The distance from the top of its first node. */
  start: number
  readonly to: Node
  readonly value: number
  /** The pixels across the link. */
  width: number
}

/**
 * Draws one link for each row, and the nodes above the links. The width of a
 * link is its amount. The links name the nodes.
 *
 * @example
 * ```ts
 * import { Chart, Flow, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { source: 'Card', target: 'Settled', value: 420 },
 *   { source: 'Bank', target: 'Settled', value: 180 },
 *   { source: 'Card', target: 'Refunded', value: 35 },
 * ]
 * const marks = [Flow.create({ label: Label.flow() })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="370" …'
 * ```
 *
 * @param options - The fields of the links, and the form of the nodes.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const disc = Round.open(scene)
    const mark = disc.heights.length
    const [nodes, links] = read(scene, options, mark)
    disc.heights.push((width) => width * 0.55)
    settleColumns(nodes, links, options.isJustified ?? true)
    Round.describe(scene, 'Flow chart', nodes, options, false)
    return () => {
      const { format, label, name = 'Value' } = options
      const { nodeGap = 16, nodeWidth = 10 } = options
      const {
        plot: [left, top, across, down],
      } = scene
      const unit = settleHeights(nodes, down, nodeGap)
      stackLinks(nodes, unit)
      const last = nodes.reduce((most, { column }) => Math.max(most, column), 0)
      const wide = Math.min(nodeWidth, across / (last + 1) / 2)
      const step = last ? (across - wide) / last : 0
      for (const node of nodes) {
        node.x = left + node.column * step
        node.y += top
      }
      const items = links
        .filter(({ value }) => value > 0)
        .map((link) => drawLink(scene, options, mark, link, wide))
      const boxes = nodes.map((node, row) =>
        drawNode(scene, options, mark, node, row, wide),
      )
      const all = [...items, ...boxes.map(({ item }) => item)]
      disc.groups = [...disc.groups, { format, items: all, name }]
      label?.(scene, boxes, left + last * step, last && step - wide, options)
    }
  }
}

export declare namespace create {
  type Options = Round.Options & {
    /** How far a link stays level, from 0 to 1. @default 0.5 */
    readonly curve?: number | undefined
    /**
     * Whether the nodes without a next one stand in the last column.
     * @default true
     */
    readonly isJustified?: boolean | undefined
    /**
     * Writes the nodes, such as `Label.flow()`. Without it, they have no name.
     */
    readonly label?: Label | undefined
    /** The height between two nodes in pixels. @default 16 */
    readonly nodeGap?: number | undefined
    /** The width of a node in pixels. @default 10 */
    readonly nodeWidth?: number | undefined
    /**
     * The names of the nodes in their order. A link can then hold their places
     * in the list. Without it, the links name them.
     */
    readonly nodes?: readonly string[] | undefined
    /** The field with the start of a link. @default 'source' */
    readonly source?: string | undefined
    /** The field with the end of a link. @default 'target' */
    readonly target?: string | undefined
    /** The field with the amounts. @default 'value' */
    readonly value?: string | undefined
  }
}

/** Draws a link as a wide line between its two nodes. */
function drawLink(
  scene: Scene.Scene,
  options: create.Options,
  mark: number,
  link: Link,
  wide: number,
): Round.Item {
  const { cells, end, from, row, start, to, value, width } = link
  const { curve = 0.5, look = scene.look } = options
  const { series } = from
  const x1 = from.x + wide
  const y1 = from.y + start + width / 2
  const x2 = to.x
  const y2 = to.y + end + width / 2
  const bend = (x2 - x1) * curve
  const d =
    Circle.write('M', [x1, y1]) +
    Circle.write('C', [x1 + bend, y1], [x2 - bend, y2], [x2, y2])
  const { fill = scene.theme.label } = scene.series[series] ?? {}
  // A link is pale, so that links that cross stay visible.
  const stroke = look?.pale(fill, 0.3) ?? fade(fill, 0.3)
  const item: Round.Item = {
    at: [(x1 + x2) / 2, (y1 + y2) / 2],
    cells,
    name: `${from.name} → ${to.name}`,
    row,
    series,
    share: value / from.value,
    value,
  }
  return Round.show(
    scene,
    mark,
    item,
    [
      'path',
      {
        d,
        'stroke-width': width,
        stroke,
        fill: 'none',
        'stroke-linejoin': 'round',
      },
    ],
    {
      box: [
        x1,
        Math.min(y1, y2) - width / 2,
        x2 - x1,
        Math.abs(y2 - y1) + width,
      ],
    },
  )
}

/** Draws a node as a rectangle, and returns its box for the words. */
function drawNode(
  scene: Scene.Scene,
  options: create.Options,
  mark: number,
  node: Node,
  row: number,
  wide: number,
): Box {
  const { look = scene.look } = options
  const { name, series, value } = node
  const box: Scene.Rect = [node.x, node.y, wide, node.height]
  const at: Point = [node.x + wide / 2, node.y + node.height / 2]
  const pen = look?.edge(scene, series)
  const [x, y, width, height] = inset(
    box,
    pen?.['stroke-width'] as number | undefined,
  )
  const rx = Math.min(
    scene.theme.sizes?.bar?.radius ?? 0,
    Math.min(wide, node.height) / 2,
  )
  const fill = look?.body(scene, series) ?? scene.series[series]?.fill
  const item = Round.show(
    scene,
    mark,
    { at, name, row, series, share: 0, value },
    ['rect', { x, y, width, height, rx, ...pen, fill }],
    { box },
  )
  return { box, item }
}

/** Returns the sum of the amounts. */
function sumOf(links: readonly Link[]) {
  return links.reduce((sum, { value }) => sum + value, 0)
}

/**
 * Reads the nodes and their links. Without a list of nodes, the links name
 * them.
 */
function read(
  scene: Scene.Scene,
  options: create.Options,
  mark: number,
): readonly [readonly Node[], readonly Link[]] {
  const { data = scene.data, fill, name = '', nodes: names = [] } = options
  const {
    source = 'source',
    target = 'target',
    value: field = 'value',
  } = options
  const isField = typeof fill === 'string'
  const nodes: Node[] = []
  const known = new Map<string, Node>()
  const add = (own: string) => {
    const series = Round.seriesOf(
      scene,
      { ...options, data: undefined },
      isField ? own : name,
      isField,
      mark,
    )
    const node = {
      column: 0,
      height: 0,
      ins: [],
      name: own,
      outs: [],
      series,
      value: 0,
      x: 0,
      y: 0,
    }
    if (!known.has(own)) known.set(own, node)
    nodes.push(node)
    return node
  }
  names.forEach(add)
  const find = (cell: Chart.Row[string]) =>
    (typeof cell === 'number' && names.length
      ? nodes[cell]
      : known.get(Numbers.text(cell))) ?? add(Numbers.text(cell))
  const links = data.map((cells, row): Link => {
    const [from, to] = [find(cells[source]), find(cells[target])]
    const link = {
      cells,
      end: 0,
      from,
      row,
      start: 0,
      to,
      value: Round.numberOf(cells, field),
      width: 0,
    }
    from.outs.push(link)
    to.ins.push(link)
    return link
  })
  return [nodes, links]
}

/**
 * Puts each node in the column after the longest way to it, with the method of
 * Kahn.
 */
function settleColumns(
  nodes: readonly Node[],
  links: readonly Link[],
  isJustified: boolean,
): void {
  const waits = new Map(nodes.map((node) => [node, node.ins.length]))
  const queue = nodes.filter(({ ins }) => !ins[0])
  let last = 0
  // The loop reads the nodes that it adds.
  for (const node of queue) {
    node.value = Math.max(sumOf(node.ins), sumOf(node.outs))
    last = Math.max(last, node.column)
    for (const { to } of node.outs) {
      to.column = Math.max(to.column, node.column + 1)
      const left = (waits.get(to) ?? 0) - 1
      waits.set(to, left)
      if (!left) queue.push(to)
    }
  }
  // Each node that still waits has another one before it.
  const before = new Map<Node, Node>()
  let stuck: Node | undefined
  for (const { from, to } of links)
    if (waits.get(from)) before.set(to, (stuck = from))
  if (stuck) {
    // A node after a loop waits too. The way back from it ends inside the loop.
    for (let step = 0; step < nodes.length; step++)
      stuck = before.get(stuck) ?? stuck
    throw new CycleError({ node: stuck.name })
  }
  if (isJustified)
    for (const node of nodes) if (!node.outs[0]) node.column = last
}

/**
 * Moves the nodes to their heights, and returns the pixels of one unit. The
 * method is the one of d3-sankey: each node moves toward the weighted middle of
 * its neighbors, from the right to the left and back, and nodes that overlap
 * then move apart.
 */
function settleHeights(
  nodes: readonly Node[],
  height: number,
  gap: number,
): number {
  const columns: Node[][] = []
  for (const node of nodes) (columns[node.column] ??= []).push(node)
  // A crowded column has thinner gaps, and half of the height stays for the
  // nodes.
  const space = columns.reduce(
    (space, { length }) =>
      length > 1 ? Math.min(space, height / 2 / (length - 1)) : space,
    gap,
  )
  let unit = Infinity
  for (const column of columns) {
    const total = column.reduce((sum, { value }) => sum + value, 0)
    if (total > 0)
      unit = Math.min(unit, (height - space * (column.length - 1)) / total)
  }
  if (unit === Infinity) unit = 0
  for (const column of columns)
    for (const [i, node] of column.entries()) {
      node.y = i
      node.height = node.value * unit
    }

  const part = () => {
    for (const column of columns) moveApart(column, height, space)
  }
  part()
  let pull = 1
  for (let pass = 0; pass < 32; pass++) {
    pull *= 0.99
    for (const column of [...columns].reverse())
      for (const node of column) attract(node, node.outs, 'to', pull)
    part()
    for (const column of columns)
      for (const node of column) attract(node, node.ins, 'from', pull)
    part()
  }
  return unit
}

/** Moves a node toward the weighted middle of its neighbors on one side. */
function attract(
  node: Node,
  links: readonly Link[],
  side: 'from' | 'to',
  pull: number,
): void {
  let [total, weighted] = [0, 0]
  for (const { [side]: other, value } of links) {
    total += value
    weighted += (other.y + other.height / 2) * value
  }
  if (total > 0)
    node.y += (weighted / total - (node.y + node.height / 2)) * pull
}

/**
 * Moves the nodes of a column apart: down from the top first, and then up from
 * the bottom.
 */
function moveApart(column: readonly Node[], height: number, gap: number): void {
  const sorted = [...column].sort((a, b) => a.y - b.y)
  let next = 0
  for (const node of sorted) {
    node.y = Math.max(node.y, next)
    next = node.y + node.height + gap
  }
  let limit = height
  for (const node of sorted.reverse()) {
    const over = node.y + node.height - limit
    if (over <= 0) break
    node.y -= over
    limit = node.y - gap
  }
}

/**
 * Stacks the links at each node in the order of their other ends, so that they
 * do not cross.
 */
function stackLinks(nodes: readonly Node[], unit: number): void {
  for (const { ins, outs } of nodes) {
    let at = 0
    for (const link of [...outs].sort((a, b) => a.to.y - b.to.y)) {
      link.start = at
      link.width = link.value * unit
      at += link.width
    }
    at = 0
    for (const link of [...ins].sort((a, b) => a.from.y - b.from.y)) {
      link.end = at
      at += link.value * unit
    }
  }
}

/**
 * The links of a flow lead back to a node before them.
 *
 * @example
 * ```ts
 * import { Chart, Flow } from '@wevm/sanguine'
 *
 * const data = [
 *   { source: 'Paid', target: 'Refunded', value: 12 },
 *   { source: 'Refunded', target: 'Paid', value: 3 },
 * ]
 *
 * Chart.toSvg({ data, marks: [Flow.create({})] })
 * // @error: Flow.CycleError: the flow goes in a circle through 'Refunded'
 * ```
 *
 * @param options - The node that the error names.
 */
export class CycleError extends Error {
  override readonly name = 'Flow.CycleError'
  /** The name of a node in the circle. */
  readonly node: string
  constructor(options: CycleError.Options) {
    const { node } = options
    super(`the flow goes in a circle through '${node}'`)
    this.node = node
  }
}

export declare namespace CycleError {
  type Options = {
    /** The name of a node in the circle. */
    readonly node: string
  }
}
