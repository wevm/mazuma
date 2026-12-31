/** @module The values of a chart with polar axes, for a reader who points at them. */
import type { Stage } from '../chart.js'
import type { Point } from '../curve.js'
import * as Numbers from './numbers.js'
import { placesOf } from './places.js'
import { runLate } from './scene.js'
import type { Entry, Reading, Round, Scene, Source, Stop } from './types.js'

/** Lets a reader point at every value of the nearest angle, or of the nearest radius. */
export function answer(scene: Scene): void {
  if (scene.round) return
  const { disc, sources } = scene
  const { bars, center = [0, 0, 0], isSingle, wheel } = disc!
  const base = sources[0]![0]
  const aim = isSingle ? 'shape' : base === wheel!.angle ? 'angle' : 'radius'
  const round: Round = {
    aim,
    center,
    hasRule: aim === 'angle' && !bars,
    hasVeil: !!bars,
    isChain: true,
    isShared: !isSingle,
    stops: [],
  }
  scene.round = round
  runLate(scene, () => {
    // The values of one position answer together, unless a reader points at each of them.
    const groups = new Map<unknown, Value[]>()
    for (const source of sources)
      for (const value of valuesOf(scene, source)) {
        const key = isSingle ? value : value.entry.at
        groups.set(key, [...(groups.get(key) ?? []), value])
      }
    const stops = [...groups.values()].map((group): Stop => {
      const [
        {
          entry: { at, box },
          format,
          stack,
        },
      ] = group as [Value]
      const isStack =
        !!group[1] && !!stack && group.every((own) => own.stack === stack)
      const sum = () =>
        group.reduce((sum, { entry: { value } }) => sum + value, 0)
      const read = () => ({
        readings: group.map((own) => own.read()),
        title: base.scale.name(base, at),
        total: isStack ? format(sum()) : undefined,
      })
      return { at, read, x: box![0], y: box![1] }
    })
    // The plain panel stays on the right, because a position has no place from left to right.
    Object.assign(scene, { find, isLevel: true, round: { ...round, stops } })
  })
}

/** A value with its words. */
type Value = {
  readonly entry: Entry
  /** Writes a sum of values. */
  readonly format: Numbers.Format
  readonly read: () => Reading
  /** The name of its stack. */
  readonly stack: string | undefined
}

/** Returns the values of a mark. They share their decimals. */
function valuesOf(scene: Scene, source: Source): readonly Value[] {
  const [
    base,
    { format: usual, scale, share },
    entries,
    ,
    ,
    data = scene.data,
    every = entries,
  ] = source
  // The labels of a stack in percent are shares, and a reader sees the values of the data.
  const format =
    scene.disc!.formats.get(source) ?? (share || scale.unit ? undefined : usual)
  const names = [...base.slots.keys()]
  let places: number | undefined
  return entries.map((entry) => {
    const {
      box,
      dot,
      from,
      isRange,
      row,
      series,
      shape = dot,
      slot,
      stack,
      to,
      value,
    } = entry
    const read = () => {
      places ??= every.reduce(
        (most, { value }) => Math.max(most, placesOf(value || 0)),
        0,
      )
      const write = (value: number) => (format ?? Numbers.fixed)(value, places!)
      return {
        line: shape ? undefined : 0,
        row: data.indexOf(row),
        series,
        shape,
        text: isRange ? `${write(from)} to ${write(to)}` : write(value),
        value: isRange ? to : value,
        x: box![0],
        y: box![1],
      }
    }
    return {
      entry,
      format: format ?? Numbers.plain,
      read,
      stack: isRange ? undefined : (stack ?? names[slot!]),
    }
  })
}

/** Returns the position with the nearest angle, or with the nearest radius. */
function find(stage: Stage, x: number, y: number): number {
  const { positions, scene } = stage
  const {
    aim,
    center: [left, top],
    stops,
  } = scene.round!
  const seen = ([x, y]: Point) =>
    [x - left, y - top, Math.hypot(x - left, y - top) || 1] as const
  const [dx, dy, size] = seen([x, y])
  const far = (stop: { readonly x: number; readonly y: number }) => {
    const [sx, sy, length] = seen([stop.x, stop.y])
    if (aim === 'shape') return Math.hypot(sx - dx, sy - dy)
    // The angle with the largest cosine is the nearest one.
    return aim === 'radius'
      ? Math.abs(length - size)
      : -(dx * sx + dy * sy) / length
  }
  const near = stops.reduce((near, stop) =>
    far(stop) < far(near) ? stop : near,
  )
  return positions.indexOf(near.at)
}
