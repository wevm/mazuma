/** @module A tooltip that shows every value at a position. The whole chart is one target. */
import { bandCursor, type Cursor, lineCursor } from './cursors.js'
import * as Numbers from './internal/numbers.js'
import { nearest } from './internal/pointer.js'
import * as Stops from './internal/stops.js'
import * as Track from './internal/track.js'
import type { Reading, Scene, Stop } from './internal/types.js'
import type { Mode } from './mode.js'

/** Returns how far a value is from a place. The base axis counts first for a box. */
export function distance(
  reading: Pick<Reading, 'box' | 'x' | 'y'>,
  left: number,
  top: number,
  isLevel?: boolean,
): number {
  const { box, x, y } = reading
  if (!box) return Math.hypot(x - left, y - top)
  const across = Math.max(box[0] - left, left - box[0] - box[2], 0)
  const down = Math.max(box[1] - top, top - box[1] - box[3], 0)
  return isLevel ? across + down * 1e4 : across * 1e4 + down
}

/** Returns the usual sign of a chart. A rule would cut a bar in two, so a band marks it. */
function signOf(scene: Scene, stops: readonly Stop[]): Cursor | undefined {
  const { isLevel, sources } = scene
  const hasLines = !Stops.isVeiled(scene)
  if (hasLines && sources.some(Stops.hasBars)) return bandCursor
  // Bars show their position alone, but a single value above the plot needs a line to its bar.
  const isSingle = !isLevel && stops.every(({ count }) => count! < 2)
  return hasLines || isSingle ? lineCursor : undefined
}

export const shared: Mode = {
  aim(
    {
      stage: {
        scene: { isLevel },
      },
      stops,
    },
    [x, y],
  ) {
    const at = nearest(stops, (stop) =>
      Math.abs(isLevel ? stop.y - y : stop.x - x),
    )
    const { readings } = stops[at]?.read() ?? { readings: [] }
    return [
      at,
      readings[1] && nearest(readings, (own) => distance(own, x, y, isLevel)),
    ]
  },
  isShared: true,
  place({ isCallout, stage: { root, scene }, surface }, { x, y }, readings) {
    const {
      isLevel,
      plot: [left, top, across, down],
    } = scene
    const { offsetHeight: high, offsetWidth: wide } = surface
    const edge = root.clientWidth - wide
    const right = isLevel ? Math.max(...readings.map((own) => own.x)) : x
    const upper = isLevel ? y : Math.min(...readings.map((own) => own.y))
    if (isCallout)
      return [
        right,
        upper,
        Numbers.clamp(right - wide / 2, 0, edge),
        top - high - 8,
      ]

    // A label can lie right after a level bar. The panel then covers all of it, and not a part.
    const half = isLevel ? 4 : 12 + Track.bandOf(Stops.baseOf(scene, {})!) * 0.4
    const away = Stops.isVeiled(scene) ? half : 12
    const isRight = isLevel || x < left + across / 2
    const low = Math.max(top, top + down - high)
    return [
      right,
      upper,
      Numbers.clamp(right + (isRight ? away : -away - wide), 0, edge),
      Numbers.clamp(isLevel ? upper - high / 2 : upper - 12, top, low),
    ]
  },
  signOf,
  stops: Stops.stopsOf,
}
