// Compares what a reader can point at. The core writes it as JSON beside the picture of a page.

import { ChartError, render } from '@wevm/sanguine'
import { place } from '#sanguine/internal/layout'
import * as Numbers from '#sanguine/internal/numbers'
import * as Stops from '#sanguine/internal/stops'
import * as Track from '#sanguine/internal/track'
import {
  around, bandCursor, byName, byValue, follow, fromJson, lineCursor, number, shared, single,
} from '../typescript.js'
import { refused } from './oracle.js'
import type { Json } from './values.js'

const px = (value: number) => Number(Numbers.px(value))

/** The core writes the value for an application with 12 decimals, and rounds its last digits. */
const isNear = (a: number, b: number) => Math.abs(a - b) <= 1e-12 + Math.abs(a) * 1e-12

/** Reads the data of the client from a page. */
function readBlood(chart: Json) {
  const html = render(chart as never, { as: 'html' })
  const [, json] = html.match(/<script type="application\/json">(.*?)<\/script>/s)!
  const data = JSON.parse(json!)
  const shapes = html.split('</script>')[0]!.split('<svg ')[1]!.split('\n').slice(1)
  // A title, a style, and the paint servers precede the card.
  const lead = shapes.findIndex((line) => line.startsWith('<rect '))
  const [, veil] = html.match(/class="sg-veil" d="([^"]*)"/)!
  const read = ([series, text, value, row, x, y, at, name]: never[]) => ({
    at: Math.sign(at!) * Math.max(Math.abs(at!) - lead + 1, 0), name, row, series, text, value, x,
    y,
  })
  const stops = data.stops?.map(([x, y, title, total, readings]: never[]) => ({
    readings: (readings as unknown as never[][]).map(read), title, total, x, y,
  }))
  const { aim, center = [], chain, rings } = data.round ?? {}
  return {
    band: data.band,
    circle: aim && { aim, center, isChain: !!chain, isVeiled: !!data.veil, rings },
    cursor: data.cursor, isShared: !!data.shared, stops: stops ?? [], veil: data.round ? '' : veil,
  }
}

const nameOf = (sign: unknown) =>
  sign === bandCursor ? 'band' : sign === lineCursor ? 'rule' : 'none'

/** Returns whether a tooltip reads a mark. */
const isRead = ({ type, x, x1, x2, y, y1, y2 }: Json) =>
  type !== 'rule' && type !== 'text' &&
  [x, x1, x2, y, y1, y2].flat().some((channel) => typeof channel === 'string')

function readTypescript(chart: Json, isShared: boolean) {
  const own = fromJson(chart)
  const scene = place(own, own.width ?? 640)
  const { shapes, sources } = scene
  const { axis, cursor, order } = (chart['tooltip'] ?? {}) as {
    readonly axis?: string
    readonly cursor?: string | false
    readonly order?: string
  }
  const { round } = scene
  const marks = (chart['marks'] as readonly Json[]).filter(isRead)
  const mode = round ? around : isShared ? shared : single
  const stops = mode.stops(scene, {
    formats: marks.map(({ format }) =>
      format === undefined ? undefined : number(format as string),
    ),
    join: axis === undefined ? undefined : follow(axis),
    order: order && (order === 'name' ? byName : byValue),
  } as never)
  // The servers of a page lie among the shapes.
  const toPlace = (at = 0) =>
    at && at - shapes.slice(0, at).filter(([name]) => name === 'defs').length
  const [x, y, width, height] = Stops.veilOf(scene)
  const right = px(x! + width!)
  const veil = `M${px(x!)} ${px(y!)}H${right}V${px(y! + height!)}H${px(x!)}`
  const sign = round
    ? round.hasRule ? 'rule' : 'none' : nameOf(isShared && shared.signOf!(scene, stops))
  return {
    band: round ? 0 : px(Track.bandOf(axis ? scene.tracks[axis]! : Stops.baseOf(scene, {})!)),
    circle: round && {
      aim: round.aim, center: round.center.map(px), isChain: !!round.isChain,
      isVeiled: !!round.hasVeil, rings: round.rings,
    },
    cursor: cursor === false ? 'none' : cursor ?? sign,
    stops: stops.map((stop) => {
      const { readings, title, total = '' } = stop.read()
      return {
        readings: readings.map(({ line, name, row, series, shape, text, value, x, y }) => ({
          at: line ? -toPlace(line) : toPlace(shape), name, row, series, text, value, x: px(x),
          y: px(y),
        })),
        title, total, x: px(stop.x), y: px(stop.y),
      }
    }),
    veil: !round && Stops.isVeiled(scene) ? veil : '',
  }
}

/** Returns the first difference, `null`, or `undefined` for a chart that the core refuses. */
export function compare(chart: Json): string | null | undefined {
  let blood: ReturnType<typeof readBlood>
  try {
    blood = readBlood(chart)
  } catch (error) {
    if (error instanceof ChartError && refused.test(error.message)) return undefined
    throw error
  }
  if (!blood.stops[0]) return undefined
  const typescript = readTypescript(chart, blood.isShared)
  const [circle, own] = [blood, typescript].map((side) => JSON.stringify(side.circle))
  if (circle !== own) return `circle
  Blood:      ${circle}
  TypeScript: ${own}`
  for (const key of ['cursor', 'band', 'veil'] as const)
    // Only the sign `band` needs the width of a position.
    if ((key !== 'band' || blood.cursor === key) && blood[key] !== typescript[key])
      return `${key}\n  Blood:      ${blood[key]}\n  TypeScript: ${typescript[key]}`
  for (const [i, stop] of typescript.stops.entries())
    for (const [k, reading] of stop.readings.entries()) {
      const { value } = blood.stops[i]?.readings[k] ?? {}
      if (value !== undefined && isNear(reading.value, value)) reading.value = value
    }
  const at = blood.stops.findIndex(
    (stop: unknown, i: number) => JSON.stringify(stop) !== JSON.stringify(typescript.stops[i]),
  )
  if (at < 0 && blood.stops.length === typescript.stops.length) return null
  const [a, b] = [blood, typescript].map(({ stops }) => JSON.stringify(stops[at]))
  return `stop ${at} of ${blood.stops.length}\n  Blood:      ${a}\n  TypeScript: ${b}`
}
