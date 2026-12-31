/** @module Lighter colors for the series past the end of the palette. */
import type { Scene } from './internal/scene.js'
import type { Paint } from './theme.js'

/** Mixes a color into another one. A share of 1 returns `over`. */
const mix = (under: string, over: string, share: number) =>
  [1, 3, 5].reduce((text, at) => {
    const [a, b] = [under, over].map((color) => Number(`0x${color.slice(at, at + 2)}`))
    const value = Math.floor(a! + (b! - a!) * share + 0.5)
    return text + value.toString(16).padStart(2, '0')
  }, '#')

/** Gives each series after the last color of the palette a lighter tint of a color before it. */
export function tint({ series, theme }: Scene): void {
  const { background, series: palette } = theme
  for (let i = palette.length; i < series.length; i++) {
    const paint = palette[i % palette.length]!
    const share = 1 - Math.min(Math.floor(i / palette.length), 3) * 0.28
    const [light, dark] = [0, 1].map((at) =>
      mix(background[at] as string, paint[at] as string, share),
    ) as [string, string]
    // A color of the author is no part of the palette.
    if (series[i]!.fill === paint) series[i]!.fill = [light, dark]
  }
}
