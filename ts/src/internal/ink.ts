/** @module The color of words on a mark. */
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { mix } from './paint.js'

/**
 * Returns black or white, whichever is easier to read on the shapes of a
 * series. `own` is the color of one shape. It returns nothing when the shapes
 * have more than one color, or a pale one. Words then need a line around them.
 */
export function inkOf(
  scene: Scene.Scene,
  series: number,
  own?: Theme.Paint,
): Theme.Paint | undefined {
  const { background, sizes } = scene.theme
  const { fill, look = scene.look } = scene.series[series] ?? {}
  if (!fill || (look && !look.isFlat(scene, series))) return undefined
  const share = own ? 1 : (sizes?.bar?.opacity ?? 1)
  const [day, night] = background
  const [light, dark] = own ?? fill
  return [
    readableOn(mix(day, light, share)),
    readableOn(mix(night, dark, share)),
  ]
}

/** Returns black or white, whichever has more contrast with a color. */
function readableOn(color: string): string {
  /** Returns the light of red, green, or blue, from the place of its digits. */
  const lightOf = (digit: number) => {
    const value = Number(`0x${color.slice(digit, digit + 2)}`) / 255
    // No color comes near the limit, so the last bit of a power does not matter
    // here.
    return value > 0.04045
      ? Math.pow((value + 0.055) / 1.055, 2.4)
      : value / 12.92
  }
  const luminance =
    0.2126 * lightOf(1) + 0.7152 * lightOf(3) + 0.0722 * lightOf(5)
  // At this luminance, black and white have the same contrast under WCAG 2.
  return luminance > 0.179 ? '#000000' : '#ffffff'
}
