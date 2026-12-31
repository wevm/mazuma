/** @module Trees in chart files. */
import { drill } from '../drill.js'
import type { Json } from '../internal/tree.js'
import { sunburst } from '../marks/sunburst.js'
import { sunburstLabel } from '../marks/sunburst_label.js'
import { treemap } from '../marks/treemap.js'
import { treemapLabel } from '../marks/treemap_label.js'
import { circleOf, commonOf, type Kind, labelOf } from './disc.js'
import * as Reader from './reader.js'

/** The largest number of nodes, and of levels below the root. */
const nodesMax = 10_000
const levelsMax = 32

export const tree: Kind = {
  keys: 'aspect center depth drill end gap header inner layout outer padding root sort start value',
  read(own, context) {
    const names = Reader.text(own, 'names') ?? 'name'
    const value = Reader.text(own, 'value') ?? 'value'
    const root = rootOf(own)
    check(context.data, 'data', names, value, root, own)
    const label = labelOf(own)
    const { dx, dy, text } = label ?? {}
    const open = Reader.flag(own, 'drill') ? drill(root) : undefined
    if (open) context.parts.push(open)
    const depth = Reader.number(own, 'depth', 1, levelsMax)
    const options = {
      ...commonOf(own, context),
      data: context.data as Json,
      depth: depth === undefined ? undefined : Math.floor(depth),
      drill: open,
      gap: Reader.number(own, 'gap', 0, 100),
      names,
      padding: Reader.number(own, 'padding', 0, 100),
      root,
      sort: Reader.flag(own, 'sort'),
      value,
    }
    const circle = circleOf(own)
    if (Reader.name(own, 'layout', ['sunburst', 'treemap']) === 'sunburst')
      return sunburst({ ...options, ...circle, label: label && sunburstLabel({ dx, dy, text }) })
    return treemap({
      ...options,
      aspect: Reader.number(own, 'aspect', 0.1, 10),
      header: Reader.flag(own, 'header'),
      label: label && treemapLabel({ dx, dy, text }),
    })
  },
}

/** Reads the open branch, as a place in each list. */
function rootOf(own: Reader.Reader): readonly number[] {
  const { root = [] } = own.value
  const isPlace = (place: unknown) => typeof place === 'number' && place >= 0 && place < nodesMax
  if (Array.isArray(root) && root.length <= levelsMax && root.every(isPlace))
    return root.map(Math.floor)
  throw new Reader.FileError(own.place('root'), 'expected the places of the open branches')
}

/** Checks every node, and the way to the open branch. */
function check(
  data: unknown, path: string, names: string, value: string, root: readonly number[],
  own: Reader.Reader,
): void {
  const isList = Array.isArray(data)
  const waiting: [cell: unknown, path: string, level: number][] = [
    [isList ? { children: data } : data, path, 0],
  ]
  let count = 0
  for (let next; (next = waiting.pop()); ) {
    const [cell, place, level] = next
    if (typeof cell !== 'object' || cell === null || Array.isArray(cell))
      throw new Reader.FileError(place, 'expected an object')
    if (++count > nodesMax) throw new Reader.FileError(path, 'a tree holds 10000 nodes or fewer')
    if (level > levelsMax) throw new Reader.FileError(place, 'a tree has 32 levels or fewer')
    const { children = [], [names]: name = '', [value]: size = 0 } = cell as Reader.Json
    if (name !== null && typeof name !== 'string' && typeof name !== 'number')
      throw new Reader.FileError(`${place}.${names}`, 'expected text')
    if (size !== null && !(typeof size === 'number' && size >= 0))
      throw new Reader.FileError(`${place}.${value}`, 'expected a number of 0 or more')
    if (children !== null && !Array.isArray(children))
      throw new Reader.FileError(`${place}.children`, 'expected a list')
    const list = isList && !level ? place : `${place}.children`
    for (const [i, child] of ((children ?? []) as readonly unknown[]).entries())
      waiting.push([child, `${list}[${i}]`, level + 1])
  }
  let branch = (isList ? { children: data } : data) as { children?: readonly Json[] }
  for (const place of root) {
    branch = (branch.children?.[place] ?? {}) as typeof branch
    if (!branch.children?.[0])
      throw new Reader.FileError(own.place('root'), 'the data has no branch at this place')
  }
}
