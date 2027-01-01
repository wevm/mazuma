/** @module The positions that a reader can choose, with their words. */
import type * as Axis from '../Axis.js'
import type * as Format from '../Format.js'
import type * as Join from '../Join.js'
import type * as Order from '../Order.js'
import type * as Scene from '../Scene.js'
import { extentOf } from './extent.js'
import * as Numbers from './numbers.js'
import { placesOf } from './places.js'
import * as Track from './track.js'

/**
 * The format of each mark with data. A mark without one has the format of its
 * axis.
 */
export type Formats = readonly (Format.Format | undefined)[]

/** How a panel reads the values of a position. */
export type Options = {
  /**
   * Writes the values of each mark, in the order of `marks`. Without it, the
   * format of the axis writes them.
   */
  readonly formats?: Formats | undefined
  /** Moves the values of two axes together, such as `Join.follow('x')`. */
  readonly join?: Join.Join | undefined
  /**
   * Sorts the values of a position, such as `Order.byValue`. Without it, they
   * have the order of the marks.
   */
  readonly order?: Order.Order | undefined
}

/** A value with its place, before it joins the others at its position. */
export type Found = {
  /** The pixel on the base axis. */
  readonly along: number
  /** The position on the base axis, in units of the data. */
  readonly at: number
  /** The box of a cell, or of a bar without lines beside it. */
  readonly box: Scene.Rect | undefined
  /** The value in the scene. */
  readonly entry: Scene.Entry
  /** Whether the values of its mark grow to the right. */
  readonly isLevel: boolean
  /** Returns the value for a tooltip. */
  readonly read: () => Scene.Reading
  /** The place of its own shape in the picture, from 1. */
  readonly shape: number | undefined
  /** The mark of the value. */
  readonly source: Scene.Source
  /** The name of its stack. */
  readonly stack: string | undefined
  /** Returns the words for its position. */
  readonly title: () => string
  /** The number in the data. */
  readonly value: number
  /** The place of the value in pixels. */
  readonly x: number
  readonly y: number
}

/**
 * Returns whether a mark has bars. The other marks keep a list of positions.
 */
export function hasBars(source: Scene.Source): boolean {
  const [, , , positions] = source
  return !positions
}

/**
 * Returns whether bars alone hold the data. A veil then covers the bars at
 * other positions.
 */
export function isVeiled(scene: Scene.Scene): boolean {
  const { sources } = scene
  return sources.every(hasBars)
}

/**
 * Returns the plot with the labels of its values. A veil then never cuts a
 * label.
 */
export function veilOf(scene: Scene.Scene): Scene.Rect {
  const {
    plot: [x, y, width, height],
    texts,
  } = scene
  let [left, top, right, low] = [x, y, x + width, y + height]
  for (const text of texts) {
    const [, , , type, entries] = text
    if (!type || !entries) continue
    const own = extentOf(text, type)
    left = Math.min(left, own.left)
    top = Math.min(top, own.top)
    right = Math.max(right, own.right)
    low = Math.max(low, own.low)
  }
  return [left - 1, top - 1, right - left + 2, low - top + 2]
}

/** Returns the words for a position on any axis. */
export function wordOf(track: Axis.Track, at: number): string {
  const { format = Numbers.plain, scale } = track
  // A cell without a field on an axis spans the plot.
  if (!Number.isFinite(at)) return ''
  return scale.isBand || scale.unit ? scale.name(track, at) : format(at)
}

/**
 * Returns whether an axis runs from top to bottom. Two marks with dots can have
 * two directions.
 */
export function isUpright(scene: Scene.Scene, track?: Axis.Track): boolean {
  const { tracks } = scene
  return Object.keys(tracks).some(
    (name) => tracks[name] === track && name >= 'y',
  )
}

/**
 * Returns the axis with the positions. The first mark decides, or the author.
 */
export function baseOf(
  scene: Scene.Scene,
  options: Options,
): Axis.Track | undefined {
  const { join } = options
  return join ? scene.tracks[join.axis] : sourcesOf(scene)[0]?.[0]
}

/** Returns every value in the plot, in the order of the marks. */
export function list(
  scene: Scene.Scene,
  formats: Formats = [],
): readonly Found[] {
  return sourcesOf(scene).flatMap((source, i) =>
    find(scene, source, formats[i]),
  )
}

/**
 * Joins the values at one position, and sorts the positions. Two axes meet at
 * one pixel.
 */
export function stopsOf(
  scene: Scene.Scene,
  options: Options = {},
): readonly Scene.Stop[] {
  const { formats, join, order } = options
  const {
    isLevel,
    plot: [left, top, across, down],
    round,
    series,
  } = scene
  // A chart without straight axes lists its own positions.
  if (round) return round.stops
  const sources = sourcesOf(scene)
  const main = baseOf(scene, options)
  const source = sources.find(([base]) => base === main)
  if (!source) return []
  const [base, values] = source
  const move = join?.move(base, sources) ?? ((own: Found) => own)
  const groups = new Map<number, [Found, ...Found[]]>()
  for (const found of list(scene, formats)) {
    const own = found.isLevel === !!isLevel && move(found)
    if (!own) continue
    const key = Math.round(own.along * 100)
    if (!groups.get(key)?.push(own)) groups.set(key, [own])
  }
  const inside = (at: number, start: number, length: number) =>
    'cut' in base ? Numbers.clamp(at, start, start + length) : at
  const nameOf = ({ entry, value }: Found) => ({
    name: series[entry.series]?.name ?? '',
    value,
  })
  return [...groups.values()]
    .sort(([a], [b]) => a.along - b.along)
    .map((group): Scene.Stop => {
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
      ] = group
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

/**
 * Returns the marks with data in their order. A dot joins the scene when it is
 * drawn.
 */
function sourcesOf(scene: Scene.Scene): readonly Scene.Source[] {
  const { sources } = scene
  const rankOf = (source: Scene.Source) => {
    // Lines and bars have no place, and NaN gives way to the one in the list.
    const [, , , , , , , place = NaN] = source
    return place - 0.5 || sources.indexOf(source)
  }
  return [...sources].sort((a, b) => rankOf(a) - rankOf(b))
}

/** Returns the values of a mark that lie in the plot. */
function find(
  scene: Scene.Scene,
  source: Scene.Source,
  format?: Format.Format,
): readonly Found[] {
  const {
    plot: [left, top, across, down],
  } = scene
  const [base, values, entries, , , data = scene.data] = source
  const isLevel = isUpright(scene, base)
  const [level, upright] = isLevel ? [values, base] : [base, values]
  const write = writerOf(scene, source, format)
  const isBare = isVeiled(scene)
  const names = [...base.slots.keys()]
  const holds = (x: number, y: number) =>
    Math.abs(x - left - across / 2) <= across / 2 + 0.01 &&
    Math.abs(y - top - down / 2) <= down / 2 + 0.01

  return entries.flatMap((entry): Found | readonly [] => {
    const { at, box, isRange, kind, row, series, shape, slot, value } = entry
    const { place: [px, py] = [NaN, NaN] } = entry
    if (!box) return []
    const isBar = slot !== undefined
    const isBox = kind === 'cell' || (isBar && isBare)
    // The middle of a box differs from the place of a dot in the last bit.
    const [middle, height] =
      kind === 'dot'
        ? [Track.px(level, px), Track.px(upright, py)]
        : [box[0] + box[2] / 2, box[1] + box[3] / 2]
    const [near, far] = isLevel ? [height, middle] : [middle, height]
    const along = kind ? near : Track.px(base, at)
    // The middle of a bar can lie past the edge that cuts it.
    const isCut = isBar && 'cut' in base
    if (!isCut && !(isLevel ? holds(left, along) : holds(along, top))) return []
    const [from, to] = endsOf(entry)
    const end = kind ? far : Track.px(values, to)
    // A bar lies in the middle of its box, beside the others at its name.
    const own = isBar ? near : along
    const [x, y] = isLevel ? [end, own] : [own, end]
    const point = {
      box: isBox ? box : undefined,
      shape: kind || isBox ? shape : undefined,
      value: isRange ? to : value || 0,
      // The place of an item sorts it, and an item lies in the plot apart from
      // its last bits.
      x: kind ? x : Numbers.clamp(x, left, left + across),
      y: kind ? y : Numbers.clamp(y, top, top + down),
    }
    const textOf = () => {
      if (kind === 'dot') return wordOf(values, isLevel ? px : py)
      if (isRange) return `${write(from)} to ${write(to)}`
      return Number.isFinite(value) ? write(value) : ''
    }
    const read = (): Scene.Reading => ({
      line: kind || isBar || !holds(x, y) ? undefined : lineOf(scene, entry),
      row: data.indexOf(row),
      series,
      text: textOf(),
      ...point,
    })
    const title = () => {
      const words = [wordOf(level, px), wordOf(upright, py)]
      if (kind === 'cell') return words.filter(Boolean).join(', ')
      return kind ? wordOf(base, at) : base.scale.name(base, at)
    }
    const stack = isRange ? undefined : (entry.stack ?? names[slot ?? -1])
    return { along, at, entry, isLevel, read, source, stack, title, ...point }
  })
}

/** Returns what writes the values of a mark. They share their decimals. */
function writerOf(
  scene: Scene.Scene,
  source: Scene.Source,
  own?: Format.Format,
): (value: number) => string {
  const [, values, entries, , , , all = entries] = source
  const { format = Numbers.fixed, scale, share } = values
  // The labels of a stack in percent are shares, and a reader sees the values
  // of the data. The ones of an axis with dates are no numbers.
  const write = own ?? (share || scale.unit ? Numbers.fixed : format)
  let places: number | undefined
  return (value) => {
    // A value that a range hides counts too, so the decimals stay the same.
    places ??= all.reduce(
      (most, { value }) => Math.max(most, placesOf(value || 0)),
      0,
    )
    return write(value, places)
  }
}

/** Returns the place of the line through a value in the picture, from 1. */
function lineOf(scene: Scene.Scene, entry: Scene.Entry): number | undefined {
  const { shapes } = scene
  const place =
    shapes.findLastIndex(([, , , , own]) => own?.[1] && own.includes(entry)) + 1
  return place || undefined
}

/** Returns the ends of a value in the order of its words. */
function endsOf(entry: Scene.Entry): Scene.Pair {
  const { first = entry.from, isRange, slot, to } = entry
  // A bar has the same words in both directions, and an area names its line
  // last.
  const isTurned = isRange && slot !== undefined && first > to
  return isTurned ? [to, first] : [first, to]
}
