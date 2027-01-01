/** @module The values behind a shape of the picture. */
import type * as Scene from '../Scene.js'
import { entriesOf } from './scene.js'

/**
 * Returns the values that a shape shows. `at` is its place in the picture, from
 * 1. A line shows many values, and a part of the frame shows none.
 */
export function ownersOf(
  scene: Scene.Scene,
  at: number,
): readonly Scene.Entry[] {
  return (
    scene.shapes[at - 1]?.[4] ??
    entriesOf(scene).filter(({ shape }) => shape === at)
  )
}
