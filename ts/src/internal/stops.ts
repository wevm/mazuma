/** @module The positions that a reader can choose, with their words. */
import { extentOf } from './extent.js'
import * as Numbers from './numbers.js'
import { placesOf } from './places.js'
import * as Track from './track.js'
import type { Entry, Reading, Rect, Scene, Source, Stop } from './types.js'

/** The format of each mark with data. A mark without one has the format of its axis. */
export type Formats = readonly (Numbers.Format | undefined)[]

/** Compares two values of one position, as in `Array.sort`. */
export type Order = (a: Named, b: Named) => number

export type Named = { readonly name: string; readonly value: number }

/** Moves the values of the other axes to the axis of one mark. */
export type Join = {
  /** The name of the axis. */
  readonly axis: string
  /** Returns a function that moves one value. A row without a position leaves. */
  readonly move: (
    base: Track.Track,
    sources: readonly Source[],
  ) => (found: Found) => Found | undefined
}

export type Options = {
  readonly formats?: Formats | undefined
  readonly join?: Join | undefined
  readonly order?: Order | undefined
}

/** A value with its place, before it joins the others at its position. */
export type Found = {
  /** The pixel on the base axis. */
  readonly along: number
  readonly at: number
  readonly box: Rect | undefined
  readonly entry: Entry
  readonly isLevel: boolean
  /** Returns the value for a tooltip. */
  readonly read: () => Reading
  readonly shape: number | undefined
  readonly source: Source
  /** The name of its stack. */
  readonly stack: string | undefined
  readonly title: () => string
  readonly value: number
  readonly x: number
  readonly y: number
}

/** Returns whether a mark has bars. The other marks keep a list of positions. */
export function hasBars(source: Source): boolean {
  const [, , , positions] = source
  return !positions
}

/** Returns whether bars alone hold the data. A veil then covers the bars at other positions. */
export function isVeiled(scene: Scene): boolean {
  const { sources } = scene
  return sources.every(hasBars)
}

/** Returns the plot with the labels of its values. A veil then never cuts a label. */
export function veilOf(scene: Scene): Rect {
  const {
    plot: [x, y, width, height],
    texts,
  } = scene
  let [left, top, right, low] = [x, y, x + width, y + height]
  for (const text of texts) {
    if (!text[4]) continue
    const own = extentOf(text, text[3]!)
    left = Math.min(left, own.left)
    top = Math.min(top, own.top)
    right = Math.max(right, own.right)
    low = Math.max(low, own.low)
  }
  return [left - 1, top - 1, right - left + 2, low - top + 2]
}

/** Returns the words for a position on any axis. */
export function wordOf(track: Track.Track, at: number): string {
  const { format = Numbers.plain, scale } = track
  // A cell without a field on an axis spans the plot.
  if (!Number.isFinite(at)) return ''
  return scale.isBand || scale.unit ? scale.name(track, at) : format(at)
}

/** Returns whether an axis runs from top to bottom. Two marks with dots can have two directions. */
export function isUpright(scene: Scene, track?: Track.Track): boolean {
  const { tracks } = scene
  return Object.keys(tracks).some(
    (name) => tracks[name] === track && name >= 'y',
  )
}

/** Returns the marks with data in their order. A dot joins the scene when it is drawn. */
function sourcesOf(scene: Scene): readonly Source[] {
  const { sources } = scene
  const rankOf = (source: Source) => {
    const [first] = source[6] ?? source[2]
    return first?.kind ? first.mark! - 0.5 : sources.indexOf(source)
  }
  return [...sources].sort((a, b) => rankOf(a) - rankOf(b))
}

/** Returns the values of a mark that lie in the plot. */
function find(
  scene: Scene,
  source: Source,
  own?: Numbers.Format,
): readonly Found[] {
  const {
    plot: [left, top, across, down],
    shapes,
  } = scene
  const [base, values, entries, , , data = scene.data, all = entries] = source
  const isLevel = isUpright(scene, base)
  const tracks = isLevel ? [values, base] : [base, values]
  const { format = Numbers.fixed, scale, share } = values
  // The labels of a stack in percent are shares, and a reader sees the values of the data. The ones
  // of an axis with dates are no numbers.
  const write = own ?? (share || scale.unit ? Numbers.fixed : format)
  const isBare = isVeiled(scene)
  const names = [...base.slots.keys()]
  const holds = (x: number, y: number) =>
    Math.abs(x - left - across / 2) <= across / 2 + 0.01 &&
    Math.abs(y - top - down / 2) <= down / 2 + 0.01
  /** The decimals that the values of a mark share. */
  let places: number | undefined

  return entries.flatMap((entry): Found | readonly [] => {
    const { at, box, isRange, kind, place, row, series, shape, slot, value } =
      entry
    const wordsOf = () => place!.map((at, i) => wordOf(tracks[i]!, at))
    // A bar has the same words in both directions, and an area names its line last.
    const { first = entry.from } = entry
    const isTurned = isRange && slot !== undefined && first > entry.to
    const [from, to] = isTurned ? [entry.to, first] : [first, entry.to]
    if (!box) return []
    const isBar = slot !== undefined
    const isBox = kind === 'cell' || (isBar && isBare)
    // The middle of a box differs from the place of a dot in the last bit.
    const middle = [0, 1].map((i) =>
      kind === 'dot'
        ? Track.px(tracks[i]!, place![i]!)
        : box[i]! + box[i + 2]! / 2,
    ) as [number, number]
    // A bar lies in the middle of its box along the names, and a dot in both directions.
    const own = kind || isBar ? middle[isLevel ? 1 : 0] : Track.px(base, at)
    const along = kind ? own : Track.px(base, at)
    // The middle of a bar can lie past the edge that cuts it.
    const isCut = isBar && 'cut' in base
    if (!isCut && !(isLevel ? holds(left, along) : holds(along, top))) return []
    const end = kind ? middle[isLevel ? 0 : 1] : Track.px(values, to)
    const [x, y] = isLevel ? [end, own] : [own, end]
    const point = {
      box: isBox ? box : undefined,
      shape: kind || isBox ? shape : undefined,
      value: isRange ? to : value || 0,
      // The place of an item sorts it, and an item lies in the plot apart from its last bits.
      x: kind ? x : Numbers.clamp(x, left, left + across),
      y: kind ? y : Numbers.clamp(y, top, top + down),
    }
    const read = (): Reading => {
      // A value that a range hides counts too, so the decimals stay the same.
      places ??= all.reduce(
        (most, { value }) => Math.max(most, placesOf(value || 0)),
        0,
      )
      const hasLine = !kind && !isBar && holds(x, y)
      const line =
        shapes.findLastIndex(
          ([, , , , own]) => own?.[1] && own.includes(entry),
        ) + 1
      const text = isRange
        ? `${write(from, places)} to ${write(to, places)}`
        : Number.isFinite(value)
          ? write(value, places)
          : ''
      return {
        line: (hasLine && line) || undefined,
        row: data.indexOf(row),
        series,
        text: kind === 'dot' ? wordsOf()[isLevel ? 0 : 1]! : text,
        ...point,
      }
    }
    const title = () => {
      if (kind === 'cell') return wordsOf().filter(Boolean).join(', ')
      return kind ? wordOf(base, at) : base.scale.name(base, at)
    }
    const stack = isRange ? undefined : (entry.stack ?? names[slot!])
    return { along, at, entry, isLevel, read, source, stack, title, ...point }
  })
}

/** Returns the axis with the positions. The first mark decides, or the author. */
export function baseOf(
  scene: Scene,
  options: Options,
): Track.Track | undefined {
  const { join } = options
  return join ? scene.tracks[join.axis] : sourcesOf(scene)[0]?.[0]
}

/** Returns every value in the plot, in the order of the marks. */
export function list(scene: Scene, formats: Formats = []): readonly Found[] {
  return sourcesOf(scene).flatMap((source, i) =>
    find(scene, source, formats[i]),
  )
}

/** Joins the values at one position, and sorts the positions. Two axes meet at one pixel. */
export function stopsOf(scene: Scene, options: Options = {}): readonly Stop[] {
  const { formats, join, order } = options
  const {
    isLevel,
    plot: [left, top, across, down],
    series,
  } = scene
  const sources = sourcesOf(scene)
  const all = list(scene, formats)
  const base = baseOf(scene, options)
  const main = sources.find((source) => source[0] === base)
  const move = join?.move(base!, sources) ?? ((own: Found) => own)
  const groups = new Map<number, Found[]>()
  for (const own of all.flatMap(
    (own) => (own.isLevel === !!isLevel && move(own)) || [],
  )) {
    const key = Math.round(own.along * 100)
    if (!groups.get(key)?.push(own)) groups.set(key, [own])
  }
  const inside = (at: number, start: number, length: number) =>
    base && 'cut' in base ? Numbers.clamp(at, start, start + length) : at
  const nameOf = ({ entry, value }: Found) => ({
    name: series[entry.series]?.name ?? '',
    value,
  })
  return [...groups.values()]
    .sort(([a], [b]) => a!.along - b!.along)
    .map((group): Stop => {
      if (order) group.sort((a, b) => order(nameOf(a), nameOf(b)))
      const [
        {
          along,
          at,
          source: [first],
          stack,
          title,
          x,
          y,
        },
      ] = group as [Found]
      const [, values] = main!
      const isStack =
        !!group[1] &&
        !!stack &&
        group.every((own) => own.stack === stack && own.source[0] === first)
      const hasTotal = isStack && !values.share
      return {
        at,
        count: group.length,
        hasTotal,
        read() {
          const readings = group.map((own) => own.read())
          // The words have the order of the parts, from the top of the stack.
          if (isStack && !isLevel && !order) readings.reverse()
          const sum = readings.reduce((sum, { value }) => sum + value, 0)
          const total = hasTotal
            ? (values.format ?? Numbers.plain)(sum)
            : undefined
          return { readings, title: title(), total }
        },
        // A bar at the edge of a range has its middle past the plot.
        x: isLevel ? x : inside(along, left, across),
        y: isLevel ? inside(along, top, down) : y,
      }
    })
}
