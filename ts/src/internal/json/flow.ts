/** @module Flows in chart files. */
import type * as Chart from '../../Chart.js'
import * as Flow from '../../Flow.js'
import * as Label from '../../Label.js'
import { amountOf, commonOf, labelOf, wordOf } from './disc.js'
import type { Kind } from './disc.js'
import * as Reader from './reader.js'

/** The largest number of nodes, and of links. */
const nodesMax = 10_000
const linksMax = 20_000

/** Reads the flows of a file. */
export const flow: Kind = {
  keys: 'align curve node_gap node_width source target value',
  read(own, context) {
    const common = commonOf(own, context)
    const [data, path] = context.data(own)
    const fields = {
      names: Reader.text(own, 'names') ?? 'name',
      source: Reader.text(own, 'source') ?? 'source',
      target: Reader.text(own, 'target') ?? 'target',
      value: Reader.text(own, 'value') ?? 'value',
    }
    const form = {
      nodeWidth: Reader.number(own, 'node_width', 1, 200),
      nodeGap: Reader.number(own, 'node_gap', 0, 400),
      curve: Reader.number(own, 'curve', 0, 1),
      isJustified: Reader.choice(own, 'align', { justify: true, start: false }),
    }
    const { links, nodes } = open(data, path, fields)
    const label = labelOf(own)
    const { dx, dy, offset, text } = label ?? {}
    return Flow.create({
      ...common,
      ...form,
      data: links as readonly Chart.Row[],
      label: label && Label.flow({ dx, dy, offset, text }),
      nodes,
      source: fields.source,
      target: fields.target,
      value: fields.value,
    })
  },
}

type Fields = Readonly<Record<'names' | 'source' | 'target' | 'value', string>>

/** Returns the links, and the names of the nodes when the data lists them. */
function open(data: unknown, path: string, fields: Fields) {
  if (Array.isArray(data)) {
    const links = data as readonly unknown[]
    checkLinks(links, path, path, undefined, fields)
    return { links, nodes: undefined }
  }
  const own = Reader.open(data, path, 'links nodes')
  const nodes = (Reader.list(own, 'nodes') ?? []).map((node, i) =>
    wordOf(Object(node), fields.names, `${path}.nodes[${i}]`),
  )
  const links = Reader.list(own, 'links') ?? []
  checkLinks(links, `${path}.links`, path, nodes, fields)
  return { links, nodes }
}

/**
 * Checks both ends of each link, and its size. Without a list of nodes, the
 * links name them.
 */
function checkLinks(
  links: readonly unknown[],
  path: string,
  whole: string,
  nodes: readonly string[] | undefined,
  fields: Fields,
): void {
  const { source, target, value } = fields
  if (links.length > linksMax)
    throw new Reader.FileError({
      path,
      reason: 'a flow holds 20000 links or fewer',
    })
  const known = new Set(nodes)
  const count = nodes?.length ?? 0
  for (const [i, link] of links.entries()) {
    const place = `${path}[${i}]`
    if (typeof link !== 'object' || link === null || Array.isArray(link))
      throw new Reader.FileError({ path: place, reason: 'expected an object' })
    for (const key of [source, target]) {
      const end = (link as Reader.Json)[key]
      const fail = (reason: string) =>
        new Reader.FileError({ path: `${place}.${key}`, reason })
      if (nodes && typeof end === 'number') {
        if (nodes[end] === undefined)
          throw fail(`the data has ${count} nodes, from 0`)
        continue
      }
      const name = wordOf(link, key, place)
      if (!name) throw fail('expected a node')
      if (!nodes) known.add(name)
      else if (!known.has(name))
        throw fail(
          `no node '${name}', the data has: ${nodes.slice(0, 8).join(', ')}`,
        )
    }
    amountOf(link, value, place)
  }
  if (Math.max(count, known.size) > nodesMax)
    throw new Reader.FileError({
      path: whole,
      reason: 'a flow holds 10000 nodes or fewer',
    })
}
