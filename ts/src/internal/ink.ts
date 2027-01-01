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
  const { fill, look = scene.look } = scene.series[series] ?? {}
  const { background, sizes } = scene.theme
  if (!fill || (look && !look.isFlat(scene, series))) return undefined
  const share = own ? 1 : (sizes?.bar?.opacity ?? 1)
  return [0, 1].map((at) => {
    const color = mix(
      background[at] as string,
      (own ?? fill)[at] as string,
      share,
    )
    const [red, green, blue] = [1, 3, 5].map((digit) => {
      const value = Number(`0x${color.slice(digit, digit + 2)}`) / 255
      // No color comes near the limit, so the last bit of a power does not
      // matter here.
      return value > 0.04045
        ? Math.pow((value + 0.055) / 1.055, 2.4)
        : value / 12.92
    }) as [number, number, number]
    // At this luminance, black and white have the same contrast under WCAG 2.
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.179
      ? '#000000'
      : '#ffffff'
  }) as unknown as Theme.Paint
}
