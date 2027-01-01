// Shows charts that zoom, and reads their ranges.
import { Axes, Chart, Controls, Marks, Parts, Scale } from 'mazuma'
import type { Random } from '../fuzz/random.js'
import * as Pointer from './pointer.js'
import * as Reader from './reader.js'

export const day = 864e5
/** The first and the last day of `days`. */
export const all = [Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 120)] as const

/** A line over 120 days, with a small wave on a large one. */
export const days = {
  data: Array.from({ length: 120 }, (_, i) => ({
    day: new Date(all[0] + i * day).toISOString().slice(0, 10),
    sales: Math.round(300 + 200 * Math.sin(i / 15) + 30 * Math.sin(i * 1.7)),
  })),
  height: 320,
  marks: [Marks.line({ x: 'day', y: 'sales' })],
  title: 'Sales',
} satisfies Chart.Chart

/** The values of 30 weeks. */
export const weeks = Array.from({ length: 30 }, (_, i) => ({
  orders: 20 + ((i * 37) % 50),
  week: `W${i + 1}`,
}))

/** Every way to change a range. */
export const controls: readonly Controls.Control[] = [
  Controls.drag,
  Controls.pinch,
  Controls.wheel,
  Controls.shortcuts,
  Controls.resetButton(),
]

/** Returns the axes of `days` with a range. */
export const over = (options: Axes.zoom.Options = {}): Axes.Axes =>
  Axes.zoom({ brush: Axes.brush, ...options }, { x: { scale: Scale.time } })

export type Shown = {
  readonly chart: Chart.mount.View
  /** What the chart told the application, in order. */
  readonly events: readonly Chart.Visible[]
  /** The selector of the chart. */
  readonly root: string
  readonly stage: Chart.Stage
}

/**
 * Shows a chart with a tooltip, with keys, and with controls. It leaves after
 * the test.
 */
export function show(
  chart: Chart.Chart,
  id = 'chart',
  own: readonly Controls.Control[] = controls,
  more: readonly Chart.Part[] = [],
): Shown {
  const element = Reader.addElement()
  element.id = id
  const events: Chart.Visible[] = []
  let stage!: Chart.Stage
  const find: Chart.Part = (own) => {
    stage = own
  }
  const onZoom = (visible: Chart.Visible) => events.push(visible)
  const parts = [
    Parts.tooltip(),
    Parts.explore(own, { onZoom }),
    Parts.keys(),
    ...more,
    find,
  ]
  const view = Chart.mount(element, { ...chart, parts })
  Reader.onClose(view.destroy)
  return { chart: view, events, root: `#${id}>div`, stage }
}

/** Waits until a chart stands still, and returns its range. */
export async function rest({
  stage,
}: Pick<Shown, 'stage'>): Promise<Chart.Visible> {
  for (let frame = 0; frame < 300; frame++) {
    await Reader.nextFrame()
    const visible = stage.zoom!()
    if (visible && !visible.isMoving) return visible
  }
  throw new Error('The chart does not come to rest.')
}

/** Returns the value of the level axis at a pixel. */
export function valueAt({ stage }: Shown, px: number): number {
  const {
    hi,
    lo,
    range: [from, to],
  } = stage.scene.tracks['x']!
  return lo + ((px - from) / (to - from)) * (hi - lo)
}

/** Returns the middle of a handle in pixels of the element. */
export function handleOf({ root }: Shown, place: number): Pointer.Point {
  const box = Reader.find(root).getBoundingClientRect()
  const own = [...document.querySelectorAll(`${root}>svg>rect`)].at(place - 2)!
  const { height, left, top, width } = own.getBoundingClientRect()
  return [left + width / 2 - box.left, top + height / 2 - box.top]
}

/** Returns the two handles that take the keys. */
export const grips = (root = '#chart>div') =>
  [...document.querySelectorAll<HTMLElement>(`${root} [role=slider]`)] as [
    HTMLElement,
    HTMLElement,
  ]

/** Does one random thing that a reader can do. */
export async function act(shown: Shown, random: Random): Promise<string> {
  const { root, stage } = shown
  const [x, y, width, height] = stage.scene.plot
  const place = (): Pointer.Point => [
    x + random.below(width),
    y + random.below(height),
  ]
  const kind = random.pick([
    'brush',
    'key',
    'pinch',
    'select',
    'swipe',
    'wheel',
    'wheel',
  ])
  const at = place()
  if (kind === 'wheel')
    Pointer.wheel(root, at, {
      ctrlKey: true,
      deltaY: random.pick([-120, -40, -3, 5, 60, 400]),
    })
  if (kind === 'swipe')
    Pointer.wheel(root, at, { deltaX: random.below(400) - 200, deltaY: 1 })
  if (kind === 'select') await Pointer.drag(root, at, place())
  if (kind === 'brush') {
    const from = handleOf(shown, random.below(2))
    await Pointer.drag(root, from, [random.below(width + 200) - 50, from[1]])
  }
  if (kind === 'pinch') {
    Pointer.touch(root, 'touchstart', [at, place()])
    Pointer.touch(root, 'touchmove', [place(), place()])
    Pointer.touch(root, 'touchend', [])
  }
  if (kind === 'key') {
    Reader.find<HTMLElement>(`${root} input`).focus()
    Reader.press(random.pick(['+', '-', '+', '-', 'ArrowRight', 'Home', 'End']))
  }
  return kind
}
