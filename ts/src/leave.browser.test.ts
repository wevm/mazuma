// Marks that leave a chart stay on their way when another change arrives.
import { Marks, Morph, Scale } from 'mazuma'
import type { Chart } from 'mazuma'
import { expect, test } from 'vite-plus/test'
import * as Page from '../test/browser/motion.js'

const rows = [
  { at: 0, name: 'Ada', value: 40 },
  { at: 1, name: 'Ben', value: 80 },
  { at: 2, name: 'Cy', value: 60 },
  { at: 3, name: 'Dee', value: 30 },
]

type Rows = typeof rows

/** Adds to each value, so that every mark moves. */
const grow = (data: Rows, by: number) =>
  data.map((row) => ({ ...row, value: row.value + by }))

/** Fades the old shape out and the new one in. */
const fade = ({ from, progress, to }: Marks.Moment) => [
  ...(from ? [{ ...from, opacity: 1 - progress }] : []),
  ...(to ? [{ ...to, opacity: progress }] : []),
]

const names = { x: 'name', y: 'value' }
const places = { x: 'at', y: 'value' }
const axes = { x: { scale: Scale.linear } }
const kinds: Readonly<Record<string, (data: Rows) => Chart.Chart>> = {
  bars: (data) => ({ data, marks: [Marks.bar(names)] }),
  'bars of a function': (data) => ({
    data,
    marks: [Marks.moved(Marks.bar(names), fade)],
  }),
  dots: (data) => ({ axes, data, marks: [Marks.dot(places)] }),
  'dots of a function': (data) => ({
    axes,
    data,
    marks: [Marks.moved(Marks.dot(places), fade)],
  }),
  slices: (data) => ({
    data,
    marks: [Marks.arc({ names: 'name', value: 'value' })],
  }),
  stages: (data) => ({
    data,
    marks: [Marks.funnel({ names: 'name', value: 'value' })],
  }),
}

type Seen = { readonly box: readonly number[]; readonly opacity: number }

/** Returns the marks that a reader sees, with their boxes. */
function look(host: Element): readonly Seen[] {
  const shapes =
    Page.pictureIn(host).querySelectorAll<SVGGraphicsElement>('path,circle')
  return [...shapes].flatMap((shape) => {
    if (shape.closest('defs,clipPath')) return []
    const { height, width, x, y } = shape.getBBox()
    const opacity = Number(getComputedStyle(shape).opacity)
    return opacity > 0.02 && width > 0.5 && height > 0.5
      ? [{ box: [x, y, width, height], opacity }]
      : []
  })
}

/**
 * Returns the marks that have no partner at the same place with the same
 * opacity.
 */
function findLost(
  before: readonly Seen[],
  after: readonly Seen[],
): readonly Seen[] {
  const free = [...after]
  return before.filter(({ box, opacity }) => {
    const at = free.findIndex(
      (other) =>
        Math.abs(other.opacity - opacity) < 0.03 &&
        other.box.every((value, i) => Math.abs(value - box[i]!) < 1),
    )
    if (at >= 0) free.splice(at, 1)
    return at < 0
  })
}

test.each(Object.entries(kinds))(
  '%s that leave stay on their way when another change arrives',
  (_, toChart) => {
    const { at, host, isMoving, update } = Page.pause(toChart(rows), {
      morph: Morph.round,
      update: 1,
    })
    at(1e4)
    update(toChart(grow(rows.slice(0, 3), 2)))
    at(200)
    for (const next of [grow(rows.slice(0, 3), 9), grow(rows.slice(1, 3), 4)]) {
      const before = look(host)
      expect(before.length).toBeGreaterThanOrEqual(3)
      update(toChart(next), 200)
      expect(findLost(before, look(host))).toEqual([])
      at(200)
    }
    at(1e4)
    expect(isMoving()).toBe(false)
    expect(look(host)).toHaveLength(2)
  },
)
