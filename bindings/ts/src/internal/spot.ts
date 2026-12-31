/**
 * Points at one mark at a time, such as a dot or a cell. A page loads this module with its first
 * chart that needs it, so bars and lines do not carry it.
 * @module
 */
import { clamp } from './dom.js'
import type { Position } from './place.js'
import { findRoom, findShapes, neighbor } from './room.js'
import { type Stage, stop, type Way } from './stage.js'
import { distance, nearest, type Target, toDrawing } from './target.js'

export { paint } from './place.js'

/** Loads what a chart without straight axes adds. */
export const loadRound = (): Promise<Way> => import('./round.js')

/**
 * The whole chart is one target: the nearest mark answers a pointer at any place. When marks
 * overlap below the pointer, the one on top answers, because a reader sees it there.
 */
export function fromPoint(stage: Stage, event: MouseEvent): Target {
  const [x, y] = toDrawing(stage, event)
  for (const shape of findShapes(stage, event.clientX, event.clientY)) {
    const at = stage.data.stops.findIndex((s) => s[4][0]![6] === shape)
    if (shape && at >= 0) return [at, null]
  }
  return [nearest(stage.data.stops, (s) => distance(stage, s[4][0]!, x, y)), null]
}

/** Returns where a key leads, or `undefined` for another key. */
export function fromKey(stage: Stage, key: string): Target | undefined {
  const { at, data } = stage
  const last = data.stops.length - 1
  const step = (more: string, less: string) => (key === more ? 1 : key === less ? -1 : 0)
  const dx = step('ArrowRight', 'ArrowLeft')
  const dy = step('ArrowDown', 'ArrowUp')
  const page = step('PageDown', 'PageUp')
  const edge = step('End', 'Home')
  if (!dx && !dy && !page && !edge) return undefined
  if (edge) return [edge > 0 ? last : 0, null]
  if (at === null) return [0, null]
  return [page ? clamp(at + page, 0, last) : neighbor(stage, dx, dy), null]
}

/** Returns the goal for the active mark. */
export function find(stage: Stage): Position {
  const { plot } = stage.data
  const [x, y] = stop(stage)
  return [x, y, ...findRoom(stage, x < plot[0] + plot[2] / 2)]
}
