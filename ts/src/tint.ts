/** @module Lighter colors for the series past the end of the palette. */
import { mix } from './internal/paint.js'
import type { Paint, Scene, Theme } from './internal/types.js'

/** Returns the color at a place in the palette. After the last one, it repeats in a pale tint. */
export function tintOf(theme: Theme, place: number): Paint {
  const { background, series: palette } = theme
  const paint = palette[place % palette.length]!
  const round = Math.min(Math.floor(place / palette.length), 3)
  if (!round) return paint
  const [, , ...opacities] = paint
  const [light, dark] = [0, 1].map((at) =>
    mix(background[at] as string, paint[at] as string, 1 - round * 0.28),
  ) as [string, string]
  return [light, dark, ...opacities] as Paint
}

/** Gives each series after the last color of the palette a lighter tint of a color before it. */
export function tint(scene: Scene): void {
  const { series, theme } = scene
  for (const [i, own] of series.entries()) {
    const place = own.hue ?? i
    // A color of the author is no part of the palette.
    if (own.fill === theme.series[place % theme.series.length])
      own.fill = tintOf(theme, place)
  }
}
