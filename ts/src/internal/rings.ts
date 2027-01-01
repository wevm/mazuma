/**
 * Moves the slices of a ring, so that the ring never opens. The slices that
 * keep their order move to their new places. A slice that changes its order
 * closes at its old place, and opens at its new one.
 * @module
 */
import type { Form } from './identity.js'

/** The old shape of each slice. */
type Pairs = Map<Form, Form>

/** Where slices enter and leave, as angles. */
export type Ring = {
  /**
   * A slice opens where the next slice that stays was, after all the slices
   * that leave there.
   */
  readonly enter: (form: Form, key: 'aim' | 'now') => number
  /** A slice closes where the last slice that stays ends. */
  readonly leave: (form: Form) => number
}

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
): Ring {
  const sources = new Map([...pairs].map(([next, old]) => [old, next]))
  return {
    enter(form, key) {
      const own = sort(slices, markOf(form))
      const before = own
        .slice(own.indexOf(form))
        .map((other) => pairs.get(other))
        .find((old) => old !== undefined)
      if (before) return anglesOf(before, key)[0]
      const last = sort(olds, markOf(form)).at(-1)
      if (last) return anglesOf(last, key)[1]
      const [first = form] = own
      return anglesOf(first)[0]
    },
    leave(form) {
      const all = sort(olds, markOf(form))
      const after = all
        .slice(0, all.indexOf(form))
        .map((other) => sources.get(other))
        .findLast((next) => next !== undefined)
      if (after) return anglesOf(after)[1]
      const [first = all[0] ?? form] = sort(slices, markOf(form))
      return anglesOf(first)[0]
    },
  }
}

/** Returns the two ends of a slice. The first numbers of its shape hold them. */
function anglesOf(
  form: Form,
  key: 'aim' | 'now' = 'now',
): readonly [from: number, to: number] {
  const [from = 0, to = 0] = form[key]
  return [from, to]
}

/** Returns the angle that a slice fills. It is negative with the clock. */
function sizeOf(form: Form): number {
  const [from, to] = anglesOf(form)
  return to - from
}

function markOf(form: Form): number | undefined {
  const [entry] = form.entries
  return entry?.mark
}

/** Returns the slices of a mark in their order around the circle. */
function sort(
  forms: readonly Form[],
  mark: number | undefined,
): readonly Form[] {
  const own = forms.filter((form) => markOf(form) === mark)
  const size = own.reduce((sum, form) => sum + sizeOf(form), 0)
  const sign = size < 0 ? -1 : 1
  return own.sort((a, b) => {
    const [[from, to], [start, end]] = [anglesOf(a), anglesOf(b)]
    return (from - start || to - end) * sign
  })
}

/** A slice at the end of a chain of slices that keep their order. */
type Link = {
  readonly form: Form
  /** The place of the link before it, or -1. */
  readonly last: number
  /** Its place among the old slices. */
  readonly place: number
  /** The angles of the whole chain. */
  readonly sum: number
}

/**
 * Returns the slices that keep their order and that have the largest sum of
 * angles. It is the heaviest increasing subsequence of the old places.
 */
function findKept(
  next: readonly Form[],
  pairs: Pairs,
  olds: readonly Form[],
): ReadonlySet<Form> {
  const links: Link[] = []
  for (const form of next) {
    const old = pairs.get(form)
    if (!old) continue
    const place = olds.indexOf(old)
    let [last, most] = [-1, 0]
    for (const [i, link] of links.entries())
      if (link.place < place && link.sum > most) [last, most] = [i, link.sum]
    const size = Math.abs(sizeOf(form)) + Math.abs(sizeOf(old))
    links.push({ form, last, place, sum: most + size + 1e-6 })
  }
  let end: Link | undefined
  for (const link of links) if (link.sum > (end?.sum ?? 0)) end = link
  const kept = new Set<Form>()
  for (; end; end = links[end.last]) kept.add(end.form)
  return kept
}
