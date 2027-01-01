/** @module A shade of a color between the card and the color itself. */
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { mix } from './paint.js'

/**
 * Returns a shade of a series, from 0 to 1. The palest one stays visible, and
 * each of them is solid.
 */
export function shadeOf(
  scene: Scene.Scene,
  series: number,
  shade: number,
): Theme.Paint {
  const {
    theme: { background, label },
  } = scene
  const { fill = label } = scene.series[series] ?? {}
  const [day, night] = background
  const [light, dark] = fill
  const share = 0.12 + shade * 0.88
  return [mix(day, light, share), mix(night, dark, share)]
}
