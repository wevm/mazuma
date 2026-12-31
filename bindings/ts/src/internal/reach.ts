/**
 * Changes how a chart answers a pointer and the keys: a click that opens the tooltip, marks that
 * answer alone, arrow keys that stay free, a fixed place, and values on several base axes. A page
 * loads this module with its first chart that has one of these options.
 * @module
 */
import type { State } from './client.js'
import { mark, set } from './dom.js'
import * as Page from './page.js'
import { findShapes } from './room.js'
import { readings, type Stage, scale, stop, type Way } from './stage.js'
import { type Target, toDrawing } from './target.js'

/** Returns whether a pointer is at a part of the chart that answers. */
function isInside(stage: Stage, event: MouseEvent): boolean {
  const { plot, reach, stops } = stage.data
  if (!reach || reach.target === 'card') return true
  const [x, y] = toDrawing(stage, event)
  const [left, top, width, height] = plot
  if (reach.target === 'plot')
    return x >= left && x <= left + width && y >= top && y <= top + height
  const shapes = findShapes(stage, event.clientX, event.clientY)
  return stops.some((own) => own[4].some((value) => shapes.includes(Math.abs(value[6]))))
}

/** Adds a point for each value on another base axis. It lies beside the cursor. */
function lift(stage: Stage): void {
  const { data, points } = stage
  const at = data.level ? 4 : 5
  const base = stop(stage)[data.level ? 0 : 1]
  for (const value of readings(stage)) {
    const series = data.series[value[0]]
    if (value[6] || !series || Math.abs(value[at] - base) < 0.05) continue
    mark(points, series[1], series[2])
    set(points.lastElementChild!, { transform: `translate(${value[4]},${value[5]})` })
  }
}

/** A way that this module changed already. A motion copies it, and the copy keeps its sign. */
type Own = Way & { readonly isReached?: boolean }

function change(way: Own | undefined): Own | undefined {
  if (!way || way.isReached) return way
  return {
    ...way,
    find(stage) {
      const goal = way.find(stage)
      const { place } = stage.data.reach ?? {}
      return place ? [...goal.slice(0, 2), ...place.map((value) => value * scale(stage))] : goal
    },
    fromKey(stage, key) {
      return stage.data.reach?.keys === 0 ? undefined : way.fromKey(stage, key)
    },
    fromPoint(stage, event): Target | null {
      const { at, data, row } = stage
      const now: Target | null = at === null ? null : [at, row]
      const isClick = !!data.reach?.click
      if (isClick && event.type !== 'pointerdown') return now
      const target = isInside(stage, event) ? way.fromPoint(stage, event) : null
      // A second click at the same place closes the tooltip.
      return isClick && target?.[0] === at && target?.[1] === row ? null : target
    },
    isReached: true,
    lift(stage) {
      way.lift?.(stage)
      if (!stage.data.round) lift(stage)
    },
  }
}

/** Changes each way that the client gets, also one that its module brings later. */
export function start(page: Page.Page): void {
  const client = page.client!
  const { destroy } = client
  const state: State = client.state
  let way = change(state.way)
  Object.defineProperty(state, 'way', {
    configurable: true,
    enumerable: true,
    get: () => way,
    set(next: Way | undefined) {
      way = change(next)
    },
  })
  const listeners = new AbortController()
  const leave = (event: Event) => {
    // The tooltip of a click stays when the pointer leaves the chart.
    if (client.data().reach?.click) event.stopImmediatePropagation()
  }
  const options = { capture: true, signal: listeners.signal }
  Page.find(page.host)!.addEventListener('pointerleave', leave, options)
  Object.assign(client, {
    destroy() {
      destroy()
      listeners.abort()
    },
  })
}
