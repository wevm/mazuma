/** @module The names of the series below the plot. */
import type { Legend } from './chart.js'
import type { Shape } from './internal/scene.js'
import * as Text from './internal/text.js'
import { tint } from './tint.js'

/** The space between the card and its content, and the space above the legend. */
const pad = 20
const gap = 14

/** The height of one row, the side of a sample, and the size of a name. */
const row = 22
const side = 9
const size = 13

/** Names each series. One series alone needs no legend, because the title names it. */
export const legend = (): Legend => (scene) => {
  const { series, shapes, texts, theme, width } = scene
  tint(scene)
  if (!series[1]) return
  const limit = width - pad * 2
  let x = 0
  let y = 0
  const names = series.map(({ name, symbol }) => {
    const sample = symbol ? side + 5 : side
    const text = Text.fit(name, size, limit - sample - 6)
    const long = sample + 6 + Text.width(text, size)
    if (x && x + long > limit) {
      x = 0
      y += row
    }
    const place = { x: pad + x + side + 6, y, 'font-size': size, fill: theme.quiet }
    texts.push(['text', place, text])
    x += long + 16
    return place
  })
  const height = y + row
  scene.below += height + gap
  // The labels of the bars avoid these names, so they wait for them.
  scene.late.unshift(() => {
    for (const [i, place] of names.entries()) {
      const middle = scene.height - pad - height + place.y + row / 2
      const left = place.x - side - 6
      const fill = series[i]!.fill
      const box: Shape = [
        'rect',
        { x: left, y: middle - side / 2, width: side, height: side, rx: 0, fill },
      ]
      shapes.push(series[i]!.symbol?.(left + side / 2, middle, side, { fill }) ?? box)
      place.y = middle + size * 0.35
    }
  })
}
