/**
 * @module The values of a chart with polar axes, for a reader who points at
 * them.
 */
import type * as Chart from '../Chart.js'
import type * as Format from '../Format.js'
import type * as Scene from '../Scene.js'
import * as Numbers from './numbers.js'
import { placesOf } from './places.js'
import { runLate } from './scene.js'

/**
 * Lets a reader point at every value of the nearest angle, or of the nearest
 * radius.
 */
export function answer(scene: Scene.Scene): void {
  const { disc, sources } = scene
  const [first] = sources
  if (scene.round || !disc || !first) return
  const { bars, center = [0, 0, 0], isSingle, wheel } = disc
  const [base] = first
  const shared = base === wheel?.angle ? 'angle' : 'radius'
  const aim = isSingle ? 'shape' : shared
  const round: Scene.Round = {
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
    // The values of one position answer together, unless a reader points at
    // each of them.
    const groups = new Map<unknown, [Value, ...Value[]]>()
    for (const source of sources)
      for (const value of valuesOf(scene, source)) {
        const key = isSingle ? value : value.entry.at
        if (!groups.get(key)?.push(value)) groups.set(key, [value])
      }
    const stops = [...groups.values()].map((group): Scene.Stop => {
      const [
        {
          entry: { at, box: [x, y] = [0, 0] },
          format,
          stack,
        },
      ] = group
      const isStack =
        !!group[1] && !!stack && group.every((own) => own.stack === stack)
      const sum = () =>
        group.reduce((sum, { entry: { value } }) => sum + value, 0)
      const read = () => ({
        readings: group.map((own) => own.read()),
        title: base.scale.name(base, at),
        total: isStack ? format(sum()) : undefined,
      })
      return { at, read, x, y }
    })
    // The plain panel stays on the right, because a position has no place from
    // left to right.
    Object.assign(scene, { find, isLevel: true, round: { ...round, stops } })
  })
}

/** A value with its words. */
type Value = {
  readonly entry: Scene.Entry
  /** Writes a sum of values. */
  readonly format: Format.Format
  readonly read: () => Scene.Reading
  /** The name of its stack. */
  readonly stack: string | undefined
}

/** Returns the values of a mark. They share their decimals. */
function valuesOf(scene: Scene.Scene, source: Scene.Source): readonly Value[] {
  const [
    base,
    { format: usual, scale, share },
    entries,
    ,
    ,
    data = scene.data,
    every = entries,
  ] = source
  // The labels of a stack in percent are shares, and a reader sees the values
  // of the data.
  const format =
    scene.disc?.formats.get(source) ?? (share || scale.unit ? undefined : usual)
  const names = [...base.slots.keys()]
  let places: number | undefined
  return entries.map((entry) => {
    const {
      box: [x, y] = [0, 0],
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
      const write = (value: number) =>
        (format ?? Numbers.fixed)(value, places ?? 0)
      return {
        line: shape ? undefined : 0,
        row: data.indexOf(row),
        series,
        shape,
        text: isRange ? `${write(from)} to ${write(to)}` : write(value),
        value: isRange ? to : value,
        x,
        y,
      }
    }
    return {
      entry,
      format: format ?? Numbers.plain,
      read,
      stack: isRange ? undefined : (stack ?? names[slot ?? -1]),
    }
  })
}

/** Returns the position with the nearest angle, or with the nearest radius. */
function find(stage: Chart.Stage, x: number, y: number): number {
  const { positions, scene } = stage
  const { round } = scene
  if (!round?.stops.length) return -1
  const {
    aim,
    center: [left, top],
    stops,
  } = round
  const seen = (x: number, y: number) =>
    [x - left, y - top, Math.hypot(x - left, y - top) || 1] as const
  const [dx, dy, size] = seen(x, y)
  const far = ({ x, y }: Scene.Stop) => {
    const [sx, sy, length] = seen(x, y)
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
