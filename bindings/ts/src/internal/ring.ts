/**
 * Moves the slices of a ring, so that the ring never opens. The slices that keep their order move
 * to their new places. A slice that changes its order closes at its old place, and opens at its
 * new one.
 * @module
 */
import type { Chart } from '../chart.js'
import type { Shape } from './shape.js'

type Pairs = Map<Shape, Shape>
type Key = 'aim' | 'now'

/** Returns the slices of a mark in their order around the circle. */
function sort(shapes: readonly Shape[], mark: number | undefined): readonly Shape[] {
  const own = shapes.filter((shape) => shape.form.kind === 'slice' && shape.mark === mark)
  const size = own.reduce((sum, { now }) => sum + now[1]! - now[0]!, 0)
  const sign = size < 0 ? -1 : 1
  return own.sort((a, b) => (a.now[0]! - b.now[0]! || a.now[1]! - b.now[1]!) * sign)
}

/**
 * Returns the slices that keep their order and that have the largest sum of angles. It is the
 * heaviest increasing subsequence of the old places.
 */
function findKept(next: readonly Shape[], pairs: Pairs, old: readonly Shape[]): Set<Shape> {
  const all = next.filter((shape) => pairs.has(shape))
  const places = all.map((shape) => old.indexOf(pairs.get(shape)!))
  const best: { readonly last: number; readonly sum: number }[] = []
  for (const [i, shape] of all.entries()) {
    const { now } = pairs.get(shape)!
    let last = -1
    for (let k = 0; k < i; k++)
      if (places[k]! < places[i]! && best[k]!.sum > (best[last]?.sum ?? 0)) last = k
    const size = Math.abs(shape.now[1]! - shape.now[0]!) + Math.abs(now[1]! - now[0]!)
    best.push({ last, sum: (best[last]?.sum ?? 0) + size + 1e-6 })
  }
  const kept = new Set<Shape>()
  let at = best.reduce((top, { sum }, i) => (sum > (best[top]?.sum ?? 0) ? i : top), -1)
  for (; at >= 0; at = best[at]!.last) kept.add(all[at]!)
  return kept
}

/** Separates the slices that change their order from their old shapes, and so their labels. */
export function part(
  chart: Chart, shapes: readonly Shape[], olds: readonly Shape[], pairs: Pairs,
): void {
  for (const [i, { type }] of chart.marks.entries()) {
    if (type !== 'arc') continue
    const next = sort(shapes, i)
    const kept = findKept(next, pairs, sort(olds, i))
    const free = new Set(next.filter((shape) => !kept.has(shape)).map(({ owner }) => owner))
    for (const [shape] of pairs) if (shape.mark === i && free.has(shape.owner)) pairs.delete(shape)
  }
}

/** Returns the angles where slices enter and leave, beside the ones that stay. */
export function open(
  shapes: readonly Shape[], olds: readonly Shape[], pairs: ReadonlyMap<Shape, Shape>,
) {
  const sources = new Map([...pairs].map(([next, old]) => [old, next]))
  return {
    /** A slice opens where the next slice that stays was, after all the slices that leave there. */
    enter(shape: Shape, key: Key): number {
      const own = sort(shapes, shape.mark)
      const all = sort(olds, shape.mark)
      const next = own.slice(own.indexOf(shape)).find((other) => pairs.has(other))
      return (next ? pairs.get(next)![key][0] : all.at(-1)?.[key][1]) ?? own[0]!.now[0]!
    },
    /** A slice closes where the last slice that stays ends. */
    leave(shape: Shape): number {
      const all = sort(olds, shape.mark)
      const last = all.slice(0, all.indexOf(shape)).findLast((other) => sources.has(other))
      const first = sort(shapes, shape.mark)[0]
      return (last ? sources.get(last)!.now[1] : first?.now[0]) ?? all[0]!.now[0]!
    },
  }
}
