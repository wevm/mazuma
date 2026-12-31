/** @module Finds the shape of an old picture that a shape of a new one continues. */
import type { Chart } from '../chart.js'
import type { Data } from './data.js'
import * as Ring from './ring.js'
import type { Picture, Shape } from './shape.js'
import * as Trace from './trace.js'

export type Traces = { readonly x: Trace.Trace; readonly y: Trace.Trace }

/** The drawing where a shape is, and the one that it goes to. */
export type Ends = readonly [from: Data | undefined, to: Data | undefined]

/** The largest distance between a label and its place on the axis, in pixels. */
const near = 12

/** Returns the names of the two axes of a mark. */
export function axesOf(chart: Chart, place: number | undefined): readonly [string, string] {
  const mark = chart.marks[place ?? -1]
  const axis = mark && 'axis' in mark ? mark.axis : undefined
  if (typeof axis === 'string') return axis[0] === 'x' ? [axis, 'y'] : ['x', axis]
  return axis ?? ['x', 'y']
}

/** Follows the axes of a shape from one drawing to another one. */
export function traceOf(chart: Chart, shape: Shape, [from, to]: Ends): Traces {
  const stay = (px: number) => px
  if (!from || !to || from.round) return { x: stay, y: stay }
  const [x, y] = axesOf(chart, shape.mark)
  const follow = (name: string) => Trace.follow(Trace.find(from, name), Trace.find(to, name))
  return { x: shape.on === 'y' ? stay : follow(x), y: shape.on === 'x' ? stay : follow(y) }
}

/** Moves the numbers of a shape along the axes. */
export function carry({ form, on }: Shape, numbers: readonly number[], traces: Traces): number[] {
  const { x, y } = traces
  const [a = 0, b = 0, c = 0, d = 0, ...rest] = numbers
  if (form.kind === 'box') {
    const [left, right, top, low] = [x(a), x(a + c), y(b), y(b + d)]
    const [width, height] = [Math.abs(right - left), Math.abs(low - top)]
    return [Math.min(left, right), Math.min(top, low), width, height, ...rest]
  }
  if (form.kind === 'line') return [x(a), y(b), x(c), y(d), ...rest]
  if (form.kind === 'dot') return [x(a), y(b), ...numbers.slice(2)]
  if (form.kind !== 'text') return [...numbers]
  // The letters of a value stand a little below their line.
  const drop = on === 'y' ? Number(form.element.getAttribute('font-size')) * 0.35 : 0
  const [left, low] = [x(a), y(b - drop) + drop]
  // A turned text has its place in the turn once more.
  if (numbers.length > 3) return [left, low, c, left, low, ...numbers.slice(5)]
  return [left, low, ...numbers.slice(2)]
}

export declare namespace find {
  type Options = {
    /** The old picture. Without it, the chart appears for the first time. */
    readonly before: Picture | undefined
    readonly chart: Chart
    readonly data: Data
    readonly shapes: readonly Shape[]
  }
}

/** Returns the old shape of each new one. A shape that enters has none. */
export function find(options: find.Options): ReadonlyMap<Shape, Shape> {
  const { before, chart, data, shapes } = options
  const pairs = new Map<Shape, Shape>()
  if (!before) return pairs
  const free = new Map<string, Shape[]>()
  for (const shape of before.shapes) {
    const list = free.get(shape.key)
    if (list) list.push(shape)
    else free.set(shape.key, [shape])
  }
  for (const shape of shapes) {
    const list = free.get(shape.key)
    if (!list?.[0]) continue
    // A gridline has no name, and an axis can write one word twice. Their place counts.
    const ends: Ends = [data, before.data]
    const index = shape.on ? findNear(shape, list, traceOf(chart, shape, ends)) : 0
    if (index >= 0) pairs.set(shape, list.splice(index, 1)[0]!)
  }
  // Two scatter charts without a common row have only their order in common.
  const isLoose = ({ item, mark }: Shape) =>
    item?.type === 'dot' && chart.marks[mark!]?.type === 'dot'
  const rest = new Map<string, Shape[]>()
  for (const old of [...free.values()].flat().filter(isLoose))
    rest.set(seriesOf(old), [...(rest.get(seriesOf(old)) ?? []), old])
  for (const shape of shapes.filter((own) => isLoose(own) && !pairs.has(own))) {
    const old = rest.get(seriesOf(shape))?.shift()
    if (old) pairs.set(shape, old)
  }
  Ring.part(chart, shapes, before.shapes, pairs)
  return pairs
}

/** Returns the key without the row: the mark and the series. */
const seriesOf = ({ key }: Shape) => key.split('|', 3).join('|')

/** Returns the index of the old shape that is nearest to the place of a new one, or -1. */
function findNear(shape: Shape, list: readonly Shape[], traces: Traces): number {
  const place = carry(shape, shape.now, traces)
  const far = (old: Shape) => Math.max(...[0, 1].map((i) => Math.abs(old.now[i]! - place[i]!)))
  const best = list.reduce((a, own, i) => (far(own) < far(list[a]!) ? i : a), 0)
  return far(list[best]!) < near ? best : -1
}
