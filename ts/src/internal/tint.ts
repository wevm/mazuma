/** @module The colors past the end of the palette. */
import type * as Theme from '../Theme.js'
import { mix } from './paint.js'

/**
 * Returns the color at a place in the palette. After the last one, it repeats
 * in a pale tint.
 */
export function tintOf(theme: Theme.Theme, place: number): Theme.Paint {
  const { background, series: palette } = theme
  const paint = palette[place % palette.length]!
  const round = Math.min(Math.floor(place / palette.length), 3)
  if (!round) return paint
  const [, , ...opacities] = paint
  const [light, dark] = [0, 1].map((at) =>
    mix(background[at] as string, paint[at] as string, 1 - round * 0.28),
  ) as [string, string]
  return [light, dark, ...opacities] as Theme.Paint
}
