/** @module Finds where a place of one drawing lies in another one. */
import * as Scale from '../scale.js'
import type { Axis, Data } from './data.js'

/** Turns a pixel of one drawing into the pixel of the same value in another drawing. */
export type Trace = (px: number) => number

const stay: Trace = (px) => px

/** The largest distance of a place from the card, in pixels. */
const far = 1e5

/** Returns the axis of a mark in one direction, or the first one. */
export const find = (data: Data, name: string): Axis | undefined =>
  data.axes.find((axis) => axis.name === name) ??
  data.axes.find((axis) => axis.name[0] === name[0])

/** Returns the scale of an axis. The place of a name is its value. */
const open = (axis: Axis) =>
  Scale.create(axis.type === 'category' ? { ...axis, type: 'linear' } : axis)

/** Returns whether two axes show the names that they share in one order. */
export function isInOrder(from: Axis | undefined, to: Axis | undefined): boolean {
  if (from?.type !== 'category' || to?.type !== 'category') return true
  const places = new Map(to.names!.map((name, i) => [name, i]))
  const found = from.names!.flatMap((name) => places.get(name) ?? [])
  return found.every((place, i) => i === 0 || place > found[i - 1]!)
}

/** Follows a value from an axis to the same axis in another drawing. */
export function follow(from: Axis | undefined, to: Axis | undefined): Trace {
  if (!from || !to || (from.type === 'category') !== (to.type === 'category')) return stay
  const [first, last] = [open(from), open(to)]
  // A value far outside the plot has no limit on some axes.
  const bound = (px: number | undefined, other: number) =>
    px === undefined || Number.isNaN(px) ? other : Math.max(-far, Math.min(px, far))
  if (from.type !== 'category')
    return (px) => bound(last.px(first.invert(px)), px)

  const places = new Map(to.names!.map((name, i) => [name, i]))
  const known = from.names!.map((name) => places.get(name))
  // A name that only one drawing has keeps its distance to the nearest name that both have.
  const near = known.map((_, i) => {
    for (let away = 0; away < known.length; away++)
      for (const other of [i - away, i + away])
        if (known[other] !== undefined) return other
    return undefined
  })
  return (px) => {
    const at = Number(first.invert(px))
    const other = near[Math.max(0, Math.min(Math.round(at), known.length - 1))]
    return other === undefined ? px : bound(last.px(known[other]! + at - other), px)
  }
}

/** Returns the pixel of zero, or of the end of the axis that is nearest to it. */
export function zero(axis: Axis | undefined, other: number): number {
  if (!axis) return other
  const [low, high] = axis.range
  const px = open(axis).px(0)
  if (px === undefined || !Number.isFinite(px)) return low
  return Math.max(Math.min(low, high), Math.min(px, Math.max(low, high)))
}
