/**
 * Turns one line into another one. At the start, the line has the shape of the old one, and at the
 * end, it has the shape of the new one. New points lie on the old line first.
 * @module
 */
import type { Trace } from './trace.js'

/**
 * A cubic curve: four points, as pairs of the base axis and the other axis. Four more points are
 * the aims of a line in motion. Pieces with the same part touch, and a gap starts another part.
 */
type Piece = { readonly part: number; readonly points: readonly number[] }

/** Numbers with the text between them. */
export type Morph = {
  readonly aim: number[]
  readonly from: number[]
  /** The names of the corners of a loop. */
  readonly names?: readonly string[]
  readonly to: number[]
  readonly words: string[]
}

export type Line = {
  /** Where the points of a line in motion go. */
  readonly aim: readonly number[]
  readonly fields: readonly number[]
  readonly words: readonly string[]
}

/** A smaller distance than this one is no part of a line, in pixels. */
const slack = 0.02

/** The number of pieces that one line can have. */
const piecesMax = 4_000

const mix = (a: number, b: number, share: number) => a + (b - a) * share

/** Reads the pieces of a path, one list for each of its parts. With `isLevel`, it runs level. */
function read(line: Line, isLevel: boolean): Piece[][] {
  const parts: Piece[][] = []
  const all = [line.fields, line.aim]
  let from: number[] = []
  let at = 0
  for (const word of line.words) {
    const command = word.trim().at(-1)
    if (!command || !/[MLC]/.test(command)) continue
    const count = command === 'C' ? 6 : 2
    const [own, aim] = all.map((numbers) => {
      const found = numbers.slice(at, at + count)
      return isLevel ? found : found.map((_, i) => found[i ^ 1]!)
    }) as [number[], number[]]
    at += count
    const to = [...own.slice(-2), ...aim.slice(-2)]
    if (command === 'M') parts.push([])
    else {
      const curve = (k: number) => {
        const [first, last] = [from.slice(k, k + 2), to.slice(k, k + 2)]
        const inner = (k ? aim : own).slice(0, -2)
        const third = (share: number) => first.map((value, i) => mix(value, last[i]!, share))
        return [...first, ...(count === 6 ? inner : [...third(1 / 3), ...third(2 / 3)]), ...last]
      }
      // A step has pieces across the base axis. A line joins the pieces beside them.
      if (Math.abs(to[0]! - from[0]!) > slack) {
        parts.at(-1)!.push({ part: parts.length, points: [...curve(0), ...curve(2)] })
      }
    }
    from = to
  }
  return parts
}

/** Returns whether a line never turns back along its base axis. */
function isPlain(pieces: readonly Piece[]): boolean {
  const ways = pieces.flatMap(({ points }) => [2, 4, 6].map((i) => points[i]! - points[i - 2]!))
  return ways.every((way) => way >= -slack) || ways.every((way) => way <= slack)
}

/** Cuts the part between two places of the base axis out of a curve. */
function cut(points: readonly number[], start: number, end: number): number[] {
  const find = (place: number) => {
    let [low, high] = [0, 1]
    const isUp = points[6]! > points[0]!
    for (let i = 0; i < 30; i++) {
      const t = (low + high) / 2
      const u = 1 - t
      const base =
        u ** 3 * points[0]! + 3 * u * u * t * points[2]! + 3 * u * t * t * points[4]! +
        t ** 3 * points[6]!
      if (base < place === isUp) low = t
      else high = t
    }
    return (low + high) / 2
  }
  const a = Math.abs(start - points[0]!) < slack ? 0 : find(start)
  const b = Math.abs(end - points[6]!) < slack ? 1 : find(end)
  if (a === 0 && b === 1) return [...points]
  // The method of de Casteljau, with one of the two shares in each step.
  const blend = (i: number, first: number, second: number, third: number) => {
    const p = [0, 2, 4, 6].map((k) => points[i + k]!)
    const q = [0, 1, 2].map((k) => mix(p[k]!, p[k + 1]!, first))
    const r = [0, 1].map((k) => mix(q[k]!, q[k + 1]!, second))
    return mix(r[0]!, r[1]!, third)
  }
  const places = [[a, a, a], [a, a, b], [a, b, b], [b, b, b]] as const
  const half = (k: number) => places.flatMap((own) => [blend(k, ...own), blend(k + 1, ...own)])
  return [...half(0), ...half(8)]
}

/** The places of the old and the new pieces, in pixels of the new base axis. */
function knots(old: readonly Piece[], next: readonly Piece[], toNew: Trace): number[] {
  const all = [
    ...old.flatMap(({ points }) => [toNew(points[0]!), toNew(points[6]!)]),
    ...next.flatMap(({ points }) => [points[0]!, points[6]!]),
  ].sort((a, b) => a - b)
  return all.filter((place, i) => i === 0 || place - all[i - 1]! > slack * 2)
}

/** The pieces of one line between its knots. `undefined` is a gap, or a place beside the line. */
type Cuts = readonly (Piece | undefined)[]

function divide(pieces: readonly Piece[], places: readonly number[]): Cuts {
  const sorted = pieces
    .map((piece) => (piece.points[0]! > piece.points[6]! ? turn(piece) : piece))
    .sort((a, b) => a.points[0]! - b.points[0]!)
  let at = 0
  return places.slice(1).map((end, i) => {
    const start = places[i]!
    const middle = (start + end) / 2
    while (sorted[at] && sorted[at]!.points[6]! < middle) at++
    const piece = sorted[at]
    if (!piece || piece.points[0]! > middle) return undefined
    return { part: piece.part, points: cut(piece.points, start, end) }
  })
}

export declare namespace pair {
  type Options = {
    readonly isLevel: boolean
    readonly next: Line
    readonly old: Line
    /** The ends of the old and of the new base axis in pixels. */
    readonly ranges: readonly [old: readonly number[], next: readonly number[]]
    /** Follow a place of the base axis, and a value, to the other drawing. */
    readonly toNew: { readonly base: Trace; readonly value: Trace }
    readonly toOld: { readonly base: Trace; readonly value: Trace }
  }
}

/** Joins two lines, or returns nothing when one of them turns back along its base axis. */
export function pair(options: pair.Options): Morph | undefined {
  const { isLevel, next, old, ranges, toNew, toOld } = options
  const edges = split(read(old, isLevel), old)
  const goals = split(read(next, isLevel), next)
  if (!edges || !goals || edges.length !== goals.length) return undefined
  if (![...edges, ...goals].every(isPlain)) return undefined

  const places = knots(edges[0]!, goals[0]!, toNew.base)
  if (places.length < 2 || places.length > piecesMax) return undefined
  const olds = places.map(toOld.base)
  if (olds.some((place, i) => i > 0 && place <= olds[i - 1]!)) return undefined
  const steps = goals.map((goal, i) => {
    const [before, after] = [divide(edges[i]!, olds), divide(goal, places)]
    const starts = { cuts: after, follow: toOld, others: before, range: ranges[0] }
    const ends = { cuts: before, follow: toNew, others: after, range: ranges[1] }
    return after.map((_, at): Step | undefined => {
      const [a, b] = [before[at], after[at]]
      if (!a && !b) return undefined
      const isJoined = [before, after].every((cuts) => {
        const [last, own] = [cuts[at - 1], cuts[at]]
        return !last || !own || last.part === own.part
      })
      return {
        from: a?.points ?? enter({ ...starts, at }),
        isJoined: isJoined && !!(before[at - 1] ?? after[at - 1]),
        isWhole: !!a && !!b,
        to: b?.points ?? enter({ ...ends, at }),
      }
    })
  })
  return write(steps, isLevel)
}

/** Separates the upper and the lower edge of an area. A line has one edge. */
function split(parts: readonly Piece[][], line: Line): readonly Piece[][] | undefined {
  if (!line.words.some((word) => word.includes('Z'))) return [parts.flat()]
  const halves = parts.map((part) => [
    part.slice(0, part.length / 2),
    part.slice(part.length / 2).map(turn).reverse(),
  ])
  if (parts.some((part) => part.length % 2)) return undefined
  return [0, 1].map((k) =>
    halves.flatMap((half) => half[k]!),
  )
}

/** Turns a curve around, so that both edges of an area run in one direction. */
function turn({ part, points }: Piece): Piece {
  const back = (k: number) => [6, 4, 2, 0].flatMap((i) => [points[k + i]!, points[k + i + 1]!])
  return { part, points: [...back(0), ...back(8)] }
}

/** One part of a line in motion. */
type Step = {
  readonly from: readonly number[]
  readonly isJoined: boolean
  /** Whether both lines have the piece. */
  readonly isWhole: boolean
  readonly to: readonly number[]
}

type Entering = {
  readonly at: number
  /** The line with the piece, and the line without it. */
  readonly cuts: Cuts
  readonly follow: pair.Options['toOld']
  readonly others: Cuts
  readonly range: readonly number[]
}

/**
 * Returns where a piece is in the drawing that lacks it. A piece past the end of the axis has its
 * place there, and it slides in. Another piece grows from the nearest end of the line.
 */
function enter({ at, cuts, follow, others, range }: Entering): number[] {
  const { points } = cuts[at]!
  const place = points.map((value, i) => (i % 2 ? follow.value(value) : follow.base(value)))
  const middle = (place[0]! + place[6]!) / 2
  const isOutside = middle < Math.min(...range) || middle > Math.max(...range)
  for (let far = 1; far < others.length; far++)
    for (const [near, k] of [[at - far, 6], [at + far, 0]] as const) {
      const end = others[near]?.points
      if (!end) continue
      if (!isOutside) return [end.slice(k, k + 2), end.slice(k + 8, k + 10)].flatMap((own) =>
        [0, 1, 2, 3].flatMap(() => own),
      )
      // The value of this row can have changed. The piece then keeps its contact with the line.
      // Its aim keeps the contact with the aim of the line too.
      const own = cuts[near]?.points
      const steps = [0, 1, 8, 9].map((i) => {
        const at = own?.[k + i]
        return at === undefined ? 0 : end[k + i]! - (i % 2 ? follow.value(at) : follow.base(at))
      })
      return place.map((value, i) => value + steps[(i < 8 ? 0 : 2) + (i % 2)]!)
    }
  return place
}

/** Writes the parts as one path. An area runs along its lower edge and comes back. */
function write(edges: readonly (readonly (Step | undefined)[])[], isLevel: boolean): Morph {
  const out: Morph = { aim: [], from: [], to: [], words: [''] }
  const push = (command: string, step: Step, places: readonly number[]) => {
    places.forEach((place, i) => {
      const [x, y] = isLevel ? [place, place + 1] : [place + 1, place]
      out.words[out.words.length - 1] += i === 0 ? command : ' '
      for (const at of [x, y]) {
        out.from.push(step.from[at]!)
        out.aim.push(step.from[at + 8]!)
        out.to.push(step.to[at]!)
        out.words.push(at === x ? ' ' : '')
      }
    })
  }
  const isGap = (a: Step, b: Step, ways: readonly number[] = [0, 1]) =>
    ways.some((i) =>
      (['from', 'to'] as const).some((key) => Math.abs(a[key][6 + i]! - b[key][i]!) > slack),
    )
  const [top, low] = edges
  for (let start = 0; start < top!.length; start++) {
    if (!top![start]) continue
    let end = start + 1
    // A gap closes from both of its sides, and no line crosses it before. A step is no gap.
    const isOpen = (at: number) =>
      isGap(top![at - 1]!, top![at]!, [0]) && !(top![at - 1]!.isWhole && top![at]!.isWhole)
    while (top![end]?.isJoined && !isOpen(end)) end++
    const run = top!.slice(start, end) as Step[]
    run.forEach((step, i) => {
      if (i === 0) push('M', step, [0])
      else if (isGap(run[i - 1]!, step)) push('L', step, [0])
      push('C', step, [2, 4, 6])
    })
    if (low) {
      const back = (low.slice(start, end).filter(Boolean) as Step[]).reverse()
      back.forEach((step, i) => {
        if (i === 0 || isGap(step, back[i - 1]!)) push('L', step, [6])
        push('C', step, [4, 2, 0])
      })
      out.words[out.words.length - 1] += 'Z'
    }
    start = end - 1
  }
  return out
}
