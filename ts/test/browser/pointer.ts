// Moves a real pointer, a real wheel, and fingers over a chart of the page.

import { commands } from 'vite-plus/test/browser'

/** A place in pixels from the top left corner of an element. */
export type Point = readonly [x: number, y: number]

/** Moves the pointer to a place. */
export const move = (selector: string, at: Point) =>
  commands.mouse(selector, [['move', ...at]])

/** Moves the pointer away from every chart. */
export const leave = () => commands.mouse('body', [['move', 1, 1]])

export const click = async (selector: string) => {
  const { height, width } = document
    .querySelector(selector)!
    .getBoundingClientRect()
  await commands.mouse(selector, [
    ['move', width / 2, height / 2],
    ['down'],
    ['up'],
  ])
}

/** Drags from one place to another, with a few places between them. */
export const drag = (
  selector: string,
  from: Point,
  to: Point,
  options: { hold?: boolean | undefined } = {},
) =>
  commands.mouse(selector, [
    ['move', ...from],
    ['down'],
    ...[0.25, 0.5, 0.75, 1].map(
      (share) =>
        [
          'move',
          from[0] + (to[0] - from[0]) * share,
          from[1] + (to[1] - from[1]) * share,
        ] as const,
    ),
    ...(options.hold ? [] : [['up'] as const]),
  ])

/** Turns the wheel at a place. */
export const turn = (selector: string, at: Point, delta: Point, key?: string) =>
  commands.mouse(selector, [
    ['move', ...at],
    ...(key ? [['press', key] as const] : []),
    ['wheel', ...delta],
    ...(key ? [['release', key] as const] : []),
  ])

/** Sends touches to a chart, as a browser does for fingers. */
export function touch(
  root: string,
  kind: string,
  points: readonly Point[],
): boolean {
  const element = document.querySelector(root)!
  const box = element.getBoundingClientRect()
  const touches = points.map(([x, y]) => ({
    clientX: box.left + x,
    clientY: box.top + y,
  }))
  const event = new Event(kind, { bubbles: true, cancelable: true })
  return element.dispatchEvent(Object.assign(event, { touches }))
}

/** Sends one event of a wheel, and returns whether the page may scroll. */
export function wheel(
  root: string,
  at: Point,
  options: WheelEventInit,
): boolean {
  const element = document.querySelector(root)!
  const box = element.getBoundingClientRect()
  const place = { clientX: box.left + at[0], clientY: box.top + at[1] }
  return element.dispatchEvent(
    new WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      ...place,
      ...options,
    }),
  )
}
