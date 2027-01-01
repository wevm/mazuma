/**
 * @module A scene as HTML for a page. A browser reads the elements that
 * `dom.ts` would make.
 */
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import * as Numbers from './numbers.js'
import { escape } from './svg.js'

/**
 * Returns the text inside a shape, for a host that fills some shapes itself.
 */
export type Fill = (shape: Scene.Shape) => string | undefined

/**
 * Writes the picture, and the element around it that a client takes over. The
 * picture follows the width of its element until then.
 */
export function write(scene: Scene.Scene, fill?: Fill): string {
  const { height, shapes, theme, title, width } = scene
  const box = {
    viewBox: `0 0 ${width} ${Numbers.px(height)}`,
    role: 'img',
    'font-family': theme.font,
    style: 'display:block;pointer-events:none;width:100%',
  }
  return `<div>${element(['svg', box, [['title', {}, title], ...shapes]], fill)}</div>`
}

/** Writes an element as `Dom.make` makes it. */
function element(shape: Scene.Shape, fill?: Fill): string {
  const [name, attributes, content = ''] = shape
  let text = `<${name}`
  for (const key in attributes) {
    const value = attributes[key]
    if (value) text += ` ${key}="${textOf(value)}"`
  }
  const inside =
    typeof content === 'object'
      ? content.map((own) => element(own, fill)).join('')
      : escape(content)
  return `${text}>${fill?.(shape) ?? inside}</${name}>`
}

/** Writes the value of an attribute. */
function textOf(value: Theme.Paint | number | string): string {
  if (typeof value === 'number') return Numbers.px(value)
  return typeof value === 'object'
    ? `light-dark(${value.slice(0, 2)})`
    : escape(value)
}
