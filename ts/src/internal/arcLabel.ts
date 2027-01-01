/** @module Places words around a circle, and keeps them apart. */
import type * as Arc from '../Arc.js'
import type * as Label from '../Label.js'
import type * as Scene from '../Scene.js'
import * as Circle from './circle.js'
import * as Numbers from './numbers.js'
import type { Point } from './path.js'
import * as Round from './round.js'
import * as Text from './text.js'

/** The space between a circle and its words. */
export const leader = 16

/** A line appears when the words move further than this. */
export const drift = 3

/** The words of a slice, with the place that they aim for. */
export type Tag = {
  /** The height of all lines. */
  readonly height: number
  /** Whether the words stand on the right of the circle. */
  readonly isRight: boolean
  /** The words, from the top to the bottom. */
  readonly lines: readonly Round.Line[]
  /** The slice that the words name. */
  readonly piece: Arc.Piece
  /** The end of the line, which stays when the line is too long. */
  readonly tail: string
  /** The point that the words aim for. */
  readonly want: Point
}

/**
 * The place of the words. Words that moved have a line to their slice, with one
 * bend.
 */
type Spot = {
  readonly at: Point
  readonly bend?: Point | undefined
  readonly tag: Tag
}

/** The words of a slice, and the height of their middle. */
type Placed = readonly [tag: Tag, middle: number]

/** Returns the words as one line: the name, and then the number. */
export function shortOf(tag: Tag): Tag {
  const [number, name] = tag.lines
  if (!number || !name) return tag
  const { text, type } = number
  return {
    ...tag,
    height: type[1] + 3,
    lines: [{ text: name.text, type }],
    tail: ` ${text}`,
  }
}

/**
 * Writes the words of one side. Words that would touch move apart, as little as
 * possible.
 */
export function writeSide(
  scene: Scene.Scene,
  tags: readonly Tag[],
  isRight: boolean,
  options: Label.arc.Options,
): void {
  const { dx = 0, dy = 0, offset = leader } = options
  for (const { at, bend, tag } of settle(scene, tags, offset)) {
    const [x, middle] = at
    const { lines, piece, tail } = tag
    if (bend)
      drawLine(scene, piece.slice, [bend, [x - (isRight ? 4 : -4), middle]])
    const room = (isRight ? scene.width - x : x) - 4
    const short = lines.map((line) => ({
      ...line,
      text: Text.shorten(line.text, tail, line.type, room),
    }))
    Round.writeLines(
      scene,
      short,
      x + dx,
      middle + dy,
      isRight ? undefined : 'end',
      undefined,
      piece.item,
    )
  }
}

/**
 * Finds the places of the words of one side. Each step leaves out the smallest
 * slice, until each line has space beside the circle.
 */
function settle(
  scene: Scene.Scene,
  tags: readonly Tag[],
  offset: number,
): readonly Spot[] {
  const {
    height,
    plot: [, y, , down],
  } = scene
  const top = Math.min(y, height - 1)
  const low = y + down
  let kept = keepLargest(
    [...tags].sort(({ want: a }, { want: b }) => a[1] - b[1] || a[0] - b[0]),
    low - top,
  )
  for (;;) {
    const spots = spotsOf(kept, offset, top, low)
    if (!spots.some(cuts)) return spots
    const least = kept.reduce((least, tag) =>
      valueOf(tag) <= valueOf(least) ? tag : least,
    )
    kept = kept.filter((tag) => tag !== least)
  }
}

/** Draws a line with one bend from a slice to its words. */
function drawLine(
  scene: Scene.Scene,
  slice: Circle.Slice,
  rest: readonly [bend: Point, end: Point],
): void {
  const { theme } = scene
  const { center, outer } = slice
  const pen = {
    'stroke-width': theme.sizes?.grid?.width ?? 1,
    stroke: theme.baseline,
  }
  let [x1, y1] = Circle.polar(center, outer + 2, Circle.middleOf(slice))
  for (const [x2, y2] of rest) {
    Round.open(scene).lines.push(['line', { x1, y1, x2, y2, ...pen }])
    ;[x1, y1] = [x2, y2]
  }
}

/** Returns the value of the slice behind some words. */
function valueOf(tag: Tag) {
  const { piece } = tag
  return piece.item.value
}

/** Leaves out the smallest slices until the words fit in a height. */
function keepLargest(tags: readonly Tag[], room: number): readonly Tag[] {
  let used = 0
  const kept = new Set<Tag>()
  for (const tag of [...tags].sort((a, b) => valueOf(b) - valueOf(a))) {
    if (used + tag.height > room) continue
    used += tag.height
    kept.add(tag)
  }
  return tags.filter((tag) => kept.has(tag))
}

/** Finds the places of the words, from the top to the bottom. */
function spotsOf(
  tags: readonly Tag[],
  offset: number,
  top: number,
  low: number,
): readonly Spot[] {
  return spread(tags, top, low).map(([tag, place]) => {
    const {
      isRight,
      piece: { slice },
      want,
    } = tag
    const {
      center: [x, y],
      outer,
    } = slice
    if (Math.abs(place - want[1]) <= drift) return { at: [want[0], place], tag }
    // The words stay outside the circle at their new height.
    const far = outer + offset
    const rise = Math.min(Math.abs(place - y), far * 0.98)
    const wide = Math.sqrt(far * far - rise * rise)
    const left = isRight
      ? Math.max(want[0], x + wide)
      : Math.min(want[0], x - wide)
    const bend = Circle.polar(
      slice.center,
      outer + leader * 0.6,
      Circle.middleOf(slice),
    )
    return { at: [left, place], bend, tag }
  })
}

/**
 * Returns whether the line from a bend to its words comes close to the circle.
 */
function cuts(spot: Spot): boolean {
  const {
    at,
    bend,
    tag: {
      piece: { slice },
    },
  } = spot
  if (!bend) return false
  const {
    center: [x, y],
    outer,
  } = slice
  const [dx, dy] = [at[0] - bend[0], at[1] - bend[1]]
  const length = dx * dx + dy * dy
  if (!length) return false
  const along = (x - bend[0]) * dx + (y - bend[1]) * dy
  const share = Numbers.clamp(along / length, 0, 1)
  const [a, b] = [bend[0] + dx * share - x, bend[1] + dy * share - y]
  return Math.sqrt(a * a + b * b) < outer + 6
}

/**
 * Moves the middles of words apart with the least sum of squared distances.
 * Without the heights before it, each middle may lie at or after the last one.
 * The best such list is the isotonic regression of the wishes, and the
 * pool-adjacent-violators method finds it in linear time. See Best and
 * Chakravarti, 1990.
 */
function spread(
  tags: readonly Tag[],
  top: number,
  low: number,
): readonly Placed[] {
  /** The sum of the wishes of each pool, and its words with their shifts. */
  const pools: (readonly [sum: number, placed: readonly Placed[]])[] = []
  let used = 0
  for (const tag of tags) {
    const { height, want } = tag
    const shift = used + height / 2
    used += height
    let pool: (typeof pools)[number] = [want[1] - shift, [[tag, shift]]]
    for (;;) {
      const last = pools.at(-1)
      if (!last || last[0] / last[1].length <= pool[0] / pool[1].length) break
      pools.pop()
      pool = [last[0] + pool[0], [...last[1], ...pool[1]]]
    }
    pools.push(pool)
  }
  return pools.flatMap(([sum, placed]) => {
    const start = Math.max(Math.min(sum / placed.length, low - used), top)
    return placed.map(([tag, shift]): Placed => [tag, start + shift])
  })
}
