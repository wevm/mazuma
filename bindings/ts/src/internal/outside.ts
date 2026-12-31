/** @module Decides where the shapes of a chart are before they enter and after they leave. */
import type { Chart } from '../chart.js'
import * as Match from './match.js'
import type { Shape, Track } from './shape.js'
import * as Trace from './trace.js'

/** Returns the numbers of a shape before it enters, or after it leaves. The last is its opacity. */
export type Outside = (shape: Shape, isLeaving: boolean) => readonly number[]

export declare namespace create {
  type Options = Match.find.Options & {
    readonly pairs: ReadonlyMap<Shape, Shape>
    /** The ways that are known already. A label follows the way of its bar. */
    readonly tracks: readonly Track[]
  }
}

export function create(options: create.Options): Outside {
  const { before, data } = options
  // The place of a shape has no meaning in a chart of another kind.
  if (before && !before.data.round !== !data.round) return ({ now }) => [...now.slice(0, -1), 0]
  return data.round ? onRound(options) : onPlane(options)
}

/** Returns how far the edge of a bar beside its label moves. */
function lead(label: readonly number[], isLevel: boolean, own: Track, isLeaving: boolean): number {
  const [at, size] = isLevel ? [1, 3] : [0, 2]
  const [rest, far] = isLeaving ? [own.from, own.to] : [own.to, own.from]
  const edges = [rest[at]!, rest[at]! + rest[size]!].map((edge) => Math.abs(edge - label[at]!))
  const side = edges[0]! < edges[1]! ? 0 : 1
  return far[at]! + far[size]! * side - rest[at]! - rest[size]! * side
}

/** Decides for a chart with straight axes. */
function onPlane(options: create.Options): Outside {
  const { before, chart, data, pairs, tracks } = options
  const isLevel = !!data.level
  const [at, size] = isLevel ? [1, 3] : [0, 2]
  const kept = new Set([...pairs.keys()].map(({ mark, row }) => `${mark} ${row}`))

  /** Closes a bar at zero, or in the stack or the range that it is a part of. */
  const close = (shape: Shape, place: number[], target: Match.Ends[1], chart: Chart) => {
    const name = Match.axesOf(chart, shape.mark)[isLevel ? 1 : 0]
    const [start, end] = [place[at]!, place[at]! + place[size]!]
    const zero = Trace.zero(Trace.find(target ?? data, name), isLevel ? end : start)
    const isNear = Math.abs(start - zero) < Math.abs(end - zero)
    const isStacked = !!before && kept.has(`${shape.mark} ${shape.row}`)
    const isRange = shape.item?.type === 'bar' && /^(horizontal|vertical)$/.test(shape.item.end)
    // A part of a stack that stays grows from the part below it. A range grows from its middle.
    place[at] = isRange ? (start + end) / 2 : isStacked ? (isNear ? start : end) : zero
    place[size] = 0
    return [...place, 1]
  }

  return (shape, isLeaving) => {
    const ends: Match.Ends = isLeaving ? [before?.data, data] : [data, before?.data]
    const { form, item, mark, now, on, owner } = shape
    const own = isLeaving && before ? before.chart : chart
    const numbers = now.slice(0, -1)
    const isFree = !on && mark === undefined
    const traces = Match.traceOf(own, shape, ends)
    const place = isFree ? numbers : Match.carry(shape, numbers, traces)
    // Two sets of labels on one axis take turns, because they can lie on each other.
    if (on && form.kind === 'text') return [...place, -1]
    if (item?.type === 'dot') return [place[0]!, place[1]!, 0, 0]
    if (item?.type === 'bar' && form.kind === 'box') return close(shape, place, ends[1], own)
    // The label of a bar moves with the end of the bar.
    const isBar = ({ shape: other }: Track) =>
      other?.owner === owner && other?.item?.type === 'bar' && other.form.kind === 'box'
    const bar = form.kind === 'text' && owner ? tracks.find(isBar) : undefined
    if (bar) place[at] = now[at]! + lead(now, isLevel, bar, isLeaving)
    return [...place, 0]
  }
}

/** Decides for a circle, a funnel, a tree, and a flow. */
function onRound(options: create.Options): Outside {
  const { before, chart, data, pairs, shapes } = options
  const { aim, center } = data.round!
  const isSlice = ({ form }: Shape) => form.kind === 'slice'
  const slices = shapes.filter(isSlice)
  const hub = Math.min(...slices.map(({ form }) => form.fields[2]!))
  const sources = new Map([...pairs].map(([next, old]) => [old, next]))

  const closeSlice = (shape: Shape, type: string | undefined, isLeaving: boolean) => {
    const numbers = [...shape.now]
    const [start = 0, end = 0] = numbers
    if (type === 'bar' && aim === 'angle') {
      numbers[2] = numbers[3] = hub
      return numbers
    }
    const own = (isLeaving ? before!.shapes.filter(isSlice) : slices).filter(
      ({ mark }) => mark === shape.mark,
    )
    let angle = type === 'bar' || !before ? own[0]!.now[0]! : (start + end) / 2
    if (type === 'arc' && before) {
      // A slice opens where the slice before it ends, so the circle has no gap.
      const others = isLeaving ? sources : pairs
      const last = own.slice(0, own.indexOf(shape)).findLast((other) => others.has(other))
      angle = last ? others.get(last)!.now[1]! : own[0]!.now[0]!
    }
    numbers[0] = numbers[1] = angle
    if (type === 'tree' && before) numbers[numbers.length - 1] = 0
    return numbers
  }

  return (shape, isLeaving) => {
    const type = (isLeaving && before ? before.chart : chart).marks[shape.mark ?? -1]?.type
    if (isSlice(shape)) return closeSlice(shape, type, isLeaving)
    const numbers = [...shape.now]
    const last = numbers.length - 1
    numbers[last] = 0
    if (type === 'funnel' && shape.form.kind === 'outline') {
      const xs = numbers.slice(0, -1).filter((_, i) => i % 2 === 0)
      const middle = (Math.min(...xs) + Math.max(...xs)) / 2
      return numbers.map((value, i) => (i % 2 || i === last ? value : middle))
    }
    if (type !== 'area' && type !== 'line') return numbers
    if (shape.form.kind === 'dot') return [center[0], center[1], 0, 0]
    return numbers.map((_, i) => (i === last ? 1 : center[i % 2]!))
  }
}
