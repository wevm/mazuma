/** @module Lets a line keep its rows while others arrive or leave. */
import type * as Morph from '../Morph.js'
import type * as Scene from '../Scene.js'
import { follow } from './ghost.js'
import { isLike, shadeOf, wordsOf } from './identity.js'
import type { Form } from './identity.js'
import { mix } from './progress.js'
import type { Side } from './ways.js'

/**
 * A place along the base axis and across it. A line in motion also has the
 * place of its aim, and its place on the axes of the other drawing.
 */
type Point = readonly [along: number, across: number, ...others: number[]]

/**
 * The four points of a cubic curve, from the smaller place on the base axis to
 * the larger one.
 */
type Piece = readonly [Point, Point, Point, Point]

/**
 * The pieces of a path: the ones that run ahead, and the ones that run back.
 */
type Edges = readonly [ahead: Piece[], back: Piece[]]

/** The piece between each two knots. A gap has none. */
type Cuts = readonly (Piece | undefined)[]

/** A piece at the start and at the end of a motion. */
type Step = readonly [from: Piece, to: Piece]

/** The place of a knot in the old drawing and in the new one. */
type Knot = Scene.Pair

/** A smaller distance than this one is no part of a line, in pixels. */
const slack = 0.03

/**
 * Joins two lines. A line that turns back along its base axis has no result.
 */
export const join: Morph.Lines['join'] = (form, old, next, last) => {
  const isLevel = !!next.scene.isLevel
  // A chart that turns to the side has its names on the other axis.
  if (isLevel !== !!last.scene.isLevel) return undefined
  const found = match(form, old, next, last)
  if (!found) return undefined
  const { boxes, pairs } = found
  const toNew = follow(pairs)
  const toOld = follow(pairs.map(([from, to]) => [to, from]))
  /**
   * Reads a line with its place now, its aim, and its place on the other axes.
   */
  const open = (own: Form, { ghosts }: Side, trace: (at: number) => number) => {
    const ghost = ghosts.get(own.name)
    const { aim, now } = own
    const away = isLike(own, ghost)
      ? ghost.now
      : now.map((at, i) => (i % 2 === Number(isLevel) ? trace(at) : at))
    return read(wordsOf(own), isLevel, now, aim, away)
  }
  const [lasts, goals] = [open(old, last, toNew), open(form, next, toOld)]
  const isArea = form.text.endsWith('Z')
  if (isTangled(lasts, isArea) || isTangled(goals, isArea)) return undefined

  const knots = [
    ...endsOf(lasts).map((at): Knot => [at, toNew(at)]),
    ...endsOf(goals).map((at): Knot => [toOld(at), at]),
  ]
    .sort(([, a], [, b]) => a - b)
    .filter(([, at], i, all) => {
      const [, before = -Infinity] = all[i - 1] ?? []
      return at - before > slack * 2
    })
  const ranges = [rangeOf(last, old), rangeOf(next, form)] as const
  const ahead = divide(lasts[0], goals[0], knots, ranges)
  const back = divide(lasts[1], goals[1], knots, ranges)
  // A place far outside of the card has less precision, and the edges of an
  // area can then differ.
  if (isArea && ahead.some((step, i) => !step !== !back[i])) return undefined
  const { aim, from, text, to } = write(ahead, back, isLevel)
  // A line without a length on the base axis has no pieces.
  if (!text) return undefined
  return {
    aim: [...aim, ...boxes, shadeOf(old.aim)],
    form,
    from: [...from, ...boxes, shadeOf(old.now)],
    text,
    to: [...to, ...form.to.slice(-form.entries.length * 4 - 1)],
  }
}

/** Moves a point across the base axis to its line. */
export const ride: Morph.Lines['ride'] = (way, line, isLevel = false) => {
  const { form, now } = way
  const count = now.length - 5
  const across = isLevel ? 0 : 1
  const [at, last] = turn(now, isLevel)
  const [ahead] = read(wordsOf(line.form), isLevel, line.now)
  const piece = ahead.find(([, , , [end]]) => end > at) ?? ahead.at(-1)
  if (!piece) return
  const share = shareAt(piece, at)
  const [, next] = blend(piece, share, share, share)
  const shift = next - last
  way.now = now.map((value, i) => {
    const isAcross =
      i < count
        ? form.keys[i] !== 'r' && i % 2 === across
        : i - count === across
    return isAcross ? value + shift : value
  })
}

/**
 * Follows the method of de Casteljau, with one share for each of its steps.
 * Three equal shares return a point of the curve, and other ones a control
 * point of a part of it.
 */
function blend(piece: Piece, ...shares: readonly number[]): Point {
  const [point = piece[0]] = shares.reduce<readonly Point[]>(
    (points, share) =>
      points.slice(1).map((to, i) => between(points[i] ?? to, to, share)),
    piece,
  )
  return point
}

/** Returns the point between two others. */
function between(from: Point, to: Point, share: number): Point {
  return mix(from, to, share) as Point
}

/** Changes each point of a piece. */
function each(piece: Piece, change: (point: Point) => Point): Piece {
  const [a, b, c, d] = piece
  return [change(a), change(b), change(c), change(d)]
}

/**
 * Returns the numbers of a place in the other order on a level chart. A point
 * has the one of its base axis first, and a picture has x first.
 */
function turn(place: readonly number[], isLevel: boolean): Scene.Pair {
  const [x = 0, y = 0] = place
  return isLevel ? [y, x] : [x, y]
}

/** Reads a path from lists with its numbers. */
function read(
  words: readonly string[],
  isLevel: boolean,
  ...lists: readonly (readonly number[])[]
): Edges {
  const edges: Edges = [[], []]
  let from: Point = [0, 0]
  let way = 0
  for (let i = 0; i < words.length - 1;) {
    const command = words[i]?.at(-1)
    const pointAt = (place: number) =>
      lists.flatMap((list) =>
        turn(list.slice(place, place + 2), isLevel),
      ) as unknown as Point
    const isCurve = command === 'C'
    const size = isCurve ? 6 : 2
    const to = pointAt(i + size - 2)
    const length = command === 'M' ? 0 : to[0] - from[0]
    // A piece across the base axis is a step, and the pieces beside it reach
    // its ends.
    if (Math.abs(length) > slack) {
      way ||= length
      const [a, b] = isCurve
        ? [pointAt(i), pointAt(i + 2)]
        : [between(from, to, 1 / 3), between(from, to, 2 / 3)]
      edges[way * length > 0 ? 0 : 1].push(
        length > 0 ? [from, a, b, to] : [to, b, a, from],
      )
    }
    i += size
    from = to
  }
  for (const edge of edges) edge.sort(([[a]], [[b]]) => a - b)
  return edges
}

/** Returns whether a path has other edges, or a piece that overlaps another. */
function isTangled(edges: Edges, isArea: boolean): boolean {
  return (
    isArea !== !!edges[1][0] ||
    edges.some((pieces) =>
      pieces.some(([[start]], i) => {
        const before = pieces[i - 1]
        return before && start < before[3][0] - slack
      }),
    )
  )
}

/** Returns the places where the pieces of the first edge start and end. */
function endsOf(edges: Edges): readonly number[] {
  const [ahead] = edges
  return ahead.flatMap(([[start], , , [end]]) => [start, end])
}

/** Returns the share of a curve at a place on the base axis. */
function shareAt(piece: Piece, at: number): number {
  const [[start], , , [end]] = piece
  if (at < start + slack * 2) return 0
  if (at > end - slack * 2) return 1
  let [low, high] = [0, 1]
  // Each step halves the distance, and 30 steps reach the precision of a pixel.
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2
    if (blend(piece, middle, middle, middle)[0] < at) low = middle
    else high = middle
  }
  return low
}

/** Returns the pieces between the knots. */
function cut(pieces: readonly Piece[], knots: readonly number[]): Cuts {
  return knots.slice(1).map((to, i) => {
    const from = knots[i] ?? to
    const middle = (from + to) / 2
    const piece = pieces.find(
      ([[start], , , [end]]) => start < middle && end > middle,
    )
    if (!piece) return undefined
    const [a, b] = [shareAt(piece, from), shareAt(piece, to)]
    return [
      blend(piece, a, a, a),
      blend(piece, a, a, b),
      blend(piece, a, b, b),
      blend(piece, b, b, b),
    ]
  })
}

/**
 * Returns where the piece at a place of `own` is in the drawing that lacks it.
 * A piece past the end of the axis has its place there, and it slides in.
 * Another piece grows from the nearest end of the line.
 */
function enter(
  piece: Piece,
  at: number,
  own: Cuts,
  others: Cuts,
  range: Scene.Pair,
): Piece {
  const place = each(piece, ghostOf)
  const [middle] = blend(place, 0.5, 0.5, 0.5)
  const isInside = middle > Math.min(...range) && middle < Math.max(...range)
  for (let far = 1; far < others.length; far++)
    for (const [near, side] of [
      [at - far, 3],
      [at + far, 0],
    ] as const) {
      const end = others[near]?.[side]
      if (!end) continue
      if (isInside) return [end, end, end, end]
      // The value beside it can have changed, and the piece keeps its contact
      // with the line.
      const beside = own[near]?.[side]
      const joint = beside ? ghostOf(beside) : end
      return each(
        place,
        (point) =>
          point.map(
            (value, i) => value + (end[i] ?? 0) - (joint[i] ?? 0),
          ) as unknown as Point,
      )
    }
  return place
}

/** Returns the place of a point on the axes of the other drawing. */
function ghostOf(point: Point): Point {
  const [, , , , along = 0, across = 0] = point
  return [along, across, along, across]
}

/**
 * Finds the place of each value in both drawings. `boxes` holds the numbers of
 * the new line in the old drawing. Rows in another order would tangle a line,
 * and they have no result.
 */
function match(form: Form, old: Form, next: Side, last: Side) {
  const base = next.scene.isLevel ? 1 : 0
  const placeOf = (box: readonly number[]) => box[base] ?? 0
  /**
   * Returns the box of each value now, by its name. The boxes lie before the
   * opacity.
   */
  const boxesOf = ({ entries, now }: Form) =>
    new Map(
      entries.map(({ id }, i) => {
        const at = now.length - 1 + (i - entries.length) * 4
        return [`${id}`, now.slice(at, at + 4)]
      }),
    )
  const [olds, news] = [boxesOf(old), boxesOf(form)]
  // Two values can have one name, such as two times in one minute, and no name
  // tells them apart.
  if (olds.size < old.entries.length || news.size < form.entries.length)
    return undefined
  // The old line can be on its way, and a new value keeps its distance to the
  // ones beside it.
  const toNow = follow(
    [...news.keys()].flatMap((name): readonly Scene.Pair[] => {
      const [from, to] = [next.boxes.get(name), olds.get(name)]
      return from && to ? [[placeOf(from), placeOf(to)]] : []
    }),
  )
  const stays = [...news].map(([name, box]) => {
    const start = (next.boxes.get(name) ?? box).map((value, i) =>
      i === base ? toNow(value) : value,
    )
    return [olds.get(name) ?? start, box] as const
  })
  const leaves = [...olds]
    .filter(([name]) => !news.has(name))
    .map(([name, box]) => [box, last.boxes.get(name) ?? box] as const)
  const pairs = [...stays, ...leaves]
    .map(([from, to]): Scene.Pair => [placeOf(from), placeOf(to)])
    .sort(([a], [b]) => a - b)
  const isInOrder = pairs.every(([a, b], i) => {
    const [c, d] = pairs[i - 1] ?? [-Infinity, -Infinity]
    return a > c && b > d
  })
  return isInOrder
    ? { boxes: stays.flatMap(([from]) => from), pairs }
    : undefined
}

/** Returns the pixels of the two ends of the base axis of a line. */
function rangeOf(side: Side, form: Form): Scene.Pair {
  const {
    scene: { sources },
  } = side
  const {
    entries: [entry],
  } = form
  const source =
    sources.find(([, , entries]) => entry && entries.includes(entry)) ??
    sources[0]
  return source?.[0].range ?? [0, 0]
}

/** Cuts both lines at the knots, and pairs their pieces. */
function divide(
  olds: readonly Piece[],
  news: readonly Piece[],
  knots: readonly Knot[],
  ranges: readonly [old: Scene.Pair, next: Scene.Pair],
): readonly (Step | undefined)[] {
  const from = cut(
    olds,
    knots.map(([at]) => at),
  )
  const to = cut(
    news,
    knots.map(([, at]) => at),
  )
  return from.map((start, i): Step | undefined => {
    const end = to[i]
    const piece = start ?? end
    return (
      piece && [
        start ?? enter(piece, i, to, from, ranges[0]),
        end ?? enter(piece, i, from, to, ranges[1]),
      ]
    )
  })
}

/** Returns whether two steps do not meet on an axis, at the start or the end. */
function isApart(a: Step, b: Step, axis: 0 | 1): boolean {
  const [[from, to], [nextFrom, nextTo]] = [a, b]
  return (
    Math.abs(from[3][axis] - nextFrom[0][axis]) > slack ||
    Math.abs(to[3][axis] - nextTo[0][axis]) > slack
  )
}

/**
 * Writes the steps as one path. An area runs along its first edge, and comes
 * back on the other.
 */
function write(
  ahead: readonly (Step | undefined)[],
  back: readonly (Step | undefined)[],
  isLevel: boolean,
) {
  const aim: number[] = []
  const from: number[] = []
  const to: number[] = []
  let text = ''
  const push = (
    command: string,
    [start, end]: Step,
    ...places: readonly (0 | 1 | 2 | 3)[]
  ) => {
    for (const [i, place] of places.entries()) {
      text += `${i ? ' ' : command}0 0`
      from.push(...turn(start[place], isLevel))
      aim.push(...turn(start[place].slice(2), isLevel))
      to.push(...turn(end[place], isLevel))
    }
  }

  // A gap closes from both of its sides, and no line crosses it before.
  const runs: (readonly [ahead: Step, back: Step | undefined])[][] = []
  for (const [i, step] of ahead.entries()) {
    if (!step) continue
    const before = ahead[i - 1]
    if (!before || isApart(before, step, 0)) runs.push([])
    runs.at(-1)?.push([step, back[i]])
  }
  for (const run of runs) {
    for (const [i, [step]] of run.entries()) {
      const [before] = run[i - 1] ?? []
      if (!before || isApart(before, step, 1)) push(before ? 'L' : 'M', step, 0)
      push('C', step, 1, 2, 3)
    }
    let last: Step | undefined
    for (const [, step] of run.reverse()) {
      if (!step) continue
      if (!last || isApart(step, last, 1)) push('L', step, 3)
      push('C', step, 2, 1, 0)
      last = step
    }
    if (last) text += 'Z'
  }
  return { aim, from, text, to }
}
