// Shows charts that zoom, and reads their ranges.

import { type Chart, type Instance, mount, type Zoomed } from '@wevm/sanguine'
import * as Random from '../fuzz/random.js'
import * as Pointer from './pointer.js'
import * as Reader from './reader.js'

/** A line over 120 days, with a small wave on a large one. */
export const days: Chart = {
  data: Array.from({ length: 120 }, (_, i) => ({
    day: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    sales: Math.round(300 + 200 * Math.sin(i / 15) + 30 * Math.sin(i * 1.7)),
  })),
  height: 320,
  marks: [{ type: 'line', x: 'day', y: 'sales' }],
  title: 'Sales',
  zoom: { brush: true },
}

/** Bars over 30 weeks. */
export const weeks: Chart = {
  data: Array.from({ length: 30 }, (_, i) => ({
    orders: 20 + ((i * 37) % 50),
    week: `W${i + 1}`,
  })),
  height: 320,
  marks: [{ type: 'bar', x: 'week', y: 'orders' }],
  title: 'Orders',
  zoom: { brush: true },
}

export const day = 864e5
/** The first and the last day of `days`. */
export const all = [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 120)] as const

export type Shown = {
  readonly chart: Instance
  /** What the chart told the application, in order. */
  readonly events: readonly Zoomed[]
  /** The selector of the chart. */
  readonly root: string
}

/** Shows a chart in the browser, and removes it after the test. */
export async function show(chart: Chart, id = 'chart'): Promise<Shown> {
  const element = Reader.addElement()
  element.id = id
  const events: Zoomed[] = []
  const instance = mount(element, chart, { onZoom: (zoomed) => events.push(zoomed) })
  Reader.onClose(instance.destroy)
  await instance.ready
  return { chart: instance, events, root: `#${id} .sanguine` }
}

/** Waits until a chart stands still, and returns its range. */
export async function rest({ chart }: Pick<Shown, 'chart'>): Promise<Zoomed> {
  for (let frame = 0; frame < 300; frame++) {
    await Reader.nextFrame()
    const zoomed = chart.zoom()
    if (zoomed && !zoomed.isMoving) return zoomed
  }
  throw new Error('The chart does not come to rest.')
}

/** Returns the area of the marks in pixels of the element. */
export const plotOf = ({ chart }: Shown) => chart.data()!.plot

/** Returns the value of the x axis at a pixel. */
export function valueAt({ chart }: Shown, px: number): number {
  const { domain, range } = chart.data()!.axes.find(({ name }) => name === 'x')!
  return domain[0] + ((px - range[0]) / (range[1] - range[0])) * (domain[1] - domain[0])
}

/** Returns the middle of a handle in pixels of the element. */
export function handleOf({ root }: Shown, place: number): Pointer.Point {
  const box = Reader.find(root).getBoundingClientRect()
  const shapes = [...document.querySelectorAll(`${root}>svg>rect`)]
  const own = shapes.at(place - 2)!.getBoundingClientRect()
  return [own.left + own.width / 2 - box.left, own.top + own.height / 2 - box.top]
}

/** Sends touches to a chart, as a browser does for fingers. */
export function touch(root: string, kind: string, points: readonly Pointer.Point[]): boolean {
  const element = Reader.find(root)
  const box = element.getBoundingClientRect()
  const touches = points.map(([x, y]) => ({ clientX: box.left + x, clientY: box.top + y }))
  const event = new Event(kind, { bubbles: true, cancelable: true })
  return element.dispatchEvent(Object.assign(event, { touches }))
}

/** Sends one event of a wheel, and returns whether the page may scroll. */
export function wheel(root: string, at: Pointer.Point, options: WheelEventInit): boolean {
  const element = Reader.find(root)
  const box = element.getBoundingClientRect()
  const place = { clientX: box.left + at[0], clientY: box.top + at[1] }
  return element.dispatchEvent(
    new WheelEvent('wheel', { bubbles: true, cancelable: true, ...place, ...options }),
  )
}

/** Does one random thing that a reader can do. */
export async function act(shown: Shown, random: Random.Random): Promise<string> {
  const { root } = shown
  const [x, y, width, height] = plotOf(shown)
  const place = (): Pointer.Point => [x + random.below(width), y + random.below(height)]
  const kind = random.pick(['brush', 'key', 'pinch', 'select', 'swipe', 'wheel', 'wheel'])
  const at = place()
  if (kind === 'wheel')
    wheel(root, at, { ctrlKey: true, deltaY: random.pick([-120, -40, -3, 5, 60, 400]) })
  if (kind === 'swipe') wheel(root, at, { deltaX: random.below(400) - 200, deltaY: 1 })
  if (kind === 'select') await Pointer.drag(root, at, place())
  if (kind === 'brush') {
    const from = handleOf(shown, random.below(2))
    await Pointer.drag(root, from, [random.below(width + 200) - 50, from[1]])
  }
  if (kind === 'pinch') {
    const [first, second] = [place(), place()]
    touch(root, 'touchstart', [at, first])
    touch(root, 'touchmove', [second, place()])
    touch(root, 'touchend', [])
  }
  if (kind === 'key') {
    Reader.find<HTMLElement>(root).focus()
    Reader.press(random.pick(['+', '-', '+', '-', 'ArrowRight', 'Home', 'End']))
  }
  return kind
}

export const createRandom = Random.create
