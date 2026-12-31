/** @module A legend that shows the colors of a color scale. */
import * as Numbers from './internal/numbers.js'
import * as Text from './internal/text.js'
import type { Legend, Scene, Series, Shades, Shape } from './internal/types.js'
import { legend } from './legend.js'

/** The width of one color. */
const step = 14
const shares = [0, 0.25, 0.5, 0.75, 1]

/**
 * Names each series as `legend` does. A color scale has a row of its colors between the smallest
 * and the largest number, and it stands there also as the only series.
 */
export function ramp(options?: legend.Options): Legend {
  return (scene) => {
    for (const series of scene.series)
      if (series.scale) series.sample = sampleOf(scene, series, series.scale)
    return legend(options)(scene)
  }
}

function sampleOf(
  scene: Scene,
  series: Series,
  shades: Shades,
): NonNullable<Series['sample']> {
  const { ends, paint } = shades
  const { quiet, sizes } = scene.theme
  const type = sizes?.legend ?? [13, 18]
  const [least, most] = ends.map((end) => Numbers.plain(end)) as [
    string,
    string,
  ]
  const widthOf = (text: string) => Text.width(text, type)
  return {
    draw(x, middle, name) {
      const height = sizes?.space?.swatch ?? 9
      const write = (text: string) =>
        Text.write(scene, text, x, middle + type[0] * 0.35, type, {
          fill: quiet,
        })
      write(name)
      x += widthOf(name) + 8
      write(least)
      x += widthOf(least) + 5
      const colors = shares.map((share, i): Shape => {
        const place = {
          x: x + step * i,
          y: middle - height / 2,
          width: step,
          height,
          rx: 0,
        }
        return ['rect', { ...place, fill: paint(scene, series.fill, share) }]
      })
      x += step * shares.length + 5
      write(most)
      return colors
    },
    widths: [step * shares.length, widthOf(least) + 6, widthOf(most) + 6],
  }
}
