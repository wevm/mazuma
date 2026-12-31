/**
 * Turns one line into another one with other points. At the start, the line has the shape of the
 * old one, and at the end, it has the shape of the new one. A new point lies on the old line first.
 * @module
 */
import { follow } from './internal/ghost.js'
import { type Form, isLike, wordsOf } from './internal/identity.js'
import type { Morph, Side } from './internal/ways.js'

/** One or more places as pairs of x and y. A line in motion also has the place of its aim. */
type Point = readonly number[]

/** The four points of a cubic curve, from the smaller place on the base axis to the larger one. */
type Piece = readonly Point[]

/** The pieces of a path: the ones that run ahead, and the ones that run back. */
type Edges = readonly [ahead: Piece[], back: Piece[]]

/** A smaller distance than this one is no part of a line, in pixels. */
const slack = 0.03

function mix(a: Point, b: Point, share: number): Point {
  return a.map((value, i) => value + (b[i]! - value) * share)
}

/**
 * Follows the method of de Casteljau, with one share for each of its steps. Three equal shares
 * return a point of the curve, and other ones a control point of a part of it.
 */
function blend(piece: Piece, ...shares: readonly number[]): Point {
  return shares.reduce(
    (points, share) =>
      points.slice(1).map((to, i) => mix(points[i]!, to, share)),
    piece,
  )[0]!
}

/** Reads a path from lists with its numbers. */
function read(
  words: readonly string[],
  base: number,
  ...lists: readonly Point[]
): Edges {
  const edges: Edges = [[], []]
  let from: Point = []
  let way = 0
  for (let i = 0; i < words.length - 1;) {
    const command = words[i]!.at(-1)
    const count = command === 'C' ? 3 : 1
    const points = [0, 2, 4]
      .slice(0, count)
      .map((k) => lists.flatMap((list) => list.slice(i + k, i + k + 2)))
    const to = points.at(-1)!
    const length = command === 'M' ? 0 : to[base]! - from[base]!
    // A piece across the base axis is a step, and the pieces beside it reach its ends.
    if (Math.abs(length) > slack) {
      way ||= length
      const piece = points[1]
        ? [from, ...points]
        : [0, 1 / 3, 2 / 3, 1].map((share) => mix(from, to, share))
      edges[way * length > 0 ? 0 : 1].push(length > 0 ? piece : piece.reverse())
    }
    i += count * 2
    from = to
  }
  for (const edge of edges) edge.sort(([a], [b]) => a![base]! - b![base]!)
  return edges
}

/** Returns the share of a curve at a place on the base axis. */
function find(piece: Piece, base: number, at: number): number {
  if (at < piece[0]![base]! + slack * 2) return 0
  if (at > piece[3]![base]! - slack * 2) return 1
  let [low, high] = [0, 1]
  // Each step halves the distance, and 30 steps reach the precision of a pixel.
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2
    if (blend(piece, middle, middle, middle)[base]! < at) low = middle
    else high = middle
  }
  return low
}

/** Returns the pieces between the knots. A gap has none. */
function cut(pieces: readonly Piece[], base: number, knots: readonly number[]) {
  return knots.slice(1).map((end, i) => {
    const middle = (knots[i]! + end) / 2
    const piece = pieces.find(
      (own) => own[0]![base]! < middle && own[3]![base]! > middle,
    )
    if (!piece) return undefined
    const [a, b] = [find(piece, base, knots[i]!), find(piece, base, end)]
    return [
      [a, a, a],
      [a, a, b],
      [a, b, b],
      [b, b, b],
    ].map((shares) => blend(piece, ...shares))
  })
}

type Cuts = ReturnType<typeof cut>

/** A piece at the start and at the end of a motion. */
type Step = readonly [from: Piece, to: Piece]

/**
 * Returns where a piece is in the drawing that lacks it. A piece past the end of the axis has its
 * place there, and it slides in. Another piece grows from the nearest end of the line.
 */
function enter(
  at: number,
  own: Cuts,
  others: Cuts,
  base: number,
  range: readonly number[],
): Piece {
  const ghostOf = (point: Point) => [0, 1, 2, 3].map((i) => point[4 + (i % 2)]!)
  const place = own[at]!.map(ghostOf)
  const [least, most] = [...range].sort((a, b) => a - b)
  for (let far = 1; far < others.length; far++)
    for (const [near, k] of [
      [at - far, 3],
      [at + far, 0],
    ] as const) {
      const end = others[near]?.[k]
      if (!end) continue
      const middle = blend(place, 0.5, 0.5, 0.5)[base]!
      if (middle > least! && middle < most!) return place.map(() => end)
      // The value beside it can have changed, and the piece keeps its contact with the line.
      const joint = own[near] ? ghostOf(own[near][k]!) : end
      return place.map((point) =>
        point.map((value, i) => value + end[i]! - joint[i]!),
      )
    }
  return place
}

/**
 * Finds the place of each value in both drawings. `starts` holds the boxes of the new line in the
 * old drawing. Rows in another order would tangle a line, and they have no result.
 */
function match(form: Form, old: Form, next: Side, last: Side, base: number) {
  /** Returns the box of each value now, by its name. The boxes lie before the opacity. */
  const boxesOf = ({ entries, now }: Form) =>
    new Map(
      entries.map(({ id }, i) => {
        const at = now.length - 1 + (i - entries.length) * 4
        return [`${id}`, now.slice(at, at + 4)]
      }),
    )
  const [olds, news] = [boxesOf(old), boxesOf(form)]
  // Two values can have one name, such as two times in one minute, and no name tells them apart.
  if (olds.size < old.entries.length || news.size < form.entries.length)
    return undefined
  const both = [...news.keys()].filter(
    (name) => olds.has(name) && next.boxes.has(name),
  )
  // The old line can be on its way, and a new value keeps its distance to the ones beside it.
  const toNow = follow(
    both.map((name) => [next.boxes.get(name)![base]!, olds.get(name)![base]!]),
  )
  const starts = [...news].map(
    ([name, box]) =>
      olds.get(name) ??
      (next.boxes.get(name) ?? box).map((value, i) =>
        i === base ? toNow(value) : value,
      ),
  )
  const pairs = [
    ...[...news.values()].map((box, i) => [starts[i]![base]!, box[base]!]),
    ...[...olds]
      .filter(([name]) => !news.has(name))
      .map(([name, box]) => [box[base]!, (last.boxes.get(name) ?? box)[base]!]),
  ].sort(([a], [b]) => a! - b!)
  const isInOrder = pairs.every(([a, b], i) => {
    const [c, d] = pairs[i - 1] ?? [-Infinity, -Infinity]
    return a! > c! && b! > d!
  })
  return isInOrder ? { pairs, starts } : undefined
}

/** Joins two lines. A line that turns back along its base axis has no result. */
const join: Morph['join'] = (form, old, next, last) => {
  const base = next.scene.isLevel ? 1 : 0
  const { pairs, starts } = match(form, old, next, last, base) ?? {}
  // A chart that turns to the side has its names on the other axis.
  if (!pairs || !next.scene.isLevel !== !last.scene.isLevel) return undefined
  const [toNew, toOld] = [
    follow(pairs),
    follow(pairs.map(([a, b]) => [b!, a!])),
  ]
  /** Reads a line with its place now, its aim, and its place on the other axes. */
  const open = (own: Form, { ghosts }: Side, trace: (at: number) => number) => {
    const ghost = ghosts.get(own.name)
    const { aim, now } = own
    const away = isLike(own, ghost)
      ? ghost.now
      : now.map((at, i) => (i % 2 === base ? trace(at) : at))
    return read(wordsOf(own), base, now, aim, away)
  }
  const [lasts, goals] = [open(old, last, toNew), open(form, next, toOld)]
  const isArea = form.text.endsWith('Z')
  const isTangled = (edges: Edges) =>
    isArea !== !!edges[1][0] ||
    edges.some((pieces) =>
      pieces.some(
        (own, i) => i && own[0]![base]! < pieces[i - 1]![3]![base]! - slack,
      ),
    )
  if (isTangled(lasts) || isTangled(goals)) return undefined

  const endsOf = ([ahead]: Edges) =>
    ahead.flatMap((own) => [own[0]![base]!, own[3]![base]!])
  const knots = [
    ...endsOf(lasts).map((at) => [at, toNew(at)] as const),
    ...endsOf(goals).map((at) => [toOld(at), at] as const),
  ]
    .sort(([, a], [, b]) => a - b)
    .filter(([, at], i, all) => !i || at - all[i - 1]![1] > slack * 2)
  const ranges = [rangeOf(last, old), rangeOf(next, form)] as const
  const [ahead, back] = [0, 1].map((k) =>
    divide(lasts[k]!, goals[k]!, base, knots, ranges),
  )
  // A place far outside of the card has less precision, and the edges of an area can then differ.
  if (isArea && ahead!.some((step, i) => !step !== !back![i])) return undefined
  const { aim, from, to, words } = write(ahead!, back!, base)
  return {
    aim: [...aim, ...starts!.flat(), old.aim.at(-1)!],
    form,
    from: [...from, ...starts!.flat(), old.now.at(-1)!],
    text: words.join('0'),
    to: [...to, ...form.to.slice(-form.entries.length * 4 - 1)],
  }
}

/** Returns the pixels of the two ends of the base axis of a line. */
function rangeOf(side: Side, form: Form) {
  const {
    scene: { sources },
  } = side
  const {
    entries: [entry],
  } = form
  return (
    sources.find(([, , entries]) => entries.includes(entry!)) ?? sources[0]!
  )[0].range
}

/** Cuts both lines at the knots, and pairs their pieces. */
function divide(
  olds: readonly Piece[],
  news: readonly Piece[],
  base: number,
  knots: readonly (readonly [old: number, next: number])[],
  ranges: readonly [old: readonly number[], next: readonly number[]],
): readonly (Step | undefined)[] {
  const [from, to] = [olds, news].map((pieces, side) =>
    cut(
      pieces,
      base,
      knots.map((knot) => knot[side]!),
    ),
  ) as [Cuts, Cuts]
  return from.map((start, i) => {
    const end = to[i]
    if (!start && !end) return undefined
    return [
      start ?? enter(i, to, from, base, ranges[0]),
      end ?? enter(i, from, to, base, ranges[1]),
    ]
  })
}

/** Writes the steps as one path. An area runs along its first edge, and comes back on the other. */
function write(
  ahead: readonly (Step | undefined)[],
  back: readonly (Step | undefined)[],
  base: number,
) {
  const words = ['']
  const aim: number[] = []
  const from: number[] = []
  const to: number[] = []
  const push = (command: string, [start, end]: Step, ...places: number[]) => {
    for (const [i, k] of places.entries()) {
      words[words.length - 1] += i ? ' ' : command
      words.push(' ', '')
      from.push(...start[k]!.slice(0, 2))
      aim.push(...start[k]!.slice(2, 4))
      to.push(...end[k]!.slice(0, 2))
    }
  }
  const isGap = (a: Step, b: Step, axis: number) =>
    [0, 1].some(
      (side) => Math.abs(a[side]![3]![axis]! - b[side]![0]![axis]!) > slack,
    )
  for (let start = 0, end = 1; start < ahead.length; start = end++) {
    if (!ahead[start]) continue
    // A gap closes from both of its sides, and no line crosses it before.
    while (ahead[end] && !isGap(ahead[end - 1]!, ahead[end]!, base)) end++
    for (let i = start; i < end; i++) {
      if (i === start || isGap(ahead[i - 1]!, ahead[i]!, 1 - base))
        push(i === start ? 'M' : 'L', ahead[i]!, 0)
      push('C', ahead[i]!, 1, 2, 3)
    }
    if (!back.some(Boolean)) continue
    for (let i = end - 1; i >= start; i--) {
      if (i === end - 1 || isGap(back[i]!, back[i + 1]!, 1 - base))
        push('L', back[i]!, 3)
      push('C', back[i]!, 2, 1, 0)
    }
    words[words.length - 1] += 'Z'
  }
  return { aim, from, to, words }
}

/** Moves a point across the base axis to its line. */
const ride: Morph['ride'] = (way, { form, now }, isLevel) => {
  const base = isLevel ? 1 : 0
  const [ahead] = read(wordsOf(form), base, now)
  const at = way.now[base]!
  const piece = ahead.find((own) => own[3]![base]! > at) ?? ahead.at(-1)
  if (!piece) return
  const share = find(piece, base, at)
  const shift =
    blend(piece, share, share, share)[1 - base]! - way.now[1 - base]!
  const count = way.now.length - 5
  way.now = way.now.map((value, i) => {
    const isPlace =
      i < count
        ? way.form.keys[i] !== 'r' && i % 2 !== base
        : i - count === 1 - base
    return isPlace ? value + shift : value
  })
}

/**
 * Moves a line whose rows arrive or leave, in `motion({ morph })`. Without it, such a line fades
 * into the new one.
 */
export const morph: Morph = { join, ride }
