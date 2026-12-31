/** @module A legend for a pie without labels. */
import type { Legend } from './internal/types.js'
import { tint } from './tint.js'

/**
 * Shows a legend only when a pie has no labels, such as `unlabeled(legend())`. A pie that is too
 * narrow for its labels then has names. `other` colors the slices of a pie with labels.
 */
export function unlabeled(legend: Legend, other: Legend = tint): Legend {
  return (scene) => (scene.disc?.isUnnamed ? legend : other)(scene)
}
