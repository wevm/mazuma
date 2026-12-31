/** @module Zoom in chart files. */
import { brush } from '../brush.js'
import type { Axes, Bound, Range } from '../chart.js'
import { drag, pan } from '../drag.js'
import { explore } from '../explore.js'
import * as Dates from '../internal/dates.js'
import * as Numbers from '../internal/numbers.js'
import { pinch } from '../pinch.js'
import { resetButton } from '../reset_button.js'
import { band } from '../scales/band.js'
import { time } from '../scales/time.js'
import { shortcuts } from '../shortcuts.js'
import { wheel } from '../wheel.js'
import { zoom as part } from '../zoom.js'
import * as Reader from './reader.js'
import type { Found, Registration } from './registry.js'

type Way = 'x' | 'y'

export const zoom: Registration = {
  chart: {
    keys: 'zoom',
    read(
      { value: { zoom } },
      { axes = {}, parts = [] },
      { found, options: { onZoom } },
    ) {
      if (zoom === undefined || zoom === false) return {}
      const own = Reader.open(
        zoom === true ? {} : zoom,
        'zoom',
        'axis brush by drag range refit reset snap',
      )
      const stated = Reader.name(own, 'axis', ['x', 'xy', 'y'])
      const axis = stated ?? baseOf(found, axes)
      const hasBrush = Reader.flag(own, 'brush')
      const why = stated ? 'zoom has the y axis only' : 'only the y axis zooms'
      if (hasBrush && axis === 'y')
        throw new Reader.FileError(
          'zoom.brush',
          `a brush moves the x axis, and ${why}`,
        )
      const options = {
        axis,
        brush: hasBrush ? brush : undefined,
        range: rangeOf(own, axis, found, axes),
        refit: Reader.flag(own, 'refit'),
        snap: Reader.flag(own, 'snap'),
      }
      return {
        axes: part(options, axes),
        parts: [...parts, explore(controlsOf(own), { onZoom })],
      }
    },
  },
}

/** Returns the axis with the positions. Cells and dots between two axes with numbers have none. */
function baseOf(found: readonly Found[], axes: Axes): 'xy' | Way {
  // Rules, words, and marks at a fixed place explain the data of the other marks.
  const main = found.find(
    ({ kind: { isGrid, isSeries }, own, x, y }) =>
      (isGrid || isSeries || own.value['type'] === 'dot') &&
      [...x, ...y].some((channel) => typeof channel === 'string'),
  )
  if (!main || main.kind.isGrid) return 'xy'
  const way = main.isUpright ? 'x' : 'y'
  const { scale } = axes[main.axis[way] as Way] ?? {}
  const hasBase =
    found.some(({ kind }) => kind.isSeries) || scale === band || scale === time
  return hasBase ? way : 'xy'
}

/** Reads the gestures, and the words of the button. */
function controlsOf(own: Reader.Reader) {
  const isPan = Reader.name(own, 'drag', ['pan', 'select']) === 'pan'
  const gestures = { drag: isPan ? pan : drag, keys: shortcuts, pinch, wheel }
  const { by = Object.keys(gestures), reset } = own.value
  const isKnown = (name: unknown) =>
    typeof name === 'string' && Object.hasOwn(gestures, name)
  if (!Array.isArray(by))
    throw new Reader.FileError('zoom.by', 'expected a list')
  if (!by.every(isKnown))
    throw new Reader.FileError(
      'zoom.by',
      'expected a list of: drag, keys, pinch, wheel',
    )
  const controls = [...new Set(by as (keyof typeof gestures)[])].map(
    (name) => gestures[name],
  )
  const words = typeof reset === 'string' ? reset : undefined
  const hasButton =
    words === undefined ? Reader.flag(own, 'reset') !== false : words !== ''
  return hasButton ? [...controls, resetButton(words)] : controls
}

/** Reads the range, and checks it against the axes that zoom. */
function rangeOf(
  own: Reader.Reader,
  axis: 'xy' | Way,
  found: readonly Found[],
  axes: Axes,
): Range | undefined {
  const { range } = own.value
  if (range === undefined) return undefined
  if (Array.isArray(range)) {
    if (axis === 'xy')
      throw new Reader.FileError(
        'zoom.range',
        'expected an object with x and y',
      )
    return { [axis]: endsOf(range, 'zoom.range', axis, found, axes) }
  }
  const { place, value } = Reader.open(range, 'zoom.range', 'x y')
  const ways = (['x', 'y'] as const).filter((way) => value[way] !== undefined)
  return Object.fromEntries(
    ways.map((way) => {
      if (!axis.includes(way))
        throw new Reader.FileError(place(way), `the ${way} axis does not zoom`)
      return [way, endsOf(value[way], place(way), way, found, axes)]
    }),
  )
}

/** Reads two ends of an axis. A name, a date, and a number must suit the axis. */
function endsOf(
  ends: unknown,
  path: string,
  way: Way,
  found: readonly Found[],
  axes: Axes,
): readonly [Bound, Bound] {
  if (!Array.isArray(ends)) throw new Reader.FileError(path, 'expected a list')
  if (ends.length !== 2) throw new Reader.FileError(path, 'expected two ends')
  const main = found.find(({ kind }) => kind.isSeries) ?? found[0]!
  const { scale } = axes[main.axis[way] as Way] ?? {}
  const holds = (name: string) =>
    found
      .filter((mark) => mark.axis[way] === main.axis[way])
      .some((mark) =>
        mark[way].some((channel) =>
          typeof channel === 'object'
            ? channel.value === name
            : mark.data.some((row) => Numbers.text(row[channel]) === name),
        ),
      )
  const read = (end: unknown): Bound => {
    if (typeof end === 'number') return Math.abs(end) <= 1e100 ? end : null
    if (end === null) return end
    if (typeof end !== 'string')
      throw new Reader.FileError(
        path,
        'expected a name, a number, a date, or null',
      )
    Reader.checkLength(path, end)
    if (
      scale === band
        ? holds(end)
        : scale === time && Dates.parse(end) !== undefined
    )
      return end
    const wanted =
      scale === band ? 'name on this axis' : scale === time ? 'date' : 'number'
    throw new Reader.FileError('zoom.range', `'${end}' is not a ${wanted}`)
  }
  return [read(ends[0]), read(ends[1])]
}
