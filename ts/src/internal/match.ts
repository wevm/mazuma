/** @module The names and the rows of the positions of a chart. */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import { entriesOf } from './scene.js'

/** Returns a name as a number. It can be a date. */
export function toNumber(text: string) {
  const number = Number(text)
  return text.trim() && Number.isFinite(number) ? number : Date.parse(text)
}

export function namesOf(track: Axis.Track): readonly string[] | undefined {
  const { names, scale } = track
  return scale.isBand ? [...names.keys()] : undefined
}

/** Returns the base axis with its names. */
export function baseOf(scene: Scene.Scene) {
  const {
    sources: [source],
  } = scene
  const [base] = source!
  return { base, names: namesOf(base) }
}

/** Returns the rows at a position. */
export function rowsOf(stage: Chart.Stage, index: number): readonly number[] {
  const { positions, scene, stops } = stage
  return (
    stops?.[index]?.read().readings.map(({ row }) => row) ??
    entriesOf(scene)
      .filter(({ at }) => at === positions[index])
      .map(({ row }) => scene.data.indexOf(row))
  )
}
