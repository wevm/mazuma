/**
 * Names each shape of a picture. A shape keeps its name when rows arrive, leave, or change their
 * order, so a motion finds it again.
 * @module
 */
import type { Chart, Mark, Node, Row } from '../chart.js'
import type { Motion } from '../motion.js'
import type { Item } from '../scene.js'
import type { Data } from './data.js'

/** One entry of the output `marks`: a mark, a label, or the times of the theme. */
type Entry = {
  readonly edge?: readonly [gap: number, radius: number]
  readonly item?: Item
  /** The mark, the series, and the row that a text belongs to. */
  readonly label?: readonly [mark: number, series: number, row: number]
  readonly mark?: number
  readonly name?: string
  readonly place: number
  readonly times?: readonly [enter: number, update: number]
}

export type Named = {
  readonly edge?: readonly number[] | undefined
  readonly element: Element
  readonly item?: Item | undefined
  readonly key: string
  /** The place of the mark in the chart. */
  readonly mark?: number | undefined
  /**
   * The direction of a gridline, or of the label of an axis. The axis moves such a shape, and its
   * place names it.
   */
  readonly on?: 'x' | 'y' | undefined
  /** What a mark and its labels have in common: the mark, the series, and the row. */
  readonly owner?: string | undefined
  /** The name of the row. */
  readonly row?: string | undefined
}

/** Returns the way from the root to each node of a tree, in the order of its text. */
function listPaths(chart: Chart, mark: Mark & { readonly type: 'tree' }): readonly string[] {
  const data = (mark.data ?? chart.data) as Node | readonly Node[]
  const paths: string[] = []
  const rest: (readonly [Node, string])[] = [
    [Array.isArray(data) ? { children: data } : (data as Node), ''],
  ]
  for (let next = rest.pop(); next; next = rest.pop()) {
    const [node, way] = next
    const path = `${way}/${String(node[mark.names ?? 'name'] ?? '')}`
    paths.push(path)
    for (const child of [...(node.children ?? [])].reverse()) rest.push([child, path])
  }
  return paths
}

/** Returns what names the rows of a mark. */
function readRows(
  chart: Chart, place: number, data: Data, key: Motion['key'],
): (row: number, item?: Item) => string {
  const mark = chart.marks[place]!
  if (mark.type === 'tree') {
    const paths = listPaths(chart, mark)
    return (row) => paths[row] ?? String(row)
  }
  const own = ('data' in mark && mark.data) || chart.data
  const rows = (Array.isArray(own) ? own : []) as readonly Row[]
  const isFlow = mark.type === 'flow'
  const { names, x, y } = mark as Partial<Record<'names' | 'x' | 'y', unknown>>
  const base = data.level || data.round ? x : y
  const fields = (mark.type === 'cell' ? [x, y] : [names ?? base]).filter(
    (field) => typeof field === 'string',
  )
  return (row, item) => {
    const values = rows[row]
    if (isFlow || !values) return item && 'label' in item ? `${item.type} ${item.label}` : `${row}`
    if (key) return String(typeof key === 'function' ? key(values, row) : values[key])
    if (item && 'label' in item && item.label) return item.label
    // A dot of a scatter chart has no name. Its values stand for it while they stay the same.
    if (mark.type === 'dot' || !fields[0]) return JSON.stringify(values)
    return fields.map((field) => String(values[field])).join()
  }
}

/** Returns the direction that a shape of the frame moves in. */
function findAxis(element: Element, { plot, round }: Data): 'x' | 'y' | undefined {
  if (round) return undefined
  const at = (name: string) => Number(element.getAttribute(name))
  const [x, y, width, height] = plot
  if (element.tagName === 'text') {
    if (!element.getAttribute('style')?.includes('tabular-nums')) return undefined
    // A label of an upright axis stands a third of its size below its line at most.
    return at('y') < y || at('y') > y + height + at('font-size') / 2 ? 'x' : 'y'
  }
  if (element.tagName === 'line') {
    if (Math.abs(at('x2') - at('x1') - width) < 0.1) return 'y'
    return Math.abs(at('y2') - at('y1') - height) < 0.1 ? 'x' : undefined
  }
  if (element.tagName !== 'rect') return undefined
  if (Math.abs(at('height') - height) < 0.1 && at('width') < width) return 'x'
  return Math.abs(at('width') - width) < 0.1 && at('height') < height ? 'y' : undefined
}

export declare namespace read {
  type Options = {
    readonly chart: Chart
    readonly data: Data
    readonly key: Motion['key']
    /** The output `marks` of the core. */
    readonly list: string
    readonly svg: Element
  }
  type Result = { readonly shapes: readonly Named[]; readonly times: readonly [number, number] }
}

/** Names the shapes of a picture in their order. */
export function read(options: read.Options): read.Result {
  const { chart, data, key, list, svg } = options
  const entries = JSON.parse(list) as readonly Entry[]
  const known = new Map(entries.map((entry) => [entry.place, entry]))
  const rows = chart.marks.map((_, i) => readRows(chart, i, data, key))
  // The place of a mark among the ones of its type stays when another type comes before it.
  const groups = chart.marks.map(
    ({ type }, i) => `${type}${chart.marks.slice(0, i).filter((own) => own.type === type).length}`,
  )
  // A label has the name of its mark. The core knows more about a mark than its row says.
  const names = new Map<string, string>()
  for (const { item, mark } of entries)
    if (item && mark !== undefined && 'row' in item)
      names.set(`${mark} ${item.row}`, rows[mark]!(item.row, item))
  const counts = new Map<string, number>()
  const header = data.head.map(Math.abs)
  // The dot at the end of a line marks the last value, and not one row.
  const dots = new Map<string, number>()
  const lineOf = ({ item, mark, name }: Entry) =>
    item?.type === 'dot' && chart.marks[mark!]?.type !== 'dot' ? `${mark} ${name}` : ''
  for (const entry of entries) dots.set(lineOf(entry), (dots.get(lineOf(entry)) ?? 0) + 1)
  const shapes = [...svg.children].flatMap((element, place): readonly Named[] => {
    if (/^(defs|style|title|g)$/.test(element.tagName) && !known.has(place)) return []
    const { edge, item, label, mark = label?.[0], name } = known.get(place) ?? { place }
    const isHead = header.includes(place)
    const on = mark === undefined && !isHead ? findAxis(element, data) : undefined
    let owner: string | undefined
    let row: string | undefined
    let text = `${element.tagName} ${on ?? ''} ${element.getAttribute('text-anchor') ?? ''}`
    if (mark !== undefined) {
      const series = name ?? (label ? data.series[label[1]]?.[0] : '')
      const at = label ? label[2] : item && 'row' in item ? item.row : undefined
      const paint = item?.type === 'path' ? item.paint : ''
      if (at !== undefined) row = names.get(`${mark} ${at}`) ?? rows[mark]!(at)
      owner = [groups[mark], series, row].join('|')
      const isLast = item && dots.get(lineOf(known.get(place)!)) === 1
      const own = isLast && !!lineOf(known.get(place)!) ? [groups[mark], series].join('|') : owner
      text = [label ? 'label' : item!.type, own, paint].join('|')
    } else if (isHead) text = `head ${header.indexOf(place)}`
    else if (element.tagName === 'text') text += element.textContent
    // Another theme gives the background another color, and it stays the background.
    else if (!on && element.tagName !== 'rect') text += element.getAttribute('fill')
    // Two shapes can have one name, such as two rows with the same values.
    const count = counts.get(text) ?? 0
    counts.set(text, count + 1)
    return [{ edge, element, item, key: on ? text : `${text}#${count}`, mark, on, owner, row }]
  })
  const times = entries.find((entry) => entry.times)?.times ?? [0, 0]
  return { shapes, times }
}
