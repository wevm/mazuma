/**
 * Tells an application about the events of a chart, and what each of them points at. A page loads
 * this module with its first chart that has a function for an event.
 * @module
 */
import type { Data } from './data.js'
import * as Page from './page.js'
import type { Handlers, Pointed } from './pointed.js'
import { findShapes } from './room.js'

type Point = readonly [x: number, y: number]

/** Returns the places in the window that an event has. */
function listPoints(event: Event): readonly Point[] {
  // Firefox on a computer without a touch screen has no `TouchEvent`.
  const { touches } = event as Partial<TouchEvent>
  if (touches) return [...touches].map(({ clientX, clientY }) => [clientX, clientY])
  return event instanceof MouseEvent ? [[event.clientX, event.clientY]] : []
}

/** Returns what a shape of the picture shows, or `null` for a part of the frame. */
export function findMark({ parts, series }: Data, place: number): Pointed['mark'] {
  const run = parts?.find(([first, count]) => place >= first && place < first + count)
  if (!run) return null
  const [first, , index, own, row] = run
  const name = series[own]?.[0] ?? ''
  return { index, name, row: row < 0 ? null : row + place - first, series: own }
}

function describe(page: Page.Page, root: HTMLElement, event: Event): Pointed {
  const client = page.client!
  const box = root.getBoundingClientRect()
  // CSS can enlarge the element.
  const k = root.clientWidth / box.width || 1
  const places = listPoints(event)
  const shapes = places[0] ? findShapes(client.state, ...places[0]) : []
  const data = client.data()
  const points = places.map(([x, y]): Point => [(x - box.left) * k, (y - box.top) * k])
  return {
    active: client.active(),
    mark: shapes.map((place) => findMark(data, place)).find(Boolean) ?? null,
    point: points[0] ?? null,
    points,
  }
}

/** Starts to listen. The element of a chart stays, so new data needs no other listeners. */
export function start(page: Page.Page): void {
  const root = Page.find(page.host)!
  const client = page.client!
  const { destroy } = client
  const listeners = new AbortController()
  // A chart whose tooltip opens on a click ends the event that a pointer leaves with.
  const capture = !!client.data().reach?.click
  for (const name of Object.keys(page.options.on!) as (keyof Handlers)[]) {
    const run = (event: Event) =>
      page.options.on![name]?.(describe(page, root, event), event as never)
    const options = { capture: capture && name === 'pointerleave', signal: listeners.signal }
    root.addEventListener(name, run, options)
  }
  Object.assign(client, {
    destroy() {
      destroy()
      listeners.abort()
    },
  })
}
