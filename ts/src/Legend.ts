/** @module The names and the colors of the series. */
import type * as Scale from './Scale.js'
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import { markerOf } from './internal/marker.js'
import * as Numbers from './internal/numbers.js'
import { runLate } from './internal/scene.js'
import * as Text from './internal/text.js'
import { tintOf } from './internal/tint.js'

/**
 * Reserves space for the names of the series. It returns a function that adds
 * them to the scene. `top` is the space of the header.
 */
export type Legend = (scene: Scene.Scene) => ((top: number) => void) | void

/**
 * Gives each series after the last color of the palette a lighter tint of a
 * color before it. The chart has no names then.
 *
 * @example
 * ```ts
 * import { Chart, Legend, Line } from '@wevm/sanguine'
 *
 * // The sixth line has a pale form of the first color.
 * Chart.toSvg({
 *   data: [
 *     { a: 4, b: 7, c: 5, d: 9, e: 3, f: 6, week: 'W1' },
 *     { a: 6, b: 8, c: 4, d: 7, e: 5, f: 9, week: 'W2' },
 *   ],
 *   legend: Legend.tint,
 *   marks: [Line.create({ x: 'week', y: ['a', 'b', 'c', 'd', 'e', 'f'] })],
 * })
 * ```
 *
 * @param scene - The chart on its way to a picture.
 */
export function tint(scene: Scene.Scene): void {
  const { series, theme } = scene
  for (const [i, own] of series.entries()) {
    const place = own.hue ?? i
    // A color of the author is no part of the palette.
    if (own.fill === theme.series[place % theme.series.length])
      own.fill = tintOf(theme, place)
  }
}

/**
 * Gives each series the color of its place in a list of names. A new name takes
 * the first place that no name of the chart has. Two charts with one list then
 * agree.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Legend } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { method: 'Bank', month: 'Jan', orders: 180 },
 *     { method: 'Card', month: 'Jan', orders: 412 },
 *   ],
 *   legend: Legend.named(['Card', 'Bank'], Legend.create()),
 *   marks: [Bar.create({ fill: 'method', x: 'month', y: 'orders' })],
 * })
 * ```
 *
 * @param names - The names in the order of the palette.
 * @param next - What shows the names. Without it, the chart has the colors
 * alone.
 * @returns A legend for `legend` of a chart.
 */
export function named(names: readonly string[], next: Legend = tint): Legend {
  return (scene) => {
    const {
      names: keys,
      series,
      theme: { series: palette },
    } = scene
    const order = [...new Set(names)]
    const taken = new Set<number>()
    for (const own of series) {
      const place = order.indexOf(own.name)
      // Two series can have one name, and the second one takes a free place.
      if (place < 0 || taken.has(place)) continue
      own.hue = place
      taken.add(place)
    }
    let free = 0
    for (const own of series) {
      if (own.hue !== undefined) continue
      while (taken.has(free)) free++
      own.hue = free
      taken.add(free)
    }
    const all = [...keys.keys()]
    for (const [i, own] of series.entries()) {
      const { hue = i, symbol } = own
      if (symbol) own.symbol = markerOf(hue)
      // The key of a color that the author fixed starts with the color.
      if (all[i]?.startsWith('#') !== false) continue
      // The remainder is a place in the palette.
      own.fill = palette[hue % palette.length]!
    }
    return next(scene)
  }
}

/** The height of one row. */
const row = 22

/**
 * Names each series. One series alone needs no legend, because the title names
 * it.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Legend } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { bank: 180, card: 412, month: 'Jan' },
 *     { bank: 240, card: 530, month: 'Feb' },
 *   ],
 *   legend: Legend.create(),
 *   marks: [Bar.create({ x: 'month', y: ['card', 'bank'] })],
 * })
 * ```
 *
 * @param options - The side of the plot.
 * @returns A legend for `legend` of a chart.
 */
export function create(options: create.Options = {}): Legend {
  const { side } = options
  return (scene) => {
    const { series, theme, width } = scene
    tint(scene)
    const isNamed = side || series.some(({ sample }) => sample)
    if (!series[isNamed ? 0 : 1]) return undefined
    const { legend: type = [13, 18] as const, space } = theme.sizes ?? {}
    const { legend: gap = 14, padding: pad = 20, swatch = 9 } = space ?? {}
    const isColumn = side === 'left' || side === 'right'
    const whole = width - pad * 2
    const limit = isColumn ? whole * 0.4 : whole
    const names = placeNames(scene, type, swatch, limit, isColumn)
    const high = Math.max(...names.map(({ y }) => y)) + row
    const most = Math.max(...names.map(({ long }) => long))
    if (!side || side === 'bottom') scene.below += high + gap
    else {
      const outside = { bottom: 0, left: 0, right: 0, top: 0 }
      if (side === 'top') outside.top = high
      else outside[side] = most + gap
      // The height of a chart holds every name beside the plot.
      scene.outside = { ...outside, least: isColumn ? high + pad : 0 }
    }
    return (top) => {
      let [left, low] = [pad, scene.height - pad - high]
      if (isColumn) low = scene.plot[1]
      if (side === 'right') left = width - pad - most
      if (side === 'top') low = top - row * 0.4
      scene.named = names.map(({ long, x, y }) => [
        left + x,
        low + y,
        long,
        row,
      ])
      const samples = names.map(
        ({ own, sample, text: short, words, x, y }, i) => {
          const start = left + x
          const middle = low + y + row / 2
          // The space beside the plot is as wide as the longest name.
          const text = isColumn ? Text.fit(words, type, most - sample) : short
          const drawn = own.sample?.draw(start, middle, text)
          if (drawn) return () => drawn
          Text.write(
            scene,
            text,
            start + swatch + 6,
            middle + type[0] * 0.35,
            type,
            {
              fill: theme.quiet,
            },
          )
          const box = [start, middle - swatch / 2, swatch, swatch] as const
          return () => [sampleOf(scene, i, own, box)]
        },
      )
      // The samples lie above the marks, and below every text.
      runLate(scene, () => {
        scene.texts.unshift(...samples.flatMap((draw) => draw()))
      })
    }
  }
}

export declare namespace create {
  type Options = {
    /**
     * The side of the plot. The top, the left, and the right need the frame of
     * `Axes.create`, and they also name one series alone.
     * @default 'bottom'
     */
    readonly side?: 'bottom' | 'left' | 'right' | 'top' | undefined
  }
}

/** The width of one color. */
const step = 14
const shares = [0, 0.25, 0.5, 0.75, 1]

/**
 * Names each series as `Legend.create` does. A color scale has a row of its
 * colors between the smallest and the largest number, and it stands there also
 * as the only series.
 *
 * @example
 * ```ts
 * import { Axes, Cell, Chart, Legend, Scale } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   axes: Axes.create(),
 *   data: [
 *     { calls: 48, day: 'Mon', hour: '8:00' },
 *     { calls: 61, day: 'Mon', hour: '9:00' },
 *   ],
 *   legend: Legend.ramp(),
 *   marks: [Cell.create({ fill: Scale.color('calls'), x: 'hour', y: 'day' })],
 * })
 * ```
 *
 * @param options - The side of the plot.
 * @returns A legend for `legend` of a chart.
 */
export function ramp(options: create.Options = {}): Legend {
  return (scene) => {
    for (const series of scene.series)
      if (series.scale) series.sample = colorsOf(scene, series, series.scale)
    return create(options)(scene)
  }
}

/**
 * Shows a legend only when a pie has no labels. A pie that is too narrow for
 * its labels then has names.
 *
 * @example
 * ```ts
 * import { Arc, Chart, Label, Legend } from '@wevm/sanguine'
 *
 * Chart.toSvg({
 *   data: [
 *     { method: 'Card', share: 62 },
 *     { method: 'Bank', share: 38 },
 *   ],
 *   legend: Legend.unlabeled(Legend.create()),
 *   marks: [
 *     Arc.create({ label: Label.arc(), names: 'method', value: 'share' }),
 *   ],
 *   width: 160,
 * })
 * ```
 *
 * @param legend - The legend of a pie without labels.
 * @param other - What colors the slices of a pie with labels.
 * @returns A legend for `legend` of a chart.
 */
export function unlabeled(legend: Legend, other: Legend = tint): Legend {
  return (scene) => (scene.disc?.isUnnamed ? legend : other)(scene)
}

/** Places the names beside each other, or one below the other in a column. */
function placeNames(
  scene: Scene.Scene,
  type: Theme.Type,
  swatch: number,
  limit: number,
  isColumn: boolean,
) {
  let [x, y] = [0, 0]
  return scene.series.map((own) => {
    const { name, sample: wide, symbol } = own
    const [first, ...others] = wide?.widths ?? [symbol ? swatch + 5 : swatch]
    const sample = first + 6
    const words = type[4]?.(name) ?? name
    const text = Text.fit(words, type, limit - sample)
    const long = others.reduce(
      (sum, width) => sum + width,
      sample + Text.width(text, type),
    )
    if (!isColumn && x && x + long > limit) [x, y] = [0, y + row]
    const place = { long, own, sample, text, words, x, y }
    if (isColumn) y += row
    else x += long + 16
    return place
  })
}

/** Returns the sample of a series: a box, or the point of its line. */
function sampleOf(
  scene: Scene.Scene,
  place: number,
  own: Scene.Series,
  box: Scene.Rect,
): Scene.Shape {
  const { dot, fill, look = scene.look, symbol = dot } = own
  const [x, y, side] = box
  if (symbol) {
    const style = look?.symbol(scene, fill, side) ?? { fill }
    return symbol(x + side / 2, y + side / 2, side, style)
  }
  if (look) return look.sample(scene, place, box)
  return ['rect', { x, y, width: side, height: side, rx: 0, fill }]
}

function colorsOf(
  scene: Scene.Scene,
  series: Scene.Series,
  shades: Scale.Shades,
): NonNullable<Scene.Series['sample']> {
  const { ends, paint } = shades
  const { quiet, sizes } = scene.theme
  const type = sizes?.legend ?? [13, 18]
  const [least, most] = [Numbers.plain(ends[0]), Numbers.plain(ends[1])]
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
      const colors = shares.map((share, i): Scene.Shape => {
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
