/** @module Lines across the plot, and segments between two values. */
import type { Mark } from '../chart.js'
import { dataOf, ends } from '../internal/ends.js'
import { trackOf } from '../internal/entries.js'
import * as Numbers from '../internal/numbers.js'
import { isMeasure } from '../internal/scene.js'
import * as Track_ from '../internal/track.js'
import type { Dash, Ends, Look, Paint, Row, Scene, Shape, Track } from '../internal/types.js'
import { measure } from '../internal/values.js'
import { band } from '../scales/band.js'

/** A field, a number, or a fixed name or date. */
export type Channel = number | string | { readonly value: number | string }

/** One rule with its place in pixels. */
export type Line = {
  readonly isLevel: boolean
  readonly row: Row
  /** The number that the rule marks. */
  readonly value: number | undefined
  readonly x1: number
  readonly x2: number
  readonly y1: number
  readonly y2: number
}

export declare namespace rule {
  type Options = {
    /** Moves a rule on a name to the start or to the end of its band. @default 'middle' */
    readonly align?: 'end' | 'middle' | 'start' | undefined
    /** Other axes than `x` and `y`, such as `{ y: 'y2' }`. */
    readonly axis?: { readonly x?: string | undefined; readonly y?: string | undefined } | undefined
    /** The length of a short line across each end in pixels, as in an error bar. */
    readonly cap?: number | undefined
    /** Rows for this mark alone. */
    readonly data?: readonly Row[] | undefined
    readonly fill?: Paint | undefined
    /** Whether `y` holds the number of the rule. Without it, the channels decide. */
    readonly isUpright?: boolean | undefined
    /** Writes words beside each rule, such as `note('Goal')`. */
    readonly label?: ((scene: Scene, line: Line, values: Track) => void) | undefined
    readonly look?: Look | undefined
    readonly x?: Channel | undefined
    readonly x1?: Channel | undefined
    readonly x2?: Channel | undefined
    readonly y?: Channel | undefined
    readonly y1?: Channel | undefined
    readonly y2?: Channel | undefined
  }
}

/** The two ends of a rule in units of its axes. An infinite end reaches the edge of the plot. */
type Spot = { readonly row: Row; readonly x: Pair; readonly y: Pair }
type Pair = readonly [from: number, to: number]

/**
 * Draws a line at `x` or at `y`, or a segment between `y1` and `y2` at each `x`. A mark that names
 * a category belongs after the marks with the data, because they decide the order of the names.
 */
export const rule =
  (options: rule.Options): Mark =>
  (scene) => {
    const { axis, data = scene.data } = options
    const { x, x1, x2, y, y1, y2 } = options
    const isField = (channel: unknown) => typeof channel === 'string'
    const isFixed = ![x, x1, x2, y, y1, y2].some(isField)
    const [across, down] = (['x', 'y'] as const).map((way) => {
      const preset = way === 'y' === !scene.isLevel ? measure : band
      return trackOf(scene, axis?.[way] ?? way, preset)
    }) as [Track, Track]
    // The first mark names the chart, and a rule names only a chart of its own.
    scene.kind ??= scene.marks[1] ? 'Chart' : 'Rule chart'

    const spots = (isFixed ? [data[0] ?? {}] : data).flatMap((row): readonly Spot[] => {
      const endsOf = (track: Track, one?: Channel, first = one, last = one): Pair | undefined => {
        if (first === undefined) return [-Infinity, Infinity]
        const ends = [first, last].map((channel) => {
          const cell =
            typeof channel === 'string'
              ? row[channel]
              : typeof channel === 'object' ? channel.value : channel
          return find(track, cell)
        })
        return ends.includes(undefined) ? undefined : (ends as [number, number])
      }
      const [level, upright] = [endsOf(across, x, x1, x2), endsOf(down, y, y1, y2)]
      return level && upright ? [{ row, x: level, y: upright }] : []
    })
    scene.itemCount = (scene.itemCount ?? 0) + spots.length
    if (scene.itemCount) scene.items = `with ${scene.itemCount} items`
    for (const [track, ends] of [
      [across, spots.map((spot) => spot.x)],
      [down, spots.map((spot) => spot.y)],
    ] as const) {
      track.points = [...(track.points ?? []), ...ends.flat().filter(Number.isFinite)]
      if (!track.scale.isBand) track.ends ??= rangeOf
    }
    return () => {
      for (const spot of spots) draw(scene, spot, across, down, options)
    }
  }

/** Returns the range of an axis with a rule. An axis with positions alone follows them. */
const rangeOf: Ends = (scene, track) =>
  isMeasure(scene, track) ? ends(scene, track) : dataOf(scene, track)

/** Returns the position of a value. A scale without a reader takes numbers. */
function find(track: Track, cell: unknown): number | undefined {
  if (track.scale.read) return track.scale.read(track, cell)
  return Number.isFinite(cell) ? (cell as number) : undefined
}

/** Returns the pixels between the middle of a name and the start or the end of its band. */
function shiftOf(track: Track, align: rule.Options['align']): number {
  // A name on an axis with lines alone is a point, and has no band.
  if (!align || align === 'middle' || !track.scale.isBand || track.pad) return 0
  const half = (Track_.px(track, 1) - Track_.px(track, 0)) / 2
  return align === 'start' ? -half : half
}

function draw(
  scene: Scene, { row, x, y }: Spot, across: Track, down: Track, options: rule.Options,
): void {
  const { plot: [left, top, wide, high], shapes, theme } = scene
  const { align, cap = 0, fill, label, look = scene.look } = options
  const place = (track: Track, [from, to]: Pair, start: number, length: number) => {
    const shift = from === to ? shiftOf(track, align) : 0
    return Number.isFinite(from)
      ? [Track_.px(track, from) + shift, Track_.px(track, to) + shift]
      : [start, start + length]
  }
  const [x1, x2] = place(across, x, left, wide) as [number, number]
  const [y1, y2] = place(down, y, top, high) as [number, number]
  const isFull = !Number.isFinite(x[0]) || !Number.isFinite(y[0])
  const isLevel = !Number.isFinite(x[0]) || (y[0] === y[1] && x[0] !== x[1])
  const isInside = x1 >= left - 0.01 && x1 <= left + wide + 0.01 && y1 >= top - 0.01 &&
    y1 <= top + high + 0.01
  const kept = isFull ? isInside && [x1, y1, x2, y2] : clip([x1, y1, x2, y2], scene.plot)
  if (!kept) return
  const { dash = [4, 3], width = 1.5 } = theme.sizes?.rule ?? {}
  // A line across the plot is a dash. The range of a value needs the strongest color.
  const isRule = isFull && !look?.isSolid
  const paint = fill ?? (isRule || cap ? theme.label : theme.quiet)
  const own: Dash | undefined = isRule ? dash : undefined
  const style = look?.rule(scene, paint, width, own) ?? {
    'stroke-width': width, 'stroke-dasharray': own?.map(Numbers.px).join(' '), stroke: paint,
  }
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const line: Shape = ['line', { x1, y1, x2, y2, ...style }]
    shapes.push(line)
  }
  const [a, b, c, d] = kept as readonly [number, number, number, number]
  add(a, b, c, d)
  if (cap && !isFull)
    for (const [x, y] of [[a, b], [c, d]] as const)
      if (isLevel) add(x, y - cap / 2, x, y + cap / 2)
      else add(x - cap / 2, y, x + cap / 2, y)
  const { isUpright = options.x1 === undefined || options.y1 !== undefined } = options
  const values = isUpright ? down : across
  const value = isUpright ? y[0] : x[0]
  const isNumber = Number.isFinite(value) && !values.scale.isBand
  const line = { isLevel, row, value: isNumber ? value : undefined }
  label?.(scene, { ...line, x1: a, x2: c, y1: b, y2: d }, values)
}

/** Cuts a segment at the edges of the plot. See Liang and Barsky, 1984. */
function clip(
  [x1, y1, x2, y2]: readonly number[], [left, top, wide, high]: Scene['plot'],
): readonly number[] | false {
  const [dx, dy] = [x2! - x1!, y2! - y1!]
  let [first, last] = [0, 1]
  const edges = [
    [-dx, x1! - left], [dx, left + wide - x1!], [-dy, y1! - top], [dy, top + high - y1!],
  ] as const
  for (const [way, room] of edges) {
    if (way === 0) {
      if (room < -0.01) return false
      continue
    }
    if (way < 0) first = Math.max(first, room / way)
    else last = Math.min(last, room / way)
  }
  return first <= last && [
    x1! + dx * first, y1! + dy * first, x1! + dx * last, y1! + dy * last,
  ]
}
