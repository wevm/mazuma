/** @module The names of the series below the plot. */
import { runLate } from './internal/scene.js'
import * as Text from './internal/text.js'
import type { Legend, Rect, Scene, Shape } from './internal/types.js'
import { tint } from './tint.js'

/** The height of one row. */
const row = 22

export declare namespace legend {
  type Options = {
    /**
     * The side of the plot. The top, the left, and the right need the frame of `axes`, and they
     * also name one series alone. @default 'bottom'
     */
    readonly side?: 'bottom' | 'left' | 'right' | 'top' | undefined
  }
}

/** Names each series. One series alone needs no legend, because the title names it. */
export const legend = ({ side: at }: legend.Options = {}): Legend => (scene) => {
  const { series, theme, width } = scene
  tint(scene)
  if (!series[at ? 0 : 1]) return undefined
  const { legend: type = [13, 18], space } = theme.sizes ?? {}
  const { legend: gap = 14, padding: pad = 20, swatch: side = 9 } = space ?? {}
  const [size, , , , toCase] = type as Text.Type
  const isColumn = at === 'left' || at === 'right'
  const whole = width - pad * 2
  const limit = isColumn ? whole * 0.4 : whole
  let [x, y, most] = [0, 0, 0]
  const names = series.map(({ name, symbol }) => {
    const sample = (symbol ? side + 5 : side) + 6
    const text = Text.fit(toCase?.(name) ?? name, type, limit - sample)
    const long = sample + Text.width(text, type)
    if (!isColumn && x && x + long > limit) [x, y] = [0, y + row]
    const place = { left: x, name, text, y }
    most = Math.max(most, long)
    if (isColumn) y += row
    else x += long + 16
    return place
  })
  const high = isColumn ? y : y + row
  if (!at || at === 'bottom') scene.below += high + gap
  else {
    const outside = { bottom: 0, left: 0, right: 0, top: 0 }
    if (at === 'top') outside.top = high
    else outside[at] = most + gap
    // The height of a chart holds every name beside the plot.
    scene.outside = { ...outside, least: isColumn ? high + pad : 0 }
  }
  return (top) => {
    const start = {
      bottom: [pad, scene.height - pad - high],
      left: [pad, scene.plot[1]],
      right: [width - pad - most, scene.plot[1]],
      top: [pad, top - row * 0.4],
    }[at ?? 'bottom'] as [number, number]
    const boxes = names.map(({ left: x, name, text: short, y }, i) => {
      const left = start[0] + x
      const middle = start[1] + y + row / 2
      // The space beside the plot is as wide as the longest name.
      const sample = (series[i]!.symbol ? side + 5 : side) + 6
      const text = isColumn ? Text.fit(toCase?.(name) ?? name, type, most - sample) : short
      Text.write(scene, text, left + side + 6, middle + size * 0.35, type, { fill: theme.quiet })
      return [left, middle - side / 2, side, side] as const
    })
    // The samples lie above the marks, and below every text.
    runLate(scene, () => {
      scene.texts.unshift(...boxes.map((box, i) => sampleOf(scene, i, box)))
    })
  }
}

/** Returns the sample of a series: a box, or the point of its line. */
function sampleOf(scene: Scene, series: number, box: Rect): Shape {
  const { fill, look = scene.look, symbol } = scene.series[series]!
  const [x, y, side] = box
  if (symbol) {
    const style = look?.symbol(scene, fill, side) ?? { fill }
    return symbol(x + side / 2, y + side / 2, side, style)
  }
  if (look) return look.sample(scene, series, box)
  return ['rect', { x, y, width: side, height: side, rx: 0, fill }]
}
