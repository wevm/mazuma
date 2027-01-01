/** @module The space of a text on the card. */
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { runLate } from './scene.js'
import * as Text from './text.js'

export type Extent = {
  readonly left: number
  readonly low: number
  readonly right: number
  readonly top: number
}

/** Returns the space of a text. `type` measures its letters. */
export function extentOf(shape: Scene.Shape, type: Theme.Type): Extent {
  const [, attributes, text] = shape
  const {
    'text-anchor': anchor,
    x,
    y,
  } = attributes as Record<string, number | string>
  const width = Text.width(text as string, type)
  /** The part of the text on the left of its place. */
  const share = anchor === 'end' ? 1 : Number(anchor === 'middle') / 2
  const left = (x as number) - width * share
  const low = y as number
  return { left, low, right: left + width, top: low - type[0] * 0.75 }
}

/**
 * Returns the labels that can leave. After every mark, `settle` decides which
 * of them stay.
 */
export function optionalOf(scene: Scene.Scene): Set<Scene.Shape> {
  return (scene.optional ??= (runLate(scene, () => settle(scene)), new Set()))
}

/** Adds a text, and moves it when it would leave the card. */
export function writeInside(
  scene: Scene.Scene,
  text: string,
  x: number,
  y: number,
  type: Theme.Type,
  more: Scene.Shape[1],
): void {
  Text.write(scene, text, x, y, type, more)
  const own = scene.texts.at(-1)
  if (own) keepInside(scene, own)
}

/** Moves a text that would leave the card. */
export function keepInside(scene: Scene.Scene, text: Scene.Shape): void {
  const [, , , type] = text
  if (!type) return
  const extent = extentOf(text, type)
  move(text, shiftOf(scene, extent), Math.max(-extent.top, 0))
}

/** Returns how far a text moves to the side, so that it lies on the card. */
function shiftOf(scene: Scene.Scene, extent: Extent): number {
  const { left, right } = extent
  return Math.max(2 - left, 0) || Math.min(scene.width - 2 - right, 0)
}

/**
 * Returns whether two texts lie on each other, or too close beside each other.
 */
function covers(a: Extent, b: Extent): boolean {
  return (
    a.left < b.right + 2 &&
    b.left < a.right + 2 &&
    a.top < b.low &&
    b.top < a.low
  )
}

/**
 * Moves the optional labels onto the card, and leaves out each one that would
 * cover another text. Every other text stays.
 */
function settle(scene: Scene.Scene): void {
  const { height, optional, texts, width } = scene
  // A turned text takes no space here, and a sample of the legend is no text.
  const taken = texts.flatMap((text) => {
    const [, { transform }, , type] = text
    return type && !transform && !optional?.has(text)
      ? [extentOf(text, type)]
      : []
  })
  const kept = texts.flatMap((text) => {
    const [, , , type] = text
    if (!type || !optional?.has(text)) return [text]
    const own = extentOf(text, type)
    const shift = shiftOf(scene, own)
    const moved = { ...own, left: own.left + shift, right: own.right + shift }
    if (
      moved.left < 0 ||
      moved.right > width ||
      moved.top < 0 ||
      moved.low > height
    )
      return []
    if (taken.some((other) => covers(moved, other))) return []
    taken.push(moved)
    move(text, shift)
    return [text]
  })
  texts.splice(0, texts.length, ...kept)
}

function move(shape: Scene.Shape, across: number, down = 0): void {
  const [, place] = shape
  place['x'] = (place['x'] as number) + across
  place['y'] = (place['y'] as number) + down
}
