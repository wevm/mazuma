/** @module What a chart from a file does on a page. */
import * as Arrows from '../../Arrows.js'
import type * as Chart from '../../Chart.js'
import * as Cursor from '../../Cursor.js'
import * as Events from '../../Events.js'
import * as Join from '../../Join.js'
import * as Linked from '../../Linked.js'
import * as Match from '../../Match.js'
import * as Mode from '../../Mode.js'
import * as Names from '../../Names.js'
import * as Order from '../../Order.js'
import * as Panel from '../../Panel.js'
import type * as Scale from '../../Scale.js'
import * as Target from '../../Target.js'
import * as Trigger from '../../Trigger.js'
import { formatOf, pixels } from './labels.js'
import * as Reader from './reader.js'
import type { Context, Found, Registration } from './registry.js'

/** Reads the panel, the keys, the group, and the events of a chart. */
export const tooltip: Registration = {
  chart: {
    keys: 'events sync tooltip',
    read(own, chart, context) {
      // A server needs this key, and a chart on a page knows its shapes.
      Reader.flag(own, 'events')
      const { legend } = own.value
      const { on, onClick, onHover, onLegend: run } = context.options
      const focus =
        typeof legend === 'object' &&
        !!Reader.flag(Reader.open(legend, 'legend', 'focus side'), 'focus')
      return {
        parts: [
          ...(chart.parts ?? []),
          ...open(own, chart, context),
          ...link(own),
          ...(focus || run ? [Names.create({ focus, run })] : []),
          ...(on || onClick || onHover
            ? [Events.create({ on, onClick, onHover })]
            : []),
        ],
      }
    },
  },
}

/** Reads the panel and its keys. */
function open(
  own: Reader.Reader,
  chart: Chart.Chart,
  context: Context,
): readonly Chart.Part[] {
  const { tooltip = true } = own.value
  if (tooltip === false) return []
  const inside = Reader.open(
    tooltip === true ? {} : tooltip,
    'tooltip',
    'active axis cursor keys mode order place target trigger',
  )
  const hasKeys = Reader.flag(inside, 'keys') ?? true
  const axis = Reader.text(inside, 'axis')
  if (
    axis !== undefined &&
    !context.found.some((mark) => isRead(mark) && baseOf(mark) === axis)
  )
    // A picture has no tooltip, so only a page reports the mistake.
    return [
      () => {
        throw new Reader.FileError({
          path: inside.place('axis'),
          reason: `'${axis}' is not the base axis of a mark`,
        })
      },
    ]
  const options = optionsOf(inside, chart, context)
  // A chart without straight axes has marks of its own, or an angle in place of
  // an axis.
  const isRound = !context.found[0] || own.value['coordinates'] !== undefined
  const usual = isRound ? { ...options, mode: Mode.around } : options
  return [Panel.create(usual), ...(hasKeys ? [Arrows.create()] : [])]
}

/**
 * Returns the options of the panel. The marks decide what the file leaves open.
 */
function optionsOf(
  own: Reader.Reader,
  chart: Chart.Chart,
  context: Context,
): Panel.create.Options {
  const { found } = context
  const all = found.filter(isRead)
  const { cursor } = own.value
  const axis = Reader.text(own, 'axis')
  const mode = Reader.choice(
    own,
    'mode',
    { mark: Mode.single, shared: Mode.shared },
    'expected mark or shared',
  )
  const usual = isSingle(all, chart) ? Mode.single : Mode.shared
  const signs = { band: Cursor.band, cross: Cursor.cross, rule: Cursor.line }
  const cursors = 'expected band, cross, rule, true, or false'
  if (
    cursor !== undefined &&
    typeof cursor !== 'boolean' &&
    typeof cursor !== 'string'
  )
    throw new Reader.FileError({ path: own.place('cursor'), reason: cursors })
  return {
    active: Reader.number(own, 'active', 0, 1e5),
    cursor:
      typeof cursor === 'boolean'
        ? cursor && undefined
        : Reader.choice(own, 'cursor', signs, cursors),
    formats: all.map(({ own }) => formatOf(own)),
    join: axis === undefined ? undefined : Join.follow(axis),
    // The values that follow one axis share its positions.
    mode: axis === undefined ? (mode ?? usual) : Mode.shared,
    order: Reader.choice(own, 'order', {
      name: Order.byName,
      value: Order.byValue,
    }),
    place: Reader.pair(own, 'place', -4096, 4096, pixels),
    target: Reader.choice(own, 'target', {
      card: undefined,
      mark: Target.onMark,
      plot: Target.inPlot,
    }),
    trigger: Reader.choice(own, 'trigger', {
      click: Trigger.click,
      hover: undefined,
    }),
  }
}

/** Returns the axis with the positions of a mark. */
function baseOf(mark: Found) {
  return mark.axis[mark.isUpright ? 'x' : 'y']
}

/**
 * Returns whether a tooltip reads a mark. A rule and a mark at a fixed place
 * explain the data.
 */
function isRead(found: Found): boolean {
  const {
    own: { value },
    x,
    y,
  } = found
  return (
    value['type'] !== 'rule' &&
    value['type'] !== 'text' &&
    [...x, ...y].some((channel) => typeof channel === 'string')
  )
}

/**
 * Returns whether the marks answer one by one, as cells do, and dots on two
 * axes with numbers.
 */
function isSingle(all: readonly Found[], chart: Chart.Chart): boolean {
  const { axes } = chart
  const [first] = all
  if (!first || first.kind.isSeries) return false
  if (first.own.value['type'] === 'cell') return true
  const { isBand, unit } =
    axes?.[baseOf(first) as 'x']?.scale ?? ({} as Scale.Scale)
  return !all.some(({ kind }) => kind.isSeries) && !isBand && !unit
}

/** Reads the group of a chart. */
function link(own: Reader.Reader): readonly Chart.Part[] {
  const { sync } = own.value
  if (sync === undefined) return []
  const absent = new Reader.FileError({
    path: 'sync',
    reason: 'expected the name of a group',
  })
  if (sync === '') throw absent
  if (typeof sync === 'string') return [Linked.create(sync)]
  const inside = Reader.open(sync, 'sync', 'group match max_distance')
  const group = Reader.text(inside, 'group')
  const most = Reader.number(inside, 'max_distance', 0, 1e100)
  if (most !== undefined && inside.value['match'] !== 'nearest')
    throw new Reader.FileError({
      path: inside.place('max_distance'),
      reason: 'only a match of nearest has a distance',
    })
  const match = Reader.choice(inside, 'match', {
    index: Match.byRow,
    nearest: Match.nearest(most),
    value: Match.byPosition,
  })
  if (!group) throw absent
  return [Linked.create(group, { match })]
}
