/** @module The colors past the end of the palette. */
import type * as Theme from '../Theme.js'
import { mix } from './paint.js'

/**
 * Returns the color at a place in the palette. After the last one, it repeats
 * in a pale tint.
 */
export function tintOf(theme: Theme.Theme, place: number): Theme.Paint {
  const { background, series: palette } = theme
  // The remainder is a place in the palette.
  const paint = palette[place % palette.length]!
  const round = Math.min(Math.floor(place / palette.length), 3)
  if (!round) return paint
  const [light, dark, ...opacities] = paint
  const share = 1 - round * 0.28
  return [
    mix(background[0], light, share),
    mix(background[1], dark, share),
    ...opacities,
  ]
}
