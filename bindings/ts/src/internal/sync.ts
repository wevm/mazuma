/**
 * Links the charts of a group. A chart sends its active position and its range to the document, and
 * the other charts of the group follow. A chart that follows sends nothing, so no loop can start.
 * @module
 */
import type { Zoomed } from './client.js'
import type { Data } from './data.js'
import type { Page } from './page.js'
import type { Active } from './pointed.js'
import { nearest } from './target.js'

/** One end of a range: its value, its share of the axis, and its name on a category axis. */
type End = { readonly name?: string | undefined; readonly share: number; readonly value: number }

type Message = {
  readonly active?: { readonly row: number; readonly title: string; readonly value: number } | null
  readonly from: Page
  readonly group: string
  readonly isMoving?: boolean
  readonly ranges?: Readonly<Record<string, readonly [End, End]>>
}

/** The name of the event on the document. */
const event = 'sanguine:sync'

/** Returns a position as a number. A name can be a date or a number. */
const toNumber = (text: string) => {
  const number = Number(text)
  return text.trim() && Number.isFinite(number) ? number : Date.parse(text)
}

/** Returns the stop that belongs to the position of another chart, or `null`. */
function find(data: Data, active: Message['active']): number | null {
  const { sync, stops } = data
  if (!active || !stops[0]) return null
  const { at, distance = Number.POSITIVE_INFINITY, match } = sync!
  const { row, title, value } = active
  const names = baseNames(data)
  let found = -1
  if (match === 'index')
    found = stops.findIndex((stop) => stop[4].some((reading) => reading[3] === row))
  if (match === 'value')
    found = names ? stops.findIndex((stop) => stop[2] === title) : at.indexOf(value)
  if (match === 'nearest') {
    const own = stops.map((stop, i) => (names ? toNumber(stop[2]) : at[i]!))
    const place = nearest(own, (other) => Math.abs(other - value))
    if (Math.abs(own[place]! - value) <= distance) found = place
  }
  return found < 0 ? null : found
}

/** Returns the names of the base axis, or nothing for an axis of numbers. */
function baseNames(data: Data): readonly string[] | undefined {
  return data.axes.find(({ name }) => name[0] === (data.level ? 'x' : 'y'))?.names
}

/** Describes the ranges of a chart for the others. */
function describe(data: Data, zoomed: Zoomed): NonNullable<Message['ranges']> {
  const parts = data.zoom!.axes.map(([at, first, last]) => {
    const { name, names } = data.axes[at]!
    const key = name[0] as 'x' | 'y'
    const ends = zoomed[key]?.map((value) => ({
      name: names?.[Math.round(value)],
      share: (value - first) / (last - first || 1),
      value,
    }))
    return [key, ends]
  })
  return Object.fromEntries(parts)
}

/** Returns the ranges of another chart in units of this one. */
function translate(data: Data, ranges: NonNullable<Message['ranges']>): Record<string, unknown> {
  const { match } = data.sync!
  const parts = data.zoom!.axes.flatMap(([at, first, last]) => {
    const { name, names } = data.axes[at]!
    const ends = ranges[name[0]!]?.map((end) => {
      if (match === 'index')
        return names && end.name !== undefined ? end.value : first + end.share * (last - first)
      if (!names) return end.name === undefined ? end.value : toNumber(end.name)
      const place = end.name === undefined ? -1 : names.indexOf(end.name)
      // A share of a name stays, so the charts move together between two names.
      if (place >= 0) return place + end.value - Math.round(end.value)
      const value = end.name === undefined ? end.value : toNumber(end.name)
      if (match === 'value') return Number.NaN
      return nearest(names, (own) => Math.abs(toNumber(own) - value))
    })
    // An end that this chart does not know leaves its range alone.
    return ends && !ends.some(Number.isNaN) ? [[name[0], ends]] : []
  })
  return Object.fromEntries(parts)
}

/** Starts the link of a chart. */
export function start(page: Page): void {
  const client = page.client!
  const { destroy } = client
  const { onHover } = page.options
  const listeners = new AbortController()
  let isFollowing = false

  const send = (message: Pick<Message, 'active' | 'isMoving' | 'ranges'>) => {
    const { sync } = client.data()
    if (isFollowing || !sync) return
    const detail: Message = { ...message, from: page, group: sync.group }
    document.dispatchEvent(new CustomEvent(event, { detail }))
  }
  page.options.onHover = (active: Active | null) => {
    onHover?.(active)
    const data = client.data()
    if (!active) return send({ active })
    const { index, item, title } = active
    const value = baseNames(data) ? toNumber(title) : data.sync!.at[index]!
    send({ active: { row: item.row, title, value } })
  }
  page.link = (zoomed) => {
    const { isMoving } = zoomed
    send({ isMoving, ranges: describe(client.data(), zoomed) })
  }

  const receive = ({ detail }: CustomEvent<Message>) => {
    const data = client.data()
    const { active, from, group, isMoving = false, ranges } = detail
    if (from === page || page.isGone || group !== data.sync?.group) return
    isFollowing = true
    try {
      if (active !== undefined) client.select(find(data, active))
      if (ranges && data.zoom) page.follow?.(translate(data, ranges), isMoving)
    } finally {
      isFollowing = false
    }
  }
  document.addEventListener(event, receive as EventListener, listeners)
  Object.assign(client, {
    destroy() {
      destroy()
      listeners.abort()
    },
  })
}
