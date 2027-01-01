/**
 * Moves the slices of a ring, so that the ring never opens. The slices that
 * keep their order move to their new places. A slice that changes its order
 * closes at its old place, and opens at its new one.
 * @module
 */
import type { Form } from './identity.js'

type Pairs = Map<Form, Form>

/**
 * Separates the slices that change their order from their old shapes, and
 * returns them.
 */
export function part(
  slices: readonly Form[],
  olds: readonly Form[],
  pairs: Pairs,
): readonly Form[] {
  return [...new Set(slices.map(markOf))].flatMap((mark) => {
    const next = sort(slices, mark)
    const kept = findKept(next, pairs, sort(olds, mark))
    const free = next.filter((form) => pairs.has(form) && !kept.has(form))
    for (const form of free) pairs.delete(form)
    return free
  })
}

/**
 * Returns the angles where slices enter and leave, beside the ones that stay.
 */
export function open(
  slices: readonly Form[],
  olds: readonly Form[],
  pairs: ReadonlyMap<Form, Form>,
) {
  const sources = new Map([...pairs].map(([next, old]) => [old, next]))
  return {
    /**
     * A slice opens where the next slice that stays was, after all the slices
     * that leave there.
     */
    enter(form: Form, key: 'aim' | 'now'): number {
      const own = sort(slices, markOf(form))
      const next = own
        .slice(own.indexOf(form))
        .find((other) => pairs.has(other))
      const last = sort(olds, markOf(form)).at(-1)
      return (
        (next ? pairs.get(next)![key][0] : last?.[key][1]) ?? own[0]!.now[0]!
      )
    },
    /** A slice closes where the last slice that stays ends. */
    leave(form: Form): number {
      const all = sort(olds, markOf(form))
      const last = all
        .slice(0, all.indexOf(form))
        .findLast((other) => sources.has(other))
      const [first] = sort(slices, markOf(form))
      return (
        (last ? sources.get(last)!.now[1] : first?.now[0]) ?? all[0]!.now[0]!
      )
    },
  }
}

function markOf(form: Form) {
  const {
    entries: [entry],
  } = form
  return entry!.mark
}

/** Returns the slices of a mark in their order around the circle. */
function sort(
  forms: readonly Form[],
  mark: number | undefined,
): readonly Form[] {
  const own = forms.filter((form) => markOf(form) === mark)
  const size = own.reduce((sum, { now }) => sum + now[1]! - now[0]!, 0)
  const sign = size < 0 ? -1 : 1
  return own.sort(
    (a, b) => (a.now[0]! - b.now[0]! || a.now[1]! - b.now[1]!) * sign,
  )
}

/**
 * Returns the slices that keep their order and that have the largest sum of
 * angles. It is the heaviest increasing subsequence of the old places.
 */
function findKept(
  next: readonly Form[],
  pairs: Pairs,
  old: readonly Form[],
): ReadonlySet<Form> {
  const all = next.filter((form) => pairs.has(form))
  const places = all.map((form) => old.indexOf(pairs.get(form)!))
  const best: { readonly last: number; readonly sum: number }[] = []
  for (const [i, form] of all.entries()) {
    const { now } = pairs.get(form)!
    let last = -1
    for (let k = 0; k < i; k++)
      if (places[k]! < places[i]! && best[k]!.sum > (best[last]?.sum ?? 0))
        last = k
    const size =
      Math.abs(form.now[1]! - form.now[0]!) + Math.abs(now[1]! - now[0]!)
    best.push({ last, sum: (best[last]?.sum ?? 0) + size + 1e-6 })
  }
  const kept = new Set<Form>()
  let at = best.reduce(
    (top, { sum }, i) => (sum > (best[top]?.sum ?? 0) ? i : top),
    -1,
  )
  for (; at >= 0; at = best[at]!.last) kept.add(all[at]!)
  return kept
}
