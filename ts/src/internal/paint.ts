/** @module Changes of a color, and of the box that a line around it needs. */
import { clamp } from './numbers.js'
import type { Paint, Rect } from './types.js'

/** Returns a color with two opacities. The digits of a page repeat them. */
export function solve([light, dark]: Paint, ...opacities: readonly [number, number]): Paint {
  const [day, night] = [light, dark].map((color, i) => {
    const alpha = Math.round(clamp(opacities[i]!, 0, 1) * 255)
    return color.slice(0, 7) + (alpha < 255 ? alpha.toString(16).padStart(2, '0') : '')
  }) as [string, string]
  return [day, night, ...opacities]
}

/** Returns a color with a share of its opacity. */
export const veil = (paint: Paint, share: number): Paint =>
  share === 1 ? paint : solve(paint, (paint[2] ?? 1) * share, (paint[3] ?? 1) * share)

/** Returns a pale form of a color. A dark card needs more of it. */
export const fade = (paint: Paint, opacity: number): Paint =>
  solve(paint, opacity, Math.min(opacity * 1.4, 1))

/** Moves the outline of a shape inward, so that its line stays inside the shape. */
export function inset([x, y, width, height]: Rect, wide = 0): Rect {
  const half = Math.min(wide, width, height) / 2
  return [x + half, y + half, width - half * 2, height - half * 2]
}
