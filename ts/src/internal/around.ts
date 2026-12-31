/** @module The values of a chart with polar axes, for a reader who points at them. */
import type { Stage } from '../chart.js'
import type { Point } from '../curve.js'
import * as Numbers from './numbers.js'
import { runLate } from './scene.js'
import type { Entry, Round, Scene } from './types.js'

/** Lets a reader point at every value of the nearest angle, or of the nearest radius. */
export function answer(scene: Scene): void {
  if (scene.round) return
  const { disc, sources } = scene
  const { bars, center = [0, 0, 0], isSingle, wheel } = disc!
  const base = sources[0]![0]
  const aim = isSingle ? 'shape' : base === wheel!.angle ? 'angle' : 'radius'
  const round: Round = {
    aim, center, hasRule: aim === 'angle' && !bars, hasVeil: !!bars, isChain: true,
    isShared: !isSingle, stops: [],
  }
  scene.round = round
  runLate(scene, () => {
    // The values of one position answer together, unless a reader points at each of them.
    const groups = new Map<unknown, [entry: Entry, format: Numbers.Format][]>()
    for (const [, { format = Numbers.plain }, entries] of sources)
      for (const entry of entries) {
        const key = isSingle ? entry : entry.at
        groups.set(key, [...(groups.get(key) ?? []), [entry, format]])
      }
    const stops = [...groups.values()].map((group) => {
      const [{ at, box }] = group[0]!
      const read = () => ({
        readings: group.map(([entry, format]) => {
          const { box, from, isRange, row, series, shape, to, value } = entry
          return {
            line: shape ? undefined : 0, row: scene.data.indexOf(row), series, shape,
            text: isRange ? `${format(from)} to ${format(to)}` : format(value),
            value: isRange ? to : value, x: box![0], y: box![1],
          }
        }),
        title: base.scale.name(base, at),
      })
      return { at, read, x: box![0], y: box![1] }
    })
    // The plain panel stays on the right, because a position has no place from left to right.
    Object.assign(scene, { find, isLevel: true, round: { ...round, stops } })
  })
}

/** Returns the position with the nearest angle, or with the nearest radius. */
function find({ positions, scene }: Stage, x: number, y: number): number {
  const { aim, center: [left, top], stops } = scene.round!
  const seen = ([x, y]: Point) => [x - left, y - top, Math.hypot(x - left, y - top) || 1] as const
  const [dx, dy, size] = seen([x, y])
  const far = (stop: { readonly x: number; readonly y: number }) => {
    const [sx, sy, length] = seen([stop.x, stop.y])
    if (aim === 'shape') return Math.hypot(sx - dx, sy - dy)
    // The angle with the largest cosine is the nearest one.
    return aim === 'radius' ? Math.abs(length - size) : -(dx * sx + dy * sy) / length
  }
  const near = stops.reduce((near, stop) => (far(stop) < far(near) ? stop : near))
  return positions.indexOf(near.at)
}
