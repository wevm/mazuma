/** @module Reads the axes of a chart file, and finds what each one holds. */
import * as Axes from '../../Axes.js'
import * as Axis from '../../Axis.js'
import type * as Chart from '../../Chart.js'
import * as Ends from '../../Ends.js'
import * as Format from '../../Format.js'
import type * as Mark from '../../Mark.js'
import * as Scale from '../../Scale.js'
import type * as Scene from '../../Scene.js'
import * as Dates from '../dates.js'
import * as Numbers from '../numbers.js'
import * as Reader from './reader.js'
import type { Channel, Found, Registration } from './registry.js'
import * as Rows from './rows.js'

type Options = Axis.Axis & Axis.Extra & Axes.create.Range

/**
 * The keys that every frame reads, and the ones that need the frame of
 * `Axes.create`.
 */
const plain = 'domain exponent format grid hidden ticks type'
const rich =
  'every inside labels min_gap padding reverse rotate side size tick_step title zero'

/** The axes of a file by their names. */
export type Opened = ReadonlyMap<string, Reader.Reader>

/**
 * Opens every axis of a file. A name that starts with `x` is level, and `y` is
 * upright.
 */
export function open(own: Reader.Reader): Opened {
  const { axes = {} } = own.value
  if (typeof axes !== 'object' || axes === null || Array.isArray(axes))
    throw new Reader.FileError({ path: 'axes', reason: 'expected an object' })
  const names = Object.keys(axes)
  if (names.length > 16)
    throw new Reader.FileError({
      path: 'axes',
      reason: 'a chart holds 16 axes or fewer',
    })
  const wrong = names.find((name) => !/^[xy]/.test(name))
  if (wrong !== undefined)
    throw new Reader.FileError({
      path: `axes.${wrong}`,
      reason: 'the name of an axis starts with x or y',
    })
  return new Map(
    Object.entries(axes).map(([name, axis]) => [
      name,
      Reader.open(axis, `axes.${name}`, `${plain} ${rich}`),
    ]),
  )
}

/** Checks that marks and axes name each other. */
export function check(opened: Opened, marks: readonly Found[]): void {
  const used = new Set(marks.flatMap(({ axis }) => [axis.x, axis.y]))
  const missing = [...used].find((name) => name[1] && !opened.has(name))
  if (missing)
    throw new Reader.FileError({
      path: 'axes',
      reason: `a mark uses the axis '${missing}', and axes does not list it`,
    })
  const idle = [...opened.keys()].find((name) => !used.has(name))
  if (idle)
    throw new Reader.FileError({
      path: `axes.${idle}`,
      reason: 'no mark uses this axis',
    })
}

/** Returns the scale that a file fixes. */
export function typeOf(
  opened: Opened,
  scales: NonNullable<Registration['scales']>,
  name: string,
): Scale.Scale | undefined {
  const axis = opened.get(name)
  if (!axis || axis.value['type'] === 'auto') return undefined
  const names = Object.keys(scales)
    .sort()
    .join(', ')
    .replace(/, (?=[^,]*$)/, ', or ')
  const scale = Reader.choice(axis, 'type', scales, `expected ${names}`)
  return typeof scale === 'function' ? scale(axis) : scale
}

/**
 * Picks the scale of an axis from what lies on it. Empty cells do not count.
 */
function detect(marks: readonly Found[], name: string): Scale.Scale {
  const isDate = (cell: unknown) =>
    typeof cell === 'string' && Dates.parse(cell) !== undefined
  const kindOf = (channel: Channel, data: readonly Chart.Row[]) => {
    if (typeof channel === 'number') return Scale.linear
    if (typeof channel === 'object')
      return isDate(channel.value) ? Scale.time : Scale.band
    const cells = Rows.cellsOf(data, channel)
    if (!cells.length) return undefined
    if (cells.every(isDate)) return Scale.time
    return cells.every((cell) => typeof cell === 'number')
      ? Scale.linear
      : Scale.band
  }
  const channelsOf = (found: Found) =>
    Rows.sidesOf(found).flatMap(([axis, own]) => (axis === name ? own : []))
  const kinds = marks.flatMap((found) =>
    channelsOf(found).map((channel) => kindOf(channel, found.data)),
  )
  if (kinds.includes(Scale.band)) return Scale.band
  if (kinds.includes(Scale.time)) return Scale.time
  // A bar on numbers names each of them, as in one bar for each year. A cell
  // does the same.
  const isNamed = marks.some((found) => {
    const {
      axis,
      isUpright,
      kind,
      own: { value },
    } = found
    if (!kind.isGrid)
      return kind.isNamed && (isUpright ? axis.x : axis.y) === name
    const [first] = channelsOf(found)
    return (
      typeof first === 'string' &&
      value['x1'] === undefined &&
      value['y1'] === undefined
    )
  })
  return isNamed ? Scale.band : Scale.linear
}

/**
 * Picks the scale of each axis: the one that the file fixes, or the one that
 * suits the data.
 */
export function scalesOf(
  marks: readonly Found[],
  names: Iterable<string>,
  typeOf: (name: string) => Scale.Scale | undefined,
): Rows.Scales {
  return new Map(
    [...names].map((name) => [name, typeOf(name) ?? detect(marks, name)]),
  )
}

/** Reads the options of every axis. */
export function readAll(
  opened: Opened,
  scales: Rows.Scales,
): Readonly<Record<string, Options>> {
  return Object.fromEntries(
    [...scales].map(([name, scale]) => [name, read(opened.get(name), scale)]),
  )
}

/** Reads the options of an axis. */
export function read(
  own: Reader.Reader | undefined,
  scale: Scale.Scale,
): Options {
  if (!own) return { scale }
  const pattern = Reader.text(own, 'format')
  Reader.number(own, 'exponent', 0.01, 10)
  const labels = labelsOf(own, scale)
  const { ticks } = own.value
  const count = Array.isArray(ticks)
    ? undefined
    : Reader.number(own, 'ticks', 1, 100)
  const ends = domainOf(own, scale)
  if (scale === Scale.band) checkNamed(own)
  const options: Options = {
    ...ends,
    format:
      pattern === undefined || scale === Scale.band
        ? undefined
        : formatOf(own, pattern, scale),
    grid: Reader.flag(own, 'grid'),
    hidden: Reader.flag(own, 'hidden'),
    labels,
    padding: paddingOf(own),
    reverse: Reader.flag(own, 'reverse') || undefined,
    scale,
    side: sideOf(own),
    size: Reader.number(own, 'size', 0, 4096),
    ticks: count === undefined ? undefined : Math.floor(count),
    title: titleOf(own),
  }
  // An option without a value would hide the list of labels in the usual frame.
  const known = Object.entries(options).filter(
    ([, option]) => option !== undefined,
  )
  return Object.fromEntries(known) as Options
}

/** Reads the labels of an axis, or nothing when the file leaves them alone. */
function labelsOf(
  own: Reader.Reader,
  scale: Scale.Scale,
): Axis.Labels | undefined {
  const { labels: keep, ticks } = own.value
  // An empty list leaves the choice to the axis.
  const isList = Array.isArray(ticks) && ticks.length > 0
  if (isList && ticks.length > 1000)
    throw new Reader.FileError({
      path: own.place('ticks'),
      reason: 'an axis holds 1000 ticks or fewer',
    })
  const modes = {
    all: 'all',
    end: 'end',
    even: 'even',
    start: 'start',
    start_end: 'both',
  } as const
  const isWrapped = keep === 'wrap'
  const every = Reader.number(own, 'every', 1, 1000)
  const step = Reader.number(own, 'tick_step', 1e-100, 1e100)
  const mode = {
    at: isList ? ticks.map((tick) => valueOf(own, 'ticks', tick)) : undefined,
    every: every && Math.floor(every),
    isInside: Reader.flag(own, 'inside') || undefined,
    isWrapped: isWrapped || undefined,
    keep:
      isWrapped || keep === 'auto'
        ? undefined
        : Reader.choice(
            own,
            'labels',
            modes,
            'expected all, start, end, start_end, even, or wrap',
          ),
    minGap: Reader.number(own, 'min_gap', 0, 4096),
    rotate: Reader.number(own, 'rotate', -90, 90) || undefined,
    // Only a list fixes the ticks of dates.
    step: scale === Scale.time ? undefined : step,
  }
  const hasMode = Object.values(mode).some((option) => option !== undefined)
  return hasMode ? Axis.labels(mode) : undefined
}

/** Refuses the numbers of an axis with names. */
function checkNamed(own: Reader.Reader): void {
  const { domain, tick_step: step, ticks } = own.value
  const hasDomain = [domain].flat().some((end) => end != null && end !== 'auto')
  const hasList = Array.isArray(ticks) && ticks.length > 0
  if (hasDomain || hasList || step !== undefined)
    throw new Reader.FileError({
      path: own.path,
      reason: 'an axis with names takes no domain and no ticks',
    })
}

/**
 * The largest distance of a bar from the chart. SVG readers use single
 * precision.
 */
const far = 5e5

/**
 * Keeps the bars beside a fixed domain at a distance that a reader of SVG can
 * hold.
 */
export function keepNear(mark: Mark.Mark): Mark.Mark {
  return (scene) => {
    const draw = mark(scene)
    return () => {
      moveNear(scene)
      draw()
    }
  }
}

/**
 * Returns whether an axis has an option that only the frame of `Axes.create`
 * knows.
 */
export function isRich(options: Options): boolean {
  return (
    ['ends', 'labels', 'padding', 'reverse', 'side', 'size', 'title'] as const
  ).some((key) => options[key] !== undefined)
}

/** Reads the space that fixes the plot. */
export function marginOf(
  own: Reader.Reader,
): Partial<Axis.Sides> | number | undefined {
  const { margin } = own.value
  if (margin === undefined) return undefined
  if (typeof margin === 'number') {
    if (margin >= 0 && margin <= 4096) return margin
    throw new Reader.FileError({
      path: 'margin',
      reason: 'expected 0 to 4096 pixels',
    })
  }
  const inside = Reader.open(margin, 'margin', 'bottom left right top')
  const sides = ['bottom', 'left', 'right', 'top'] as const
  return Object.fromEntries(
    sides.map((side) => [side, Reader.number(inside, side, 0, 4096) ?? 0]),
  ) as Axis.Sides
}

/** Gives a chart the frame with every option. */
export function withFrame<chart extends Pick<Chart.Chart, 'axes'>>(
  chart: chart,
  options: Readonly<Record<string, Options>>,
  margin: Partial<Axis.Sides> | number | undefined,
  isLevel: boolean,
): chart {
  return { ...chart, axes: { ...Axes.create(options, { margin }), isLevel } }
}

function moveNear(scene: Scene.Scene): void {
  const { tracks } = scene
  for (const track of Object.values(tracks)) {
    const {
      bend,
      domain,
      hi,
      lo,
      range: [from, to],
      scale,
    } = track
    if (!domain || scale.isBand) continue
    const [start, end] = [bend(lo), bend(hi)]
    const ends = [-far, far].map(
      (px) => start + ((px - from) / (to - from)) * (end - start),
    )
    const [least, most] = [Math.min(...ends), Math.max(...ends)]
    track.bend = (value) => Numbers.clamp(bend(value), least, most)
  }
}

function formatOf(own: Reader.Reader, pattern: string, scale: Scale.Scale) {
  try {
    return (scale === Scale.time ? Format.date : Format.number)(pattern)
  } catch {
    const names = scale === Scale.time ? '"%b %d"' : '"$,.2f", ".0%", or "~s"'
    throw new Reader.FileError({
      path: own.place('format'),
      reason: `expected a pattern such as ${names}`,
    })
  }
}

/** Returns a number, or the time of a date. */
function valueOf(reader: Reader.Reader, key: string, value: unknown): number {
  const { place } = reader
  const at = typeof value === 'string' ? Dates.parse(value) : value
  if (
    typeof at === 'number' &&
    !(Math.abs(at) <= (key === 'domain' ? 1e100 : Number.MAX_VALUE))
  )
    throw new Reader.FileError({
      path: place(key),
      reason: 'the number is too large',
    })
  if (typeof at === 'number') return at
  if (key === 'domain')
    throw new Reader.FileError({
      path: place(key),
      reason: 'expected a number, a date, "auto", or "data"',
    })
  throw new Reader.FileError({
    path: place(key),
    reason: 'expected numbers or dates',
  })
}

/** Reads the two ends of an axis, and whether it holds zero. */
function domainOf(
  own: Reader.Reader,
  scale: Scale.Scale,
): Pick<Options, 'domain' | 'ends'> {
  const { domain } = own.value
  const next = zeroOf(own, scale)
  if (domain === undefined) return { ends: next }
  if (!Array.isArray(domain))
    throw new Reader.FileError({
      path: own.place('domain'),
      reason: 'expected a list',
    })
  const ends: readonly unknown[] = domain
  if (ends.length !== 2)
    throw new Reader.FileError({
      path: own.place('domain'),
      reason: 'expected two ends, such as [0, "auto"]',
    })
  const changes = ends.map((end) => changeOf(own, end))
  const [lo = null, hi = null] = ends.map((end, i) =>
    changes[i] || end === null || end === 'auto'
      ? null
      : valueOf(own, 'domain', end),
  )
  if (lo !== null && hi !== null && lo >= hi)
    throw new Reader.FileError({
      path: own.place('domain'),
      reason: 'the first end must be below the second',
    })
  const [first = null, second = null] = changes
  return {
    domain: [lo, hi],
    ends: first || second ? Ends.stretch(first, second, next) : next,
  }
}

/** Reads a change to one end of the data, or nothing for another end. */
function changeOf(
  own: Reader.Reader,
  end: unknown,
): ((data: number) => number) | null {
  if (end === 'data') return (data) => data
  if (typeof end !== 'object' || end === null || Array.isArray(end)) return null
  const change = Reader.open(end, own.place('domain'), 'add times')
  const times = Reader.number(change, 'times', -1e6, 1e6) ?? 1
  const add = Reader.number(change, 'add', -1e100, 1e100) ?? 0
  return (data) => data * times + add
}

/** Reads whether an axis holds zero. Without the key, its marks decide. */
function zeroOf(own: Reader.Reader, scale: Scale.Scale): Ends.Ends | undefined {
  const zero = Reader.flag(own, 'zero')
  // The zero of a time is a day in 1970, so dates never need it.
  if (zero === undefined || scale === Scale.time) return undefined
  return zero ? Ends.fromZero : Ends.free
}

function paddingOf(own: Reader.Reader): Options['padding'] {
  if (!Array.isArray(own.value['padding']))
    return Reader.number(own, 'padding', 0, 4096)
  const reason = 'expected two distances in pixels'
  const pair = Reader.pair(own, 'padding', 0, 4096, reason)
  if (pair && pair[0] + pair[1] > 4096)
    throw new Reader.FileError({ path: own.place('padding'), reason })
  return pair
}

function sideOf(own: Reader.Reader): Options['side'] {
  const isLevel = own.path.startsWith('axes.x')
  const sides = isLevel
    ? { bottom: 'bottom', top: 'top' }
    : { left: 'left', right: 'right' }
  const reason = isLevel ? 'expected top or bottom' : 'expected left or right'
  return Reader.choice(
    own,
    'side',
    sides as Record<string, NonNullable<Options['side']>>,
    reason,
  )
}

function titleOf(own: Reader.Reader): Options['title'] {
  const { title } = own.value
  if (title === undefined || title === '') return undefined
  if (typeof title === 'string') return Axis.title(title)
  const inside = Reader.open(title, own.place('title'), 'rotate text')
  const text = Reader.text(inside, 'text')
  return text
    ? Axis.title(text, { isTurned: Reader.flag(inside, 'rotate') })
    : undefined
}
