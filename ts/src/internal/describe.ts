/** @module The words for a reader who does not see the chart. */
import type * as Scene from '../Scene.js'
import * as Numbers from './numbers.js'
import { entriesOf } from './scene.js'

/**
 * Returns one sentence that says what the chart holds. `named` holds the values
 * whose positions the first axis names.
 */
export function describe(scene: Scene.Scene, named = entriesOf(scene)): string {
  const { kind = 'Chart', series, sources, title } = scene
  const subject = title ? title + ', ' + kind.toLowerCase() : kind
  const source = sources.find(([, , entries]) => entries[0])
  if (!source) return `${subject} ${scene.items ?? 'without data'}`
  const [base, { format = Numbers.plain }] = source
  const values = entriesOf(scene).map((entry) => entry.value)
  return (
    `${subject} with ${series.length} series, ` +
    // The source has an entry, so the list has a first and a last one.
    `${base.scale.name(base, named[0]!.at)} to ` +
    `${base.scale.name(base, named.at(-1)!.at)}, ` +
    `values from ${format(values.reduce((a, b) => Math.min(a, b)))} ` +
    `to ${format(values.reduce((a, b) => Math.max(a, b)))}`
  )
}
