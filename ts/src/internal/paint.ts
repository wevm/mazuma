/** @module Changes of a color, and of the box that a line around it needs. */
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { clamp } from './numbers.js'

/**
 * Returns a color with an opacity for light pages and one for dark pages. The
 * digits of a page repeat them.
 */
export function solve(
  paint: Theme.Paint,
  day: number,
  night: number,
): Theme.Paint {
  const [light, dark] = paint
  return [withAlpha(light, day), withAlpha(dark, night), day, night]
}

/** Mixes a color into another one. A share of 1 returns `over`. */
export function mix(under: string, over: string, share: number): string {
  return [1, 3, 5].reduce((text, at) => {
    const read = (color: string) => Number(`0x${color.slice(at, at + 2)}`)
    const from = read(under)
    const value = Math.floor(from + (read(over) - from) * share + 0.5)
    return text + value.toString(16).padStart(2, '0')
  }, '#')
}

/** Returns a color with a share of its opacity. */
export function veil(paint: Theme.Paint, share: number): Theme.Paint {
  return share === 1
    ? paint
    : solve(paint, (paint[2] ?? 1) * share, (paint[3] ?? 1) * share)
}

/** Returns a pale form of a color. A dark card needs more of it. */
export function fade(paint: Theme.Paint, opacity: number): Theme.Paint {
  return solve(paint, opacity, Math.min(opacity * 1.4, 1))
}

/**
 * Moves the outline of a shape inward, so that its line stays inside the shape.
 */
export function inset(box: Scene.Rect, wide = 0): Scene.Rect {
  const [x, y, width, height] = box
  const half = Math.min(wide, width, height) / 2
  return [x + half, y + half, width - half * 2, height - half * 2]
}

/** Returns a color with the digits of an opacity below 1. */
function withAlpha(color: string, opacity: number): string {
  const alpha = Math.round(clamp(opacity, 0, 1) * 255)
  const digits = alpha < 255 ? alpha.toString(16).padStart(2, '0') : ''
  return color.slice(0, 7) + digits
}
