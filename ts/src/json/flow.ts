/** @module Flows in chart files. */
import type { Row } from '../internal/types.js'
import { flow as mark } from '../marks/flow.js'
import { flowLabel } from '../marks/flow_label.js'
import { commonOf, type Kind, labelOf } from './disc.js'
import * as Reader from './reader.js'

/** The largest number of nodes, and of links. */
const nodesMax = 10_000
const linksMax = 20_000

export const flow: Kind = {
  keys: 'align curve node_gap node_width source target value',
  read(own, context) {
    const fields = {
      names: Reader.text(own, 'names') ?? 'name',
      source: Reader.text(own, 'source') ?? 'source',
      target: Reader.text(own, 'target') ?? 'target',
      value: Reader.text(own, 'value') ?? 'value',
    }
    const { links, nodes, path } = open(context.data, fields.names)
    checkLinks(links, path, nodes, fields)
    const label = labelOf(own)
    const { dx, dy, offset, text } = label ?? {}
    return mark({
      ...commonOf(own, context),
      curve: Reader.number(own, 'curve', 0, 1),
      data: links as readonly Row[],
      isJustified: Reader.choice(own, 'align', { justify: true, start: false }),
      label: label && flowLabel({ dx, dy, offset, text }),
      nodeGap: Reader.number(own, 'node_gap', 0, 400),
      nodeWidth: Reader.number(own, 'node_width', 1, 200),
      nodes,
      source: fields.source,
      target: fields.target,
      value: fields.value,
    })
  },
}

/** Returns the links, and the names of the nodes when the data lists them. */
function open(data: unknown, names: string) {
  if (Array.isArray(data)) return { links: data as readonly unknown[], path: 'data' }
  const own = Reader.open(data, 'data', 'links nodes')
  const { links = [], nodes = [] } = own.value
  for (const [key, list] of Object.entries({ links, nodes }))
    if (!Array.isArray(list)) throw new Reader.FileError(own.place(key), 'expected a list')
  const words = (nodes as readonly unknown[]).map((node, i) => {
    const place = `data.nodes[${i}]`
    if (typeof node !== 'object' || node === null)
      throw new Reader.FileError(place, 'expected an object')
    const name = (node as Reader.Json)[names] ?? ''
    if (typeof name === 'string' || typeof name === 'number') return `${name}`
    throw new Reader.FileError(`${place}.${names}`, 'expected text')
  })
  if (words.length > nodesMax)
    throw new Reader.FileError('data', 'a flow holds 10000 nodes or fewer')
  return { links: links as readonly unknown[], nodes: words, path: 'data.links' }
}

function checkLinks(
  links: readonly unknown[], path: string, nodes: readonly string[] | undefined,
  { source, target, value }: Readonly<Record<'source' | 'target' | 'value', string>>,
): void {
  if (links.length > linksMax)
    throw new Reader.FileError(path, 'a flow holds 20000 links or fewer')
  for (const [i, link] of links.entries()) {
    const place = `${path}[${i}]`
    if (typeof link !== 'object' || link === null)
      throw new Reader.FileError(place, 'expected an object')
    const cells = link as Reader.Json
    for (const key of [source, target]) {
      const end = cells[key] ?? ''
      const isPlace = nodes && typeof end === 'number'
      const isKnown = isPlace ? nodes[end] !== undefined : !nodes || nodes.includes(`${end}`)
      if (end === '' || !isKnown)
        throw new Reader.FileError(`${place}.${key}`, 'expected a node of the data')
    }
    const size = cells[value] ?? 0
    if (!(typeof size === 'number' && size >= 0))
      throw new Reader.FileError(`${place}.${value}`, 'expected a number of 0 or more')
  }
}
