/** @module Zoom in chart files. */
import * as Axes from '../../Axes.js'
import type * as Chart from '../../Chart.js'
import * as Controls from '../../Controls.js'
import * as Explore from '../../Explore.js'
import * as Scale from '../../Scale.js'
import * as Dates from '../dates.js'
import * as Numbers from '../numbers.js'
import * as Reader from './reader.js'
import type { Found, Registration } from './registry.js'

type Way = 'x' | 'y'

/** Reads the range of a chart, and what moves it. */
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
        throw new Reader.FileError({
          path: 'zoom.brush',
          reason: `a brush moves the x axis, and ${why}`,
        })
      const options = {
        axis,
        brush: hasBrush ? Axes.brush : undefined,
        range: rangeOf(own, axis, found, axes),
        refit: Reader.flag(own, 'refit'),
        snap: Reader.flag(own, 'snap'),
      }
      return {
        axes: Axes.zoom(options, axes),
        parts: [...parts, Explore.create(controlsOf(own), { onZoom })],
      }
    },
  },
}

/**
 * Returns the axis with the positions. Cells and dots between two axes with
 * numbers have none.
 */
function baseOf(found: readonly Found[], axes: Axes.Axes): 'xy' | Way {
  // Rules, words, and marks at a fixed place explain the data of the other
  // marks.
  const main = found.find(
    ({ kind: { isGrid, isSeries }, own, x, y }) =>
      (isGrid || isSeries || own.value['type'] === 'dot') &&
      [...x, ...y].some((channel) => typeof channel === 'string'),
  )
  if (!main || main.kind.isGrid) return 'xy'
  const way = main.isUpright ? 'x' : 'y'
  const { scale } = axes[main.axis[way] as Way] ?? {}
  const hasBase =
    found.some(({ kind }) => kind.isSeries) ||
    scale === Scale.band ||
    scale === Scale.time
  return hasBase ? way : 'xy'
}

/** Reads the gestures, and the words of the button. */
function controlsOf(own: Reader.Reader) {
  const isPan = Reader.name(own, 'drag', ['pan', 'select']) === 'pan'
  const gestures = {
    drag: isPan ? Controls.pan : Controls.drag,
    keys: Controls.shortcuts,
    pinch: Controls.pinch,
    wheel: Controls.wheel,
  }
  const { by = Object.keys(gestures), reset } = own.value
  const isKnown = (name: unknown) =>
    typeof name === 'string' && Object.hasOwn(gestures, name)
  if (!Array.isArray(by))
    throw new Reader.FileError({ path: 'zoom.by', reason: 'expected a list' })
  if (!by.every(isKnown))
    throw new Reader.FileError({
      path: 'zoom.by',
      reason: 'expected a list of: drag, keys, pinch, wheel',
    })
  const controls = [...new Set(by as (keyof typeof gestures)[])].map(
    (name) => gestures[name],
  )
  const words = typeof reset === 'string' ? reset : undefined
  const hasButton =
    words === undefined ? Reader.flag(own, 'reset') !== false : words !== ''
  return hasButton ? [...controls, Controls.resetButton(words)] : controls
}

/** Reads the range, and checks it against the axes that zoom. */
function rangeOf(
  own: Reader.Reader,
  axis: 'xy' | Way,
  found: readonly Found[],
  axes: Axes.Axes,
): Chart.Range | undefined {
  const { range } = own.value
  if (range === undefined) return undefined
  if (Array.isArray(range)) {
    if (axis === 'xy')
      throw new Reader.FileError({
        path: 'zoom.range',
        reason: 'expected an object with x and y',
      })
    return { [axis]: endsOf(range, 'zoom.range', axis, found, axes) }
  }
  const { place, value } = Reader.open(range, 'zoom.range', 'x y')
  const ways = (['x', 'y'] as const).filter((way) => value[way] !== undefined)
  return Object.fromEntries(
    ways.map((way) => {
      if (!axis.includes(way))
        throw new Reader.FileError({
          path: place(way),
          reason: `the ${way} axis does not zoom`,
        })
      return [way, endsOf(value[way], place(way), way, found, axes)]
    }),
  )
}

/**
 * Reads two ends of an axis. A name, a date, and a number must suit the axis.
 */
function endsOf(
  ends: unknown,
  path: string,
  way: Way,
  found: readonly Found[],
  axes: Axes.Axes,
): readonly [Chart.Bound, Chart.Bound] {
  if (!Array.isArray(ends))
    throw new Reader.FileError({ path, reason: 'expected a list' })
  if (ends.length !== 2)
    throw new Reader.FileError({ path, reason: 'expected two ends' })
  const main = found.find(({ kind }) => kind.isSeries) ?? found[0]
  const { scale } = axes[main?.axis[way] as Way] ?? {}
  const holds = (name: string) =>
    found
      .filter((mark) => mark.axis[way] === main?.axis[way])
      .some((mark) =>
        mark[way].some((channel) =>
          typeof channel === 'object'
            ? channel.value === name
            : mark.data.some((row) => Numbers.text(row[channel]) === name),
        ),
      )
  const read = (end: unknown): Chart.Bound => {
    if (typeof end === 'number') return Math.abs(end) <= 1e100 ? end : null
    if (end === null) return end
    if (typeof end !== 'string')
      throw new Reader.FileError({
        path,
        reason: 'expected a name, a number, a date, or null',
      })
    Reader.checkLength(path, end)
    const fail = (wanted: string) =>
      new Reader.FileError({
        path: 'zoom.range',
        reason: `'${end}' is not a ${wanted}`,
      })
    if (scale === Scale.band) {
      if (!holds(end)) throw fail('name on this axis')
    } else if (scale !== Scale.time) throw fail('number')
    else if (Dates.parse(end) === undefined) throw fail('date')
    return end
  }
  return [read(ends[0]), read(ends[1])]
}
