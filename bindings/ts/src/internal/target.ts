/** @module Finds the stop that a pointer or a key means. */
import type { Reading } from './data.js'
import { clamp } from './dom.js'
import { readings, type Stage, shape } from './stage.js'

/** A stop, and one of its values. */
export type Target = readonly [at: number, row: number | null]

/** Returns the place of the first item with the least measure. */
export function nearest<item>(items: readonly item[], measure: (item: item) => number): number {
  const sizes = items.map(measure)
  return sizes.indexOf(sizes.reduce((a, b) => Math.min(a, b)))
}

/** Returns how far a value is from a point. The base axis counts first for a box. */
export function distance(stage: Stage, value: Reading, x: number, y: number): number {
  const { data } = stage
  const mark = value[6] > 0 && shape(stage, value[6])
  const isBox = mark && (data.veil || mark.tagName === 'rect')
  if (!isBox) return Math.hypot(value[4] - x, value[5] - y)
  const box = mark.getBBox()
  const right = Math.max(box.x - x, x - box.x - box.width, 0)
  const down = Math.max(box.y - y, y - box.y - box.height, 0)
  return data.level ? right * 1e4 + down : right + down * 1e4
}

/** Returns the pixels of the drawing below a pointer. */
export function toDrawing(stage: Stage, event: MouseEvent): readonly [x: number, y: number] {
  const box = stage.svg.getBoundingClientRect()
  const k = stage.data.size[0] / box.width
  return [(event.clientX - box.left) * k, (event.clientY - box.top) * k]
}

/** The whole chart is one target: the nearest position answers a pointer at any place. */
export function fromPoint(stage: Stage, event: MouseEvent): Target {
  const { data } = stage
  const [x, y] = toDrawing(stage, event)
  const at = nearest(data.stops, (s) => Math.abs(data.level ? s[0] - x : s[1] - y))
  const values = data.stops[at]![4]
  return [at, values.length < 2 ? null : nearest(values, (value) => distance(stage, value, x, y))]
}

/** Returns where a key leads, or `undefined` for another key. */
export function fromKey(stage: Stage, key: string): Target | undefined {
  const { at, data, row } = stage
  const last = data.stops.length - 1
  const step = (more: string, less: string) => (key === more ? 1 : key === less ? -1 : 0)
  const dx = step('ArrowRight', 'ArrowLeft')
  const dy = step('ArrowDown', 'ArrowUp')
  const page = step('PageDown', 'PageUp') * Math.ceil(last / 10)
  const edge = step('End', 'Home')
  if (!dx && !dy && !page && !edge) return undefined
  if (edge) return [edge > 0 ? last : 0, null]
  if (at === null) return [0, null]

  const next = clamp(at + page + (data.level ? dx : dy), 0, last)
  // The keys of the other direction choose one value of the stop.
  const turn = page ? 0 : data.level ? dy : dx
  const end = readings(stage).length - 1
  if (turn && !end) return undefined
  const chosen = turn ? clamp((row ?? (turn > 0 ? -1 : end + 1)) + turn, 0, end) : row
  const most = data.stops[next]![4].length - 1
  return [next, chosen === null || !most ? null : Math.min(chosen, most)]
}
