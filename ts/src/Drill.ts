/** @module Opens the branches of a treemap and of a sunburst. */
import type * as Chart from './Chart.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import { haloOf, typeOf } from './internal/beside.js'
import * as Text from './internal/text.js'
import type { Node } from './internal/tree.js'

/** Remembers the open branch, and writes the way to it above the marks. */
export type Drill = {
  /** The names above the marks, with the branches that they open. */
  doors: (readonly [box: Scene.Rect, node: Node])[]
  readonly draw: (scene: Scene.Scene, open: Node) => void
  /** The nodes with a shape, in the order of their drawing. */
  nodes: readonly Node[]
  /** The open branch, as a place in each list. */
  root: readonly number[]
}

/**
 * Remembers the open branch of a tree. It is a part of the chart too, and it
 * opens a branch with a click or with Enter. The names above the marks and
 * Backspace lead back.
 *
 * @example
 * ```ts
 * import { Drill, Tooltip, Treemap } from '@wevm/sanguine'
 *
 * const data = { children: [{ name: 'dom', value: 130 }], name: 'app' }
 * const drill = Drill.create()
 * const chart = {
 *   data: [],
 *   marks: [Treemap.create({ data, drill })],
 *   parts: [Tooltip.create(), drill],
 * }
 * ```
 */
export function create(root: readonly number[] = []): Drill & Chart.Part {
  const own: Drill = {
    doors: [],
    draw(scene, open) {
      const {
        plot: [left, top],
        theme,
      } = scene
      const type: Theme.Type = theme.sizes?.legend ?? [13, 18]
      const middle = top + type[1] / 2
      const y = middle + type[0] * 0.35
      scene.disc!.drill = self
      self.doors = []
      let x = left
      for (const node of lineOf(open)) {
        const name = node.name || (node.parent ? '…' : 'All')
        const width = Text.width(name, type)
        const quiet = { fill: theme.quiet }
        if (node === open)
          Text.write(scene, name, x, y, typeOf(scene), haloOf(scene))
        else {
          Text.write(scene, name, x, y, type, quiet)
          Text.write(scene, '›', x + width + 7, y, type, quiet)
          self.doors.push([[x - 4, middle - 12, width + 8, 24], node])
        }
        x += width + 20
      }
    },
    nodes: [],
    root,
  }
  // Each chart has an object of its own.
  const part: Chart.Part = (stage) => listen(stage)
  const self = Object.assign(part, own)
  return self
}

/**
 * Opens a branch of the chart on the page. New data can bring another object.
 */
const listen: Chart.Part = (stage) => {
  const { root, select } = stage
  let active = -1
  stage.select = (index, row) => {
    active = index
    return select?.(index, row) ?? ''
  }
  const drillOf = () => stage.scene.disc?.drill

  /** Returns the branch of a node. The open one has nothing to open. */
  const branchOf = (index: number) => {
    const { nodes, root } = drillOf()!
    const node = nodes[index]
    const branch = node?.children[0] ? node : node?.parent
    return branch && `${wayOf(branch)}` !== `${root}` ? branch : undefined
  }
  const open = (node: Node | undefined) => {
    if (!node) return
    drillOf()!.root = wayOf(node)
    stage.select!(-1)
    stage.draw()
  }
  /** Returns the branch below a pointer. */
  const find = ({ offsetX: x, offsetY: y }: MouseEvent) => {
    const { find, plot } = stage.scene
    const { doors = [] } = drillOf() ?? {}
    const door = doors.find(
      ([[left, top, width, height]]) =>
        x >= left && x <= left + width && y >= top && y <= top + height,
    )
    return (
      door?.[1] ??
      (drillOf() && y >= plot[1] ? branchOf(find!(stage, x, y)) : undefined)
    )
  }

  root.addEventListener('pointermove', (event) => {
    root.style.cursor = find(event) ? 'pointer' : ''
  })
  root.addEventListener('click', (event) => open(find(event)))
  return () => {
    if (!drillOf()) return
    stage.scene.press = ({ key }) => {
      if (key === 'Enter') open(branchOf(active))
      if (key === 'Backspace') open(drillOf()!.doors.at(-1)?.[1])
    }
  }
}

/** Returns a node after every node above it. */
function lineOf(node: Node): readonly Node[] {
  const line: Node[] = []
  for (let own: Node | undefined = node; own; own = own.parent)
    line.unshift(own)
  return line
}

/** Returns the place of a branch in each list. */
function wayOf(node: Node): readonly number[] {
  return lineOf(node)
    .slice(1)
    .map(({ place }) => place)
}
