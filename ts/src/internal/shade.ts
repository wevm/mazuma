/** @module A shade of a color between the card and the color itself. */
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { mix } from './paint.js'

/**
 * Returns a shade from 0 to 1. The palest one stays visible, and each of them
 * is solid.
 */
export function shadeOf(
  scene: Scene.Scene,
  own: number,
  shade: number,
): Theme.Paint {
  const {
    series,
    theme: { background },
  } = scene
  return [0, 1].map((at) =>
    mix(
      background[at] as string,
      series[own]!.fill[at] as string,
      0.12 + shade * 0.88,
    ),
  ) as unknown as Theme.Paint
}
