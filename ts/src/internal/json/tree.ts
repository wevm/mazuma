/** @module Trees in chart files. */
import * as Drill from '../../Drill.js'
import * as Label from '../../Label.js'
import * as Sunburst from '../../Sunburst.js'
import * as Treemap from '../../Treemap.js'
import type { Json } from '../tree.js'
import {
  amountOf,
  checkRim,
  circleOf,
  commonOf,
  labelOf,
  wordOf,
} from './disc.js'
import type { Kind } from './disc.js'
import * as Reader from './reader.js'

/** The largest number of nodes, and of levels below the root. */
const nodesMax = 10_000
const levelsMax = 32

/** Reads the trees of a file. */
export const tree: Kind = {
  keys: 'aspect center depth drill end gap header inner layout outer padding root sort start value',
  read(own, context) {
    const common = commonOf(own, context)
    const [data, path] = context.data(own)
    const names = Reader.text(own, 'names') ?? 'name'
    const value = Reader.text(own, 'value') ?? 'value'
    const isSunburst =
      Reader.name(own, 'layout', ['sunburst', 'treemap']) === 'sunburst'
    const circle = circleOf(own)
    if (isSunburst) checkRim(own, circle)
    const root = rootOf(own)
    const depth = Reader.number(own, 'depth', 1, levelsMax)
    const { fill } = own.value
    check(
      data,
      path,
      [names, ...(typeof fill === 'string' ? [fill] : [])],
      value,
    )
    const plain = {
      aspect: Reader.number(own, 'aspect', 0.1, 10),
      header: Reader.flag(own, 'header'),
    }
    const open = Reader.flag(own, 'drill') ? Drill.create(root) : undefined
    if (open) context.parts.push(open)
    const options = {
      ...common,
      data: data as Json,
      depth: depth === undefined ? undefined : Math.floor(depth),
      drill: open,
      gap: Reader.number(own, 'gap', 0, 100),
      names,
      padding: Reader.number(own, 'padding', 0, 100),
      root,
      sort: Reader.flag(own, 'sort'),
      value,
    }
    const label = labelOf(own)
    const { dx, dy, text } = label ?? {}
    checkRoot(data, root, own)
    return isSunburst
      ? Sunburst.create({
          ...options,
          ...circle,
          label: label && Label.sunburst({ dx, dy, text }),
        })
      : Treemap.create({
          ...options,
          ...plain,
          label: label && Label.treemap({ dx, dy, text }),
        })
  },
}

/** Reads the open branch, as a place in each list. */
function rootOf(own: Reader.Reader): readonly number[] {
  const root = Reader.list(own, 'root') ?? []
  const isPlace = (place: unknown): place is number =>
    typeof place === 'number' && place >= 0 && place < nodesMax
  if (root.length <= levelsMax && root.every(isPlace))
    return root.map(Math.floor)
  throw new Reader.FileError({
    path: own.place('root'),
    reason: 'expected the places of the open branches, such as [0, 2]',
  })
}

/** Checks every node in the order of the file. */
function check(
  data: unknown,
  path: string,
  words: readonly string[],
  value: string,
): void {
  const isList = Array.isArray(data)
  const waiting: [cell: unknown, path: string, level: number][] = [
    [isList ? { children: data } : data, path, 0],
  ]
  let count = 0
  for (let next; (next = waiting.pop());) {
    const [cell, place, level] = next
    if (++count > nodesMax)
      throw new Reader.FileError({
        path,
        reason: 'a tree holds 10000 nodes or fewer',
      })
    if (typeof cell !== 'object' || cell === null || Array.isArray(cell))
      throw new Reader.FileError({ path: place, reason: 'expected an object' })
    for (const key of words) wordOf(cell, key, place)
    amountOf(cell, value, place)
    const children = (cell as Reader.Json)['children'] ?? []
    if (!Array.isArray(children))
      throw new Reader.FileError({
        path: `${place}.children`,
        reason: 'expected a list',
      })
    if (level === levelsMax && children[0] !== undefined)
      throw new Reader.FileError({
        path: place,
        reason: 'a tree has 32 levels or fewer',
      })
    const list = isList && !level ? place : `${place}.children`
    const below = children.map(
      (child, i) => [child, `${list}[${i}]`, level + 1] as const,
    )
    for (const child of below.reverse()) waiting.push([...child])
  }
}

/** Checks the way to the open branch. */
function checkRoot(
  data: unknown,
  root: readonly number[],
  own: Reader.Reader,
): void {
  let branch = (Array.isArray(data) ? { children: data } : data) as {
    children?: readonly Json[] | undefined
  }
  for (const place of root) {
    branch = (branch.children?.[place] ?? {}) as typeof branch
    if (!branch.children?.[0])
      throw new Reader.FileError({
        path: own.place('root'),
        reason: 'the data has no branch at this place',
      })
  }
}
