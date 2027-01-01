/** @module Draws a scene as elements of a page. */
import type * as Scene from '../Scene.js'

/**
 * Makes an element. An attribute of zero has its default value, so it stays
 * out.
 */
export function make(shape: Scene.Shape): SVGElement {
  const [name, attributes, content = ''] = shape
  const element = document.createElementNS('http://www.w3.org/2000/svg', name)
  for (const key in attributes) {
    const value = attributes[key]
    const text =
      typeof value === 'object' ? `light-dark(${value.slice(0, 2)})` : value
    if (text) element.setAttribute(key, text as string)
  }
  // The arguments of one call have a limit, and a chart can hold more shapes.
  for (const child of typeof content === 'object'
    ? content.map(make)
    : [content])
    element.append(child)
  return element
}

/**
 * Draws the same picture as `Chart.toSvg`. Its colors follow the property
 * `color-scheme` of the page. The children of the result are a title, and then
 * the shapes in their order.
 */
export function draw(scene: Scene.Scene): SVGElement {
  const { height, shapes, theme, title, width } = scene
  return make([
    'svg',
    {
      width,
      height,
      role: 'img',
      'font-family': theme.font,
      style: 'display:block;pointer-events:none',
    },
    [['title', {}, title], ...shapes],
  ])
}
