/** @module Words beside a mark: their type, their place, and their paint. */
import type * as Axis from '../Axis.js'
import type * as Format from '../Format.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import * as Numbers from './numbers.js'
import * as Text from './text.js'

/** The point of a text on the card. */
export type Spot = {
  /** The part of the text that lies there. */
  readonly anchor: 'end' | 'middle' | 'start'
  /** Whether the text lies on its mark. */
  readonly isInside: boolean
  readonly x: number
  readonly y: number
}

/**
 * The side of a box: -1, 0, or 1 from left to right, and the same from top to
 * bottom.
 */
export type Side = readonly [across: number, down: number]

/** Returns the type of the words beside the marks. */
export function typeOf(scene: Scene.Scene): Theme.Type {
  const {
    theme: { sizes },
  } = scene
  return sizes?.label ?? [11, 13, Text.semibold, { 'font-weight': 600 }]
}

/** Returns the height of a capital letter. */
export function riseOf(type: Theme.Type): number {
  const [size] = type
  return size * 0.7
}

/**
 * Returns the format for values of an axis. The pattern of shares and dates
 * writes no value.
 */
export function formatOf(track: Axis.Track): Format.Format {
  const { format, scale, share } = track
  return (
    (!share && !scale.unit && format) ||
    ((value, places) =>
      places === undefined
        ? Numbers.plain(value)
        : Numbers.fixed(value, places))
  )
}

/** Returns the place of a text at one side of a box, or in its middle. */
export function beside(
  box: Scene.Rect,
  side: Side,
  type: Theme.Type,
  isInside = false,
): Spot {
  const [x, y, wide, high] = box
  const [across, down] = side
  const gap = isInside ? -5 : 5
  const [dx, dy] = [across * gap, down * gap]
  // The letters stand on their place, so a text below the edge starts lower.
  const drop = dy ? Number(dy > 0) : 0.5
  return {
    anchor: anchorOf(dx),
    isInside: isInside || (!dx && !dy),
    x: x + (wide * (across + 1)) / 2 + dx,
    y: y + (high * (down + 1)) / 2 + dy + riseOf(type) * drop,
  }
}

/** Returns the part of a text that lies at its place, from its direction. */
function anchorOf(dx: number): Spot['anchor'] {
  if (!dx) return 'middle'
  return dx > 0 ? 'start' : 'end'
}

/** Returns the paint of words in an ink, or with a line around the letters. */
export function styleOf(
  scene: Scene.Scene,
  ink: Theme.Paint | undefined,
): Scene.Attributes {
  return ink ? { fill: ink } : haloOf(scene)
}

/**
 * Returns a line in the color of the card around the letters. It separates them
 * from the marks.
 */
export function haloOf(scene: Scene.Scene): Scene.Attributes {
  const {
    theme: { background, label },
  } = scene
  return {
    'stroke-width': 3,
    'stroke-linejoin': 'round',
    'paint-order': 'stroke',
    stroke: background,
    fill: label,
  }
}

/** Adds a text, and returns its shape. */
export function add(
  scene: Scene.Scene,
  text: string,
  spot: Pick<Spot, 'anchor' | 'x' | 'y'>,
  style = haloOf(scene),
): Scene.Shape {
  const { anchor, x, y } = spot
  const own = anchor === 'start' ? undefined : anchor
  Text.write(scene, text, x, y, typeOf(scene), { 'text-anchor': own, ...style })
  // The line above adds it.
  return scene.texts.at(-1)!
}
