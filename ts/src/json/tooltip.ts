/** @module What a chart from a file does on a page. */
import { around } from '../around.js'
import { arrows } from '../arrows.js'
import type { Chart, Part } from '../chart.js'
import { bandCursor, crossCursor, lineCursor } from '../cursors.js'
import { events } from '../events.js'
import { follow } from '../follow.js'
import type { Scale } from '../internal/types.js'
import { byPosition, byRow, linked, nearest } from '../linked.js'
import { names } from '../names.js'
import { number } from '../number.js'
import { byName, byValue } from '../orders.js'
import { panel } from '../panel.js'
import { click, inPlot, onMark } from '../reach.js'
import { shared } from '../shared.js'
import { single } from '../single.js'
import * as Reader from './reader.js'
import type { Context, Found, Registration } from './registry.js'

export const tooltip: Registration = {
  chart: {
    keys: 'events sync tooltip',
    read(own, chart, context) {
      // A server needs this key, and a chart on a page knows its shapes.
      Reader.flag(own, 'events')
      const { legend } = own.value
      const { on, onClick, onHover, onLegend: run } = context.options
      const focus = typeof legend === 'object' &&
        !!Reader.flag(Reader.open(legend, 'legend', 'focus side'), 'focus')
      return {
        parts: [
          ...(chart.parts ?? []), ...open(own, chart, context), ...link(own),
          ...(focus || run ? [names({ focus, run })] : []),
          ...(on || onClick || onHover ? [events({ on, onClick, onHover })] : []),
        ],
      }
    },
  },
}

/** Reads the panel and its keys. */
function open(own: Reader.Reader, chart: Chart, context: Context): readonly Part[] {
  const { tooltip = true } = own.value
  if (tooltip === false) return []
  const inside = Reader.open(
    tooltip === true ? {} : tooltip, 'tooltip',
    'active axis cursor keys mode order place target trigger',
  )
  const hasKeys = Reader.flag(inside, 'keys') ?? true
  const options = optionsOf(inside, chart, context)
  // A chart without straight axes has marks of its own, or an angle in place of an axis.
  const isRound = !context.found[0] || own.value['coordinates'] !== undefined
  const usual = isRound ? { ...options, mode: around } : options
  return [panel(usual), ...(hasKeys ? [arrows()] : [])]
}

/** Returns the options of the panel. The marks decide what the file leaves open. */
function optionsOf(
  own: Reader.Reader, chart: Chart, { found }: Context,
): panel.Options {
  const all = found.filter(isRead)
  const { cursor, place } = own.value
  const axis = Reader.text(own, 'axis')
  const baseOf = (mark: Found) => mark.axis[mark.isUpright ? 'x' : 'y']
  if (axis !== undefined && !all.some((mark) => baseOf(mark) === axis))
    throw new Reader.FileError(own.place('axis'), `'${axis}' is not the base axis of a mark`)
  const mode = Reader.choice(own, 'mode', { mark: single, shared })
  const usual = isSingle(all, chart, baseOf) ? single : shared
  const signs = { band: bandCursor, cross: crossCursor, rule: lineCursor }
  return {
    active: Reader.number(own, 'active', 0, 1e6),
    cursor: typeof cursor === 'boolean'
      ? cursor && undefined
      : Reader.choice(own, 'cursor', signs),
    formats: all.map((mark) => {
      const format = Reader.text(mark.own, 'format')
      return format === undefined ? undefined : number(format)
    }),
    join: axis === undefined ? undefined : follow(axis),
    // The values that follow one axis share its positions.
    mode: axis === undefined ? mode ?? usual : shared,
    order: Reader.choice(own, 'order', { name: byName, value: byValue }),
    place: place === undefined ? undefined : Reader.pair(own, 'place', -4096, 4096),
    target: Reader.choice(own, 'target', { card: undefined, mark: onMark, plot: inPlot }),
    trigger: Reader.choice(own, 'trigger', { click, hover: undefined }),
  }
}

/** Returns whether a tooltip reads a mark. A rule and a mark at a fixed place explain the data. */
const isRead = ({ own: { value }, x, y }: Found): boolean =>
  value['type'] !== 'rule' && value['type'] !== 'text' &&
  [...x, ...y].some((channel) => typeof channel === 'string')

/** Returns whether the marks answer one by one, as cells do, and dots on two axes with numbers. */
function isSingle(
  all: readonly Found[], { axes }: Chart, baseOf: (mark: Found) => string,
): boolean {
  const [first] = all
  if (!first || first.kind.isSeries) return false
  if (first.own.value['type'] === 'cell') return true
  const { isBand, unit } = axes?.[baseOf(first) as 'x']?.scale ?? ({} as Scale)
  return !all.some(({ kind }) => kind.isSeries) && !isBand && !unit
}

/** Reads the group of a chart. */
function link(own: Reader.Reader): readonly Part[] {
  const { sync } = own.value
  if (sync === undefined) return []
  if (typeof sync === 'string') return [linked(sync)]
  const inside = Reader.open(sync, 'sync', 'group match max_distance')
  const group = Reader.text(inside, 'group')
  if (group === undefined) throw new Reader.FileError(inside.place('group'), 'expected a name')
  const most = Reader.number(inside, 'max_distance', 0, Number.MAX_VALUE)
  if (most !== undefined && inside.value['match'] !== 'nearest')
    throw new Reader.FileError(inside.place('max_distance'), "a distance needs 'nearest'")
  const match = Reader.choice(inside, 'match', {
    index: byRow, nearest: nearest(most), value: byPosition,
  })
  return [linked(group, { match })]
}
