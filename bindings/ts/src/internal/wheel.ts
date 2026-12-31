/**
 * Moves the marks around a circle. A page loads this module with the first round chart that moves.
 * @module
 */
import type { Wheel } from './form.js'
import type { Line, Morph } from './outline.js'
import type * as Page from './page.js'

/** The slices of one frame. */
export type Slices = { readonly add: Wheel; readonly draw: () => void }

/** Collects the slices of a frame. The core draws all of them in one call. */
export function collect(page: Page.Page): Slices {
  const { module } = page.options
  let slices: (readonly [Element, readonly number[]])[] = []
  return {
    add: (element, fields) => slices.push([element, fields]),
    draw() {
      if (!slices[0]) return
      const numbers = slices.flatMap(([, [start, end, inner, outer, x, y, gap, radius]]) => [
        ...[x!, y!, inner!, outer!, start!, end!, gap!, radius!],
      ])
      const rows = new Uint8Array(numbers.length * 8)
      const view = new DataView(rows.buffer)
      numbers.forEach((value, i) => view.setFloat64(i * 8, value, true))
      const text = page.tools!.draw({ chart: '', module, output: 'slices', rows })
      text.split('\n').forEach((outline, i) => slices[i]?.[0].setAttribute('d', outline))
      slices = []
    },
  }
}

/** Returns the pieces of a list between the places where a loop ends. */
function split(line: Line): readonly (readonly number[])[] {
  const loops: number[][] = [[]]
  line.words.forEach((word, i) => {
    if (word.includes('Z') && i < line.fields.length) loops.push([])
    if (i < line.fields.length) loops.at(-1)!.push(i)
  })
  return loops
}

/**
 * Returns the place of each corner in one of the loops. A corner that the loop lacks lies on the
 * side between its neighbors.
 */
function spread(
  all: readonly string[],
  own: readonly string[],
  points: readonly (readonly number[])[],
): readonly (readonly number[])[] {
  const places = new Map(own.map((name, i) => [name, i]))
  /** Finds the nearest corner of the loop in one direction. */
  const find = (from: number, step: number) => {
    for (let far = 0; far < all.length; far++) {
      const index = (((from + step * far) % all.length) + all.length) % all.length
      const at = places.get(all[index]!)
      if (at !== undefined) return { far, point: points[at]! }
    }
    return { far: 0, point: points[0]! }
  }
  return all.map((_, i) => {
    const [left, right] = [find(i, -1), find(i, 1)]
    const share = left.far / (left.far + right.far || 1)
    return left.point.map((value, side) => value + (right.point[side]! - value) * share)
  })
}

/**
 * Returns where the point of a new row starts, or where the one of an old row ends. It stays on
 * its corner of the loop.
 */
export function ride(
  loops: readonly Morph[],
  [x = 0, y = 0]: readonly number[],
  isLeaving: boolean,
): { readonly aim: readonly number[]; readonly place: readonly number[] } | undefined {
  for (const { aim, from, to } of loops) {
    const [own, other] = isLeaving ? [from, to] : [to, from]
    for (let i = 0; i < own.length; i += 2) {
      if (Math.hypot(own[i]! - x, own[i + 1]! - y) > 0.1) continue
      // The point grows from nothing, and it shrinks to nothing.
      return {
        aim: [aim[i]!, aim[i + 1]!, 0, 0],
        place: [other[i]!, other[i + 1]!, 0, 0],
      }
    }
  }
  return undefined
}

/**
 * Turns the loop of a radar into another one. A corner that only one of them has starts or ends on
 * the side between its neighbors.
 */
export function pair(
  old: Line,
  next: Line,
  oldNames: readonly string[],
  names: readonly string[],
): Morph | undefined {
  const [before, after] = [split(old), split(next)]
  const isWhole = (loops: typeof before, count: number) =>
    loops.every((loop) => loop.length === count * 2)
  if (before.length !== after.length) return undefined
  if (!isWhole(before, oldNames.length) || !isWhole(after, names.length)) return undefined
  // A name that left keeps its place after the name before it.
  const known = new Set(names)
  const all = [...names]
  oldNames.forEach((name, i) => {
    if (!known.has(name)) all.splice(all.indexOf(oldNames[i - 1] ?? '') + 1, 0, name)
  })

  const out: Morph = { aim: [], from: [], names: all, to: [], words: [''] }
  after.forEach((loop, k) => {
    const pick = (own: readonly string[], numbers: readonly number[], places: readonly number[]) =>
      spread(all, own, own.map((_, i) => [0, 1].map((side) => numbers[places[i * 2 + side]!]!)))
    const from = pick(oldNames, old.fields, before[k]!)
    const aim = pick(oldNames, old.aim, before[k]!)
    const to = pick(names, next.fields, loop)
    to.forEach((point, i) => {
      out.words[out.words.length - 1] += i ? 'L' : 'M'
      out.from.push(...from[i]!)
      out.aim.push(...aim[i]!)
      out.to.push(...point)
      out.words.push(' ', '')
    })
    out.words[out.words.length - 1] += 'Z'
  })
  return out
}
