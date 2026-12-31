/** @module The words around a pie, with a line to each slice whose words moved. */
import type { Point } from '../curve.js'
import * as Circle from '../internal/circle.js'
import * as Numbers from '../internal/numbers.js'
import * as Round from '../internal/round.js'
import * as Text from '../internal/text.js'
import { sizesOf } from '../internal/frame.js'
import type { Scene } from '../internal/types.js'
import type { Words } from '../label.js'
import type { ArcLabel, Piece } from './arc.js'
/** The space between a circle and its words. */
const leader = 16

/** A line appears when the words move further than this. */
const drift = 3

/** The words of a slice, with the place that they aim for. */
type Tag = {
  readonly height: number
  readonly isRight: boolean
  readonly lines: readonly Round.Line[]
  readonly piece: Piece
  /** The end of the line, which stays when the line is too long. */
  readonly tail: string
  readonly want: Point
}

/** The place of the words. Words that moved have a line to their slice, with one bend. */
type Spot = {
  readonly at: Point
  readonly bend?: Point | undefined
  readonly tag: Tag
}

/** Writes words around a pie. The smallest slices lose them first when the space ends. */
export function arcLabel(options: arcLabel.Options = {}): ArcLabel {
  return (scene, parts, mark) => {
    const { isFixed, offset = leader, text } = options
    const {
      axis: [, line],
      padding,
    } = sizesOf(scene)
    const linesOf = (part: Round.Part) =>
      Round.linesOf(scene, part, Round.percentOf(part.share), mark, text)
    const wide = Math.max(
      0,
      ...parts.map((part) => Round.widthOf(linesOf(part))),
    )
    // Words around a small pie would leave it no space, and a legend names the slices then.
    if (!isFixed && (scene.width - padding * 2) / 2 - (wide + leader) < 56)
      return undefined
    const disc = scene.disc!
    // A fixed radius leaves the space for its words to the author.
    if (typeof mark.outer !== 'number') {
      disc.side = Math.max(disc.side ?? 0, wide + leader)
      disc.area = ([x, y, width, height]) => {
        const across = Math.min(disc.side!, width * 0.36)
        const down = Math.min(line + leader, height * 0.2)
        return [x + across, y + down, width - across * 2, height - down * 2]
      }
    }

    return (pieces) => {
      const {
        plot: [, top, , down],
      } = scene
      const tags = pieces.map((piece): Tag => {
        const { item, slice } = piece
        const lines = linesOf(item)
        const want = Circle.polar(
          slice.center,
          slice.outer + offset,
          Circle.middleOf(slice),
        )
        const isRight = want[0] >= slice.center[0]
        return {
          height: Round.heightOf(lines),
          isRight,
          lines,
          piece,
          tail: '',
          want,
        }
      })
      const isCrowded = tags.some(({ height, isRight, want: [, y] }, i) => {
        const last = tags[i - 1]
        return (
          y - height / 2 < top - drift ||
          y + height / 2 > top + down + drift ||
          (last?.isRight === isRight &&
            Math.abs(last.want[1] - y) < (last.height + height) / 2)
        )
      })
      // Short words keep closer to their slices, and all of them have one form.
      const shown = isCrowded && !text ? tags.map((tag) => shortOf(tag)) : tags
      for (const isRight of [false, true])
        writeSide(
          scene,
          shown.filter((tag) => tag.isRight === isRight),
          isRight,
          options,
        )
    }
  }
}

export declare namespace arcLabel {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** `true` keeps the words also around a small pie. A legend then has no other names. */
    readonly isFixed?: boolean | undefined
    /** The distance from the rim in pixels. @default 16 */
    readonly offset?: number | undefined
    /** Returns the words. Without it, the percentage stands above the name. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/** Returns the words as one line: the name, and then the number. */
function shortOf(tag: Tag): Tag {
  const [number, name] = tag.lines
  if (!name) return tag
  const { type } = number!
  return {
    ...tag,
    height: type[1] + 3,
    lines: [{ text: name.text, type }],
    tail: ` ${number!.text}`,
  }
}

/** Writes the words of one side. Words that would touch move apart, as little as possible. */
function writeSide(
  scene: Scene,
  tags: readonly Tag[],
  isRight: boolean,
  options: arcLabel.Options,
): void {
  const {
    disc,
    height,
    plot: [, y, , down],
    theme,
    width,
  } = scene
  const { dx = 0, dy = 0, offset = leader } = options
  const top = Math.min(y, height - 1)
  const low = y + down
  let kept = keepLargest(
    [...tags].sort(({ want: a }, { want: b }) => a[1] - b[1] || a[0] - b[0]),
    low - top,
  )
  let spots = spotsOf(kept, offset, top, low)
  // Each step leaves out the smallest slice, until each line has space beside the circle.
  while (spots.some(cuts)) {
    const least = kept.reduce((least, tag) =>
      valueOf(tag) <= valueOf(least) ? tag : least,
    )
    kept = kept.filter((tag) => tag !== least)
    spots = spotsOf(kept, offset, top, low)
  }
  for (const {
    at: [x, middle],
    bend,
    tag,
  } of spots) {
    const {
      lines,
      piece: { slice },
      tail,
    } = tag
    if (bend) {
      const rim = Circle.polar(
        slice.center,
        slice.outer + 2,
        Circle.middleOf(slice),
      )
      const end: Point = [x - (isRight ? 4 : -4), middle]
      for (const [[x1, y1], [x2, y2]] of [
        [rim, bend],
        [bend, end],
      ] as const) {
        const pen = {
          'stroke-width': theme.sizes?.grid?.width ?? 1,
          stroke: theme.baseline,
        }
        disc!.lines.push(['line', { x1, y1, x2, y2, ...pen }])
      }
    }
    const room = (isRight ? width - x : x) - 4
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
      tag.piece.item,
    )
  }
}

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
  const places = spread(tags, top, low)
  return tags.map((tag, i) => {
    const {
      isRight,
      piece: { slice },
      want,
    } = tag
    const {
      center: [x, y],
      outer,
    } = slice
    const place = places[i]!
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

/** Returns whether the line from a bend to its words comes close to the circle. */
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
 * Moves the middles of words apart with the least sum of squared distances. Without the heights
 * before it, each middle may lie at or after the last one. The best such list is the isotonic
 * regression of the wishes, and the pool-adjacent-violators method finds it in linear time. See
 * Best and Chakravarti, 1990.
 */
function spread(
  tags: readonly Tag[],
  top: number,
  low: number,
): readonly number[] {
  /** The sum of the wishes of each pool, and its places. */
  const pools: [sum: number, shifts: readonly number[]][] = []
  let used = 0
  for (const { height, want } of tags) {
    const shift = used + height / 2
    used += height
    let pool: (typeof pools)[number] = [want[1] - shift, [shift]]
    for (;;) {
      const last = pools.at(-1)
      if (!last || last[0] / last[1].length <= pool[0] / pool[1].length) break
      pools.pop()
      pool = [last[0] + pool[0], [...last[1], ...pool[1]]]
    }
    pools.push(pool)
  }
  return pools.flatMap(([sum, shifts]) => {
    const start = Math.max(Math.min(sum / shifts.length, low - used), top)
    return shifts.map((shift) => start + shift)
  })
}
