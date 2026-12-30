/** @module Small helpers for elements, colors, and numbers. */
import type { Ink } from './data.js'

export const clamp = (value: number, least: number, most: number) =>
  Math.max(least, Math.min(value, most))

export const paint = (ink: Ink) => `light-dark(${ink})`

export function set(element: Element, values: Readonly<Record<string, number | string>>): void {
  for (const name in values) element.setAttribute(name, `${values[name]}`)
}

export function add(parent: Element, name: string, text = ''): HTMLElement {
  const element = document.createElement(name)
  element.textContent = text
  parent.append(element)
  return element
}

/** Adds the outline of a series. */
export function mark(parent: Element, outline: string, ink: Ink): void {
  const element = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  set(element, { d: outline, style: `fill:${paint(ink)}` })
  parent.append(element)
}
