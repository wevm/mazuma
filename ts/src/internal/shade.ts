/** @module A shade of a color between the card and the color itself. */
import { mix } from './paint.js'
import type { Paint, Scene } from './types.js'

/** Returns a shade from 0 to 1. The palest one stays visible, and each of them is solid. */
export function shadeOf(scene: Scene, own: number, shade: number): Paint {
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
  ) as unknown as Paint
}
