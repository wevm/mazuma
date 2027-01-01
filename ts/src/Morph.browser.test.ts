import {
  Arc,
  Axes,
  Funnel,
  Label,
  Morph,
  Needle,
  PolarArea,
  Treemap,
} from '@wevm/sanguine'
import type { Chart } from '@wevm/sanguine'
import { describe, expect, test } from 'vite-plus/test'
import * as Page from '../test/browser/motion.js'
import * as Random from '../test/fuzz/random.js'
import * as Outline from '../test/recharts/outline.js'

type Row = { readonly fees: number; readonly way: string }

const names = ['Card', 'Bank', 'Cash', 'Wallet', 'Check', 'Wire', 'Gift']

const toPie = (data: readonly Row[], keys: object = {}): Chart.Chart => ({
  data,
  height: 300,
  marks: [Arc.create({ gap: 0, names: 'way', value: 'fees', ...keys })],
  width: 400,
})

const pathsOf = (host: Element) =>
  [...Page.pictureIn(host).querySelectorAll<SVGPathElement>('path')].filter(
    (path) => path.getAttribute('d') && !path.closest('defs,clipPath'),
  )

/** Returns the center of a ring at rest, and a radius inside of its slices. */
function circleOf(
  host: Element,
  isHalf = false,
): readonly [x: number, y: number, far: number] {
  const boxes = pathsOf(host).map((path) => path.getBBox())
  const left = Math.min(...boxes.map(({ x }) => x))
  const right = Math.max(...boxes.map(({ width, x }) => x + width))
  const [top, reach] = [
    Math.min(...boxes.map(({ y }) => y)),
    (right - left) / 2,
  ]
  return [left + reach, top + reach, reach * (isHalf ? 0.75 : 0.8)]
}

/** Returns the degrees of a circle that no slice covers. */
function measureGap(
  host: Element,
  [x, y, radius]: ReturnType<typeof circleOf>,
): number {
  const slices = pathsOf(host)
  const point = Page.pictureIn(host).createSVGPoint()
  let open = 0
  for (let degree = 0; degree < 720; degree++) {
    // The numbers of a slice have two decimals, so a point on an edge could
    // miss both sides.
    const angle = ((degree / 2 + 0.13) * Math.PI) / 180
    point.x = x + Math.cos(angle) * radius
    point.y = y + Math.sin(angle) * radius
    if (!slices.some((slice) => slice.isPointInFill(point))) open += 0.5
  }
  return open
}

describe('a ring', () => {
  test.for([
    ['sorted', { sort: true }, 0],
    ['in the order of its data', {}, 0],
    ['half open', { end: 0, inner: 0.5, sort: true, start: 180 }, 180],
  ] as const)(
    'that is %s never opens while its slices change',
    ([, more, open]) => {
      const random = Random.create(11)
      const make = () => {
        const kept = names.filter(() => random.below(4) > 0)
        const order = kept.sort(() => random.below(3) - 1)
        const rows = order.map((way) => ({ fees: 5 + random.below(90), way }))
        return rows[1]
          ? rows
          : [
              { fees: 5, way: 'Card' },
              { fees: 9, way: 'Bank' },
            ]
      }
      const { at, host, update } = Page.pause(toPie(make(), more), {
        turn: Morph.round,
        update: 1,
      })
      at(1e4)
      const circle = circleOf(host, open > 0)
      expect(measureGap(host, circle)).toBeLessThanOrEqual(open + 1)
      let after = 1e4
      for (let i = 0; i < 12; i++) {
        update(toPie(make(), more), after)
        // Half of the changes come in the middle of the last motion.
        after = i % 2 ? 2_000 : 200
        for (let time = 0; time < after; time += 40) {
          at(time)
          expect(
            measureGap(host, circle),
            `turn ${i}, ${time} ms`,
          ).toBeLessThanOrEqual(open + 1)
        }
      }
    },
  )

  test('takes its words around the center with its slices', () => {
    const rows = (...fees: readonly number[]) =>
      fees.map((fees, i) => ({ fees, way: names[i]! }))
    const more = { label: Label.arc() }
    const { at, host, update } = Page.pause(toPie(rows(10, 90), more), {
      turn: Morph.round,
      update: 1,
    })
    at(1e4)
    const [left, top] = circleOf(host)
    const farOf = () => {
      const [text] = [...Page.pictureIn(host).querySelectorAll('text')].filter(
        (text) => text.textContent === 'Card',
      )
      return Math.hypot(
        Number(text!.getAttribute('x')) - left,
        Number(text!.getAttribute('y')) - top,
      )
    }
    const before = farOf()
    update(toPie(rows(90, 10), more))
    const middle = [100, 200, 300].map((time) => {
      at(time)
      return farOf()
    })
    at(1e4)
    const [least, most] = [Math.min(before, farOf()), Math.max(before, farOf())]
    // A straight way would come close to the center.
    for (const far of middle) {
      expect(far).toBeGreaterThan(least - 1)
      expect(far).toBeLessThan(most + 1)
    }
  })
})

test('a radar keeps its points on its loop when rows leave and arrive', () => {
  const make = (rows: readonly Row[]): Chart.Chart => ({
    axes: Axes.polar(),
    data: rows,
    marks: [PolarArea.create({ points: true, x: 'way', y: 'fees' })],
  })
  const all = [40, 80, 60, 90, 70].map((fees, i) => ({ fees, way: names[i]! }))
  const { at, host, update } = Page.pause(make(all), {
    turn: Morph.round,
    update: 1,
  })
  /** Returns the largest distance of a point from the loop. */
  const measure = () => {
    const [loop, ...rest] = Page.pictureIn(host).querySelectorAll(
      'path[stroke-width="2"]',
    )
    expect(rest).toEqual([])
    const outline = Outline.read(loop!.getAttribute('d')!)
    return Math.max(
      ...[...Page.pictureIn(host).querySelectorAll('circle')].map((dot) => {
        const [x, y] = ['cx', 'cy'].map((name) =>
          Number(dot.getAttribute(name)),
        )
        return Outline.reach([x!, y!], outline)
      }),
    )
  }
  // A row leaves, another one leaves on the way, and the first one comes back.
  for (const [rows, after] of [
    [all.slice(1), 1e4],
    [all.slice(1, 4), 200],
    [all.slice(0, 4), 200],
  ] as const) {
    update(make(rows), after)
    for (const time of [0, 100, 200]) {
      at(time)
      expect(measure()).toBeLessThan(0.1)
    }
  }
})

test('a stage of a funnel and a node of a treemap move to their new size', () => {
  const data = (first: number) => [
    { fees: first, way: 'Card' },
    { fees: 50, way: 'Bank' },
  ]
  for (const make of [
    (first: number): Chart.Chart => ({
      data: data(first),
      marks: [Funnel.create({ names: 'way', value: 'fees' })],
    }),
    (first: number): Chart.Chart => ({
      data: [],
      marks: [
        Treemap.create({ data: data(first), names: 'way', value: 'fees' }),
      ],
    }),
  ]) {
    const { at, host, isMoving, update } = Page.pause(make(100), {
      turn: Morph.round,
    })
    at(1e4)
    const read = () => {
      const shapes = Page.pictureIn(host).querySelectorAll<SVGGraphicsElement>(
        ':scope>path,:scope>rect',
      )
      return [...shapes]
        .slice(1)
        .map((shape) => shape.getBBox().width * shape.getBBox().height)
    }
    const before = read()
    const isNear = (sizes: readonly number[], others: readonly number[]) =>
      sizes.every((size, i) => Math.abs(size - others[i]!) < 30)
    update(make(30))
    expect(isNear(read(), before)).toBe(true)
    at(100)
    expect(isMoving()).toBe(true)
    const middle = read()
    at(1e4)
    expect(isNear(middle, before)).toBe(false)
    expect(isNear(middle, read())).toBe(false)
  }
})

test('a needle turns around its center to a new value', () => {
  const make = (value: number): Chart.Chart => {
    const half = { end: 0, start: 180 }
    return {
      data: [
        { fees: 40, way: 'Card' },
        { fees: 60, way: 'Bank' },
      ],
      marks: [
        Arc.create({ ...half, inner: 0.6, names: 'way', value: 'fees' }),
        Needle.create({ ...half, value }),
      ],
    }
  }
  const { at, host, isMoving, update } = Page.pause(make(0), {
    key: 'way',
    turn: Morph.round,
  })
  const tip = () => {
    const needle = pathsOf(host).at(-1)!
    const end = /L(\S+) (\S+)Z/.exec(needle.getAttribute('d')!)!
    const point = new DOMPoint(Number(end[1]), Number(end[2]))
    return point.matrixTransform(needle.getCTM()!)
  }
  const left = tip()
  update(make(100))
  at(100)
  expect(isMoving()).toBe(true)
  const middle = tip()
  at(1e4)
  const radius = (tip().x - left.x) / 2
  const far = Math.hypot(middle.x - left.x - radius, middle.y - left.y)
  expect(far).toBeCloseTo(radius, 0)
  expect(middle.y).toBeLessThan(left.y - 20)
})

test('a chart without the part for circles stands still', () => {
  const { isMoving, update } = Page.pause(toPie([{ fees: 4, way: 'Card' }]))
  expect(isMoving()).toBe(false)
  update(
    toPie([
      { fees: 9, way: 'Card' },
      { fees: 9, way: 'Bank' },
    ]),
  )
  expect(isMoving()).toBe(false)
})
