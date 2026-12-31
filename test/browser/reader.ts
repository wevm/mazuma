// Shows charts in a page, and does what a reader does. Tests in browser mode call these functions.

import type * as React from 'react'
import { createRoot } from 'react-dom/client'
import { expect } from 'vitest'
import { commands } from 'vitest/browser'
import type { Chart, Instance } from '@wevm/sanguine'
import { hydrate } from '@wevm/sanguine/client'

/** What the listeners of a chart received, in order. */
export type Event =
  | readonly ['click', title: string, type: string]
  | readonly ['hover', title: string | null]

const open: (() => void)[] = []

/** Runs a function when the test ends. */
export const onClose = (run: () => void) => open.push(run)

/** Removes what the test put on the page. */
export function close(): void {
  for (const run of open.splice(0)) run()
}

/** Adds an empty element to the page. */
export function addElement(): HTMLElement {
  const element = document.createElement('main')
  document.body.append(element)
  return element
}

/** Shows a chart that Node drew, and makes it respond. */
export async function serve(chart: Chart): Promise<{
  readonly chart: Instance
  readonly events: readonly Event[]
}> {
  const element = addElement()
  element.innerHTML = await commands.renderChart(chart)
  const events: Event[] = []
  const instance = hydrate(element, {
    onClick: (active, event) => events.push(['click', active.title, event.type]),
    onHover: (active) => events.push(['hover', active?.title ?? null]),
  })
  onClose(instance.destroy)
  return { chart: instance, events }
}

/** Renders a React element, and waits for its chart. */
export async function render(node: React.ReactNode): Promise<void> {
  const root = createRoot(addElement())
  onClose(() => root.unmount())
  root.render(node)
  await expect.poll(() => document.querySelectorAll('.sanguine>svg').length).toBeGreaterThan(0)
}

/** Returns the first element for a selector. */
export function find<element extends Element = Element>(selector: string): element {
  const found = document.querySelector<element>(selector)
  if (!found) throw new Error(`${selector} is not on the page.`)
  return found
}

/** Moves the pointer to a share of the width and the height of the chart. */
export const point = (x: number, y = 0.6) => commands.point('.sanguine', x, y)

/** Clicks at a share of the width and the height of the chart. */
export const click = (x: number, y = 0.6) => commands.clickAt('.sanguine', x, y)

/** Returns the texts of the picture, in the order of the drawing. */
export const texts = () =>
  [...document.querySelectorAll('.sanguine>svg>text')].map((text) => text.textContent)

/** Waits until the tooltip shows a text. */
export async function reads(text: string): Promise<void> {
  const read = () => document.querySelector('.sanguine.sg-on .sg-panel')?.textContent
  await expect.poll(read, { interval: 16 }).toBe(text)
}

/** Waits until no mark on the page moves. */
export async function isStill(): Promise<void> {
  const read = () =>
    [...document.querySelectorAll('.sanguine>svg')].map((svg) => svg.outerHTML).join()
  let last = ''
  for (let same = 0; same < 3; ) {
    await new Promise(requestAnimationFrame)
    const text = read()
    same = text === last ? same + 1 : 0
    last = text
  }
}

/** Waits until the chart shows no value. */
export async function isIdle(): Promise<void> {
  await expect.poll(() => document.querySelector('.sanguine.sg-on')).toBeNull()
}

export const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

export const nextFrame = () => new Promise<number>(requestAnimationFrame)

const left = () => find('.sg-panel').getBoundingClientRect().left

/** Waits until the tooltip stays in one place, and returns its left edge. */
export async function rests(): Promise<number> {
  let last = Number.NaN
  for (let same = 0; same < 5; ) {
    await nextFrame()
    const now = left()
    same = now === last ? same + 1 : 0
    last = now
  }
  return last
}

/** Moves to another value in the middle of a frame. A real pointer has no exact time. */
export function jump(x: number, y = 0.6): void {
  const root = find('.sanguine')
  const box = root.getBoundingClientRect()
  const place = { clientX: box.left + box.width * x, clientY: box.top + box.height * y }
  root.dispatchEvent(new PointerEvent('pointermove', { ...place, pointerType: 'mouse' }))
}

/** Presses a key on the element with the focus, at an exact time. */
export function press(key: string): void {
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key }))
}

/** Moves to another value, and records the left edge of the tooltip for each frame. */
export async function record(x: number, frames: number) {
  jump(x)
  const text = find('.sg-panel').textContent
  const lefts = [left()]
  for (let i = 0; i < frames; i++) {
    await nextFrame()
    lefts.push(left())
  }
  return { lefts, text }
}

/** Returns points at a small distance on a path of cubic curves. */
export function sample(outline: string): readonly (readonly [number, number])[] {
  const numbers = outline.match(/[\d.]+/g)?.map(Number) ?? []
  const points: (readonly [number, number])[] = []
  for (let i = 0; i + 7 < numbers.length; i += 6)
    for (let step = 0; step <= 2000; step++) {
      const [a, b] = [step / 2000, 1 - step / 2000]
      const weights = [b * b * b, 3 * a * b * b, 3 * a * a * b, a * a * a]
      const at = (axis: number) =>
        weights.reduce((sum, weight, k) => sum + weight * (numbers[i + k * 2 + axis] ?? 0), 0)
      points.push([at(0), at(1)])
    }
  return points
}
