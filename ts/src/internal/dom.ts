/** @module Draws a scene as elements of a page. */
import type { Scene, Shape } from './types.js'

/** Makes an element. An attribute of zero has its default value, so it stays out. */
export function make([name, attributes, content = '']: Shape): SVGElement {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name)
  for (const key in attributes) {
    const value = attributes[key]
    const text = typeof value === 'object' ? `light-dark(${value.slice(0, 2)})` : value
    if (text) element.setAttribute(key, `${text}`)
  }
  element.append(...(typeof content === 'object' ? content.map(make) : [content]))
  return element
}

/**
 * Draws the same picture as `render`. Its colors follow the property `color-scheme` of the page.
 * The children of the result are a title, and then the shapes in their order.
 */
export function draw(scene: Scene): SVGElement {
  const { height, shapes, theme, title, width } = scene
  const style = 'display:block;pointer-events:none'
  const svg = make([
    'svg',
    { width, height, role: 'img', 'font-family': theme.font, style },
    [['title', {}, title]],
  ])
  for (const shape of shapes) svg.append(make(shape))
  return svg
}
