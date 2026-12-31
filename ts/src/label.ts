/** @module The values beside the bars. */
import { settle } from './internal/extent.js'
import * as Numbers from './internal/numbers.js'
import { placesOf } from './internal/places.js'
import { outerOf, runLate } from './internal/scene.js'
import * as Text from './internal/text.js'
import type { Entry, Scene, Shape, Source } from './internal/types.js'

/**
 * Reserves the space for the values of a mark. It returns a function that writes them after every
 * other text.
 */
export type Label = (scene: Scene, source: Source) => () => void

/** The distance between a bar and its label. */
const gap = 5

const typeOf = ({ theme: { sizes } }: Scene): Text.Type =>
  sizes?.label ?? [11, 13, Text.semibold, { 'font-weight': 600 }]

/** Returns the labels of the outer bars. A stack shows its sum, and a range its length. */
function textsOf(
  scene: Scene, [, values, entries]: Source, format = values.format ?? Numbers.fixed,
) {
  // The axis of a stack in percent has no place for the values.
  const outer = values.share ? [] : entries.filter(outerOf(scene))
  const valueOf = ({ isRange, to, value }: Entry) => (isRange ? value : to)
  const places = Math.max(...outer.map((entry) => placesOf(valueOf(entry))))
  return outer.map((entry) => {
    const text = format(valueOf(entry), places)
    const grows = (entry.isRange || entry.to >= entry.from) !== !!values.extra?.reverse
    return { entry, grows, text, width: Text.width(text, typeOf(scene)) }
  })
}

export declare namespace label {
  type Options = {
    /** Writes the values. Without it, they have the format of their axis. */
    readonly format?: Numbers.Format | undefined
  }
}

/** Writes the value past the end of each bar. A label that would cover another text stays out. */
export const label = ({ format }: label.Options = {}): Label => (scene, source) => {
  const measure = () => {
    const [, line] = typeOf(scene)
    for (const { grows, width } of textsOf(scene, source, format)) {
      const { left, right } = scene.room ?? { left: 0, right: 0 }
      if (!scene.isLevel) scene.hang = Math.max(scene.hang, grows ? 0 : line)
      else if (grows) scene.room = { left, right: Math.max(right, width + gap) }
      else scene.room = { left: Math.max(left, width + gap), right }
    }
  }
  measure()
  ;(scene.measures ??= []).push(measure)
  return () => draw(scene, source, format)
}

/** Adds a label to every bar that is wide enough. `settle` decides which of them stay. */
function draw(scene: Scene, source: Source, format?: Numbers.Format): void {
  const { isLevel, texts, theme } = scene
  const type = typeOf(scene)
  const [size, , , style] = type
  /** The height of a capital letter. */
  const rise = size * 0.7
  const [{ slots, step = 0 }] = source
  if (!scene.optional) runLate(scene, () => settle(scene))
  const optional = (scene.optional ??= new Set())
  for (const { entry, grows, text, width } of textsOf(scene, source, format)) {
    const [x, y, wide, high] = entry.box!
    // A label wider than its bar would touch the next one.
    if (isLevel ? step < size : width > (slots.size > 1 ? step : step / 0.68)) continue
    const place = {
      x: isLevel ? (grows ? x + wide + gap : x - gap) : x + wide / 2,
      y: isLevel ? y + high / 2 + rise / 2 : grows ? y - gap : y + high + gap + rise,
      'font-size': size,
      ...style,
      'text-anchor': isLevel ? (grows ? undefined : 'end') : 'middle',
      'stroke-width': 3,
      'stroke-linejoin': 'round',
      'paint-order': 'stroke',
      stroke: theme.background,
      fill: theme.label,
    }
    const shape: Shape = ['text', place, text, type]
    texts.push(shape)
    optional.add(shape)
  }
}
