/** @module Marks that grow up beside marks that grow to the right. */
import type { Mark } from '../chart.js'
import { dataOf, ends } from '../internal/ends.js'
import * as Entries from '../internal/entries.js'
import * as Numbers from '../internal/numbers.js'
import { positionsOf, runLate } from '../internal/scene.js'
import { baseOf, isUpright } from '../internal/stops.js'
import type { Scale, Scene } from '../internal/types.js'
import { band } from '../scales/band.js'
import { linear } from '../scales/linear.js'
import type { Context, Found } from './registry.js'

/** Reads a mark, and turns one that grows across the direction of its chart. */
export function read(found: Found, context: Context): Mark {
  const { axis, isUpright, kind } = found
  const mark = kind.read(found, context)
  const isTurned = isUpright === context.isLevel
  if (!kind.isSeries || (isUpright && !isTurned)) return mark
  return (scene) => {
    // The axes have the order of their first use, and the level axis of a mark is the first one.
    for (const name of [axis.x, axis.y]) Entries.trackOf(scene, name, band)
    if (!isTurned) return mark(scene)
    const turn = <value>(run: () => value): value => {
      const { isLevel } = scene
      Object.assign(scene, { isLevel: !isLevel })
      const result = run()
      Object.assign(scene, { isLevel })
      return result
    }
    const before = scene.measures?.length ?? 0
    const draw = turn(() => mark(scene))
    const added = scene.measures?.splice(before) ?? []
    scene.measures?.push(...added.map((measure) => () => turn(measure)))
    return draw && ((...input) => turn(() => draw(...input)))
  }
}

/** Returns whether marks grow in both directions. */
export function areMixed(marks: readonly Found[], isLevel: boolean): boolean {
  return marks.some(
    ({ isUpright, kind, own }) =>
      isUpright === isLevel && (kind.isSeries || own.value['type'] === 'dot'),
  )
}

/**
 * Prepares the axes that measure the values of one mark, and hold the positions of another one. A
 * line needs space at the ends of its positions, and such an axis has none.
 */
export function settle(scene: Scene): () => void {
  const { sources } = scene
  for (const [, track] of sources) {
    track.pad = 0
    const { scale } = track
    const isShared = sources.some(([base]) => base === track)
    if (isShared && (scale.origin ?? scale) === linear)
      Object.assign(track, { scale: withYears(scale) })
  }
  // The first mark that a reader meets decides the direction in which a tooltip moves.
  runLate(scene, () => {
    Object.assign(scene, { isLevel: isUpright(scene, baseOf(scene, {})) })
  })
  return () => {}
}

/** An axis with years keeps its exact ends, also when it measures values. */
function withYears(scale: Scale): Scale {
  return {
    ...scale,
    fit(track, scene) {
      const positions = positionsOf(scene, track)
      const areYears = (values: readonly number[]) =>
        values.every((at) => at >= 1500 && at <= 2200) &&
        positions.every((at) => at % 1 === 0)
      if (!positions[0] || !areYears(dataOf(scene, track)))
        return scale.fit(track, scene)
      const [lo, hi] = (track.ends ?? ends)(scene, track)
      const [start, end] = track.domain ?? []
      track.domain = [start ?? lo, end ?? hi]
      scale.fit(track, scene)
      if (!track.format && areYears([track.lo, track.hi]))
        track.labels = track.labels.map(([, at]) => [Numbers.text(at), at])
    },
  }
}
