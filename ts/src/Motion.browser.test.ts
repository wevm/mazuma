import {
  Axes,
  Chart,
  ChartFile,
  Label,
  Marks,
  Morph,
  Parts,
  Scale,
  Summary,
  Theme,
} from 'mazuma'
import { describe, expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Changes from '../test/browser/changes.js'
import * as Page from '../test/browser/motion.js'
import * as Reader from '../test/browser/reader.js'
import * as Random from '../test/fuzz/random.js'
import { parts } from '../test/parity/parts.js'
import type { Json } from '../test/parity/values.js'
import * as Outline from '../test/recharts/outline.js'

type Sale = { readonly month: string; readonly sales: number }

const toSales = (...sales: readonly number[]): readonly Sale[] =>
  sales.map((value, i) => ({
    month: ['Jan', 'Feb', 'Mar', 'Apr'][i]!,
    sales: value,
  }))

/**
 * Returns bars on an axis that keeps its ends, so 100 is the height of the
 * plot.
 */
const toBars = (data: readonly Sale[]): Chart.Chart => ({
  axes: { y: { domain: [0, 100] } },
  data,
  marks: [Marks.bar({ label: Label.create(), x: 'month', y: 'sales' })],
})

/** Returns the boxes of the bars in the order of the picture. */
const boxes = (host: Element) =>
  [
    ...Page.pictureIn(host).querySelectorAll<SVGGraphicsElement>(':scope>path'),
  ].map((shape) => {
    const { height, width, x, y } = shape.getBBox()
    return { height, middle: x + width / 2, y }
  })
const heights = (host: Element) => boxes(host).map(({ height }) => height)

describe('the marks of a new chart', () => {
  test('bars grow from zero, and the application learns the start and the end', async () => {
    // A busy browser can draw few frames, so this motion is slow.
    const { events, host } = Page.show(toBars(toSales(40, 80)), { enter: 0.8 })
    expect(heights(host)).toEqual([0, 0])
    expect(events).toEqual([{ isEntry: true, isMoving: true }])
    const frames = await Changes.record(() =>
      events[1] ? undefined : heights(host),
    )
    const [small, large] = heights(host) as [number, number]
    expect(large).toBeCloseTo(small * 2, 1)
    expect(events[1]).toEqual({ isEntry: true, isMoving: false })
    expect(
      frames.some(({ value: [own] }) => own! > 1 && own! < small - 1),
    ).toBe(true)
    for (const [i, { value }] of frames.entries()) {
      // Both bars have the same share of their way, and none of them passes its
      // goal.
      expect(value[1]!).toBeCloseTo(value[0]! * 2, 0)
      expect(value[0]!).toBeLessThanOrEqual(small + 0.01)
      expect(value[0]!).toBeGreaterThanOrEqual(
        (frames[i - 1]?.value[0] ?? 0) - 0.01,
      )
    }
    expect(Page.pictureIn(host).outerHTML).toBe(
      Page.draw(host, toBars(toSales(40, 80))),
    )
  })

  test('level bars with a title grow in their rows', () => {
    const chart: Chart.Chart = {
      axes: Axes.level(),
      data: toSales(40, 80),
      height: 200,
      marks: [Marks.bar({ x: 'sales', y: 'month' })],
      title: 'Sales',
    }
    const { at, host } = Page.pause(chart)
    const middles = () =>
      [
        ...Page.pictureIn(host).querySelectorAll<SVGGraphicsElement>(
          ':scope>path',
        ),
      ].map((own) => {
        const { height, y } = own.getBBox()
        return y + height / 2
      })
    at(60)
    const before = middles()
    at(1e4)
    for (const [i, y] of middles().entries())
      expect(before[i]).toBeCloseTo(y, 1)
  })

  test('a window shows a line from its start to its end', () => {
    const marks = [Marks.line({ x: 'month', y: 'sales' })]
    const { at, host } = Page.pause({ data: toSales(4, 8, 2, 6), marks })
    const picture = Page.pictureIn(host)
    const width = () =>
      picture.querySelector('clipPath>rect')!.getAttribute('width')
    const d = picture.querySelector(':scope>path')!.getAttribute('d')
    expect(width()).toBe('0')
    at(100)
    expect(Number(width())).toBeGreaterThan(100)
    expect(picture.querySelector(':scope>path')!.getAttribute('d')).toBe(d)
    at(1000)
    const chart = { data: toSales(4, 8, 2, 6), marks }
    expect(Page.pictureIn(host).outerHTML).toBe(Page.draw(host, chart))
  })
})

describe('a chart that stands still', () => {
  test.for([
    [
      'reduced motion',
      async () => commands.setMedia({ reducedMotion: 'reduce' }),
      {},
    ],
    ['the option', async () => {}, { enter: false, update: false }],
    ['a time of zero', async () => {}, { enter: 0, update: 0 }],
  ] as const)('%s turns the motion off', async ([, prepare, options]) => {
    await prepare()
    const { events, host, view } = Page.show(toBars(toSales(40, 80)), options)
    const [small, large] = heights(host) as [number, number]
    expect(large).toBeCloseTo(small * 2, 1)
    view.update(toBars(toSales(80, 40)))
    expect(heights(host)).toEqual([large, small])
    expect(events).toEqual([])
  })

  test('a chart outside of the view stands still', () => {
    const space = Object.assign(document.createElement('div'), {
      style: 'height:3000px',
    })
    document.body.append(space)
    const { events, host } = Page.show(toBars(toSales(40, 80)))
    expect(heights(host)[0]).toBeGreaterThan(50)
    expect(events).toEqual([])
  })

  test('a chart with more than 1,000 values stands still', () => {
    const data = Array.from({ length: 1001 }, (_, i) => ({
      at: i,
      value: i % 10,
    }))
    const make = (rows: typeof data) => ({
      data: rows,
      marks: [Marks.line({ x: 'at', y: 'value' })],
    })
    const { events, view } = Page.show(make(data), { morph: Morph.lines })
    view.update(make(data.slice(0, 500)))
    expect(events).toEqual([])
    view.update(make(data.slice(0, 400)))
    expect(events).toEqual([{ isEntry: false, isMoving: true }])
  })

  test('a new width does not start a motion, and it does not end one', async () => {
    const chart = toBars(toSales(40, 80))
    const { events, host, isMoving, view } = Page.show(chart, { update: 1 })
    await expect.poll(isMoving).toBe(false)
    host.style.width = '400px'
    await expect
      .poll(() => Page.pictureIn(host).getAttribute('width'))
      .toBe('400')
    expect(events).toHaveLength(2)
    view.update(toBars(toSales(80, 40)))
    host.style.width = '500px'
    await expect
      .poll(() => Page.pictureIn(host).getAttribute('width'))
      .toBe('500')
    expect(isMoving()).toBe(true)
  })
})

describe('new data', () => {
  test('the texts have the new values before the marks move', () => {
    const own = { summary: Summary.total }
    const { at, host, update } = Page.pause({
      ...toBars(toSales(40, 80)),
      ...own,
    })
    at(1e4)
    const before = heights(host)
    const texts = () =>
      [...Page.pictureIn(host).querySelectorAll('text')].map(
        (text) => text.textContent,
      )
    expect(texts()).toContain('120')
    update({ ...toBars(toSales(70, 30)), ...own })
    expect(heights(host)[1]).toBeCloseTo(before[1]!, 1)
    expect(texts()).toContain('100')
    expect(texts()).toContain('30')
    expect(texts()).not.toContain('80')
    expect(texts()).not.toContain('120')
    at(1e4)
    at(1.1e4)
    expect(heights(host)[1]).toBeCloseTo((before[1]! / 80) * 30, 0)
  })

  test('a bar keeps its height when the rows change their order', () => {
    const rows = toSales(20, 80, 50)
    const { at, host, update } = Page.pause(toBars(rows))
    at(1e4)
    const before = boxes(host)
    update(toBars([...rows].sort((a, b) => a.sales - b.sales)))
    // The picture has its new order at once, so the second bar of it is the one
    // of March.
    const order = [0, 2, 1]
    const ways: number[] = []
    for (let time = 0; time < 500; time += 50) {
      at(time)
      const now = boxes(host)
      now.forEach(({ height }, i) =>
        expect(height).toBeCloseTo(before[order[i]!]!.height, 1),
      )
      ways.push(
        (now[1]!.middle - before[2]!.middle) /
          (before[1]!.middle - before[2]!.middle),
      )
    }
    expect(ways[0]).toBeCloseTo(0, 1)
    expect(ways.some((way) => way > 0.01 && way < 0.99)).toBe(true)
    expect(ways).toEqual([...ways].sort((a, b) => a - b))
    expect(ways.at(-1)).toBeCloseTo(1, 1)
  })

  test('the option `key` names the rows', () => {
    const make = (rows: readonly (Sale & { id: number })[]) => toBars(rows)
    const { at, host, update } = Page.pause(
      make([
        { id: 1, month: 'Jan', sales: 20 },
        { id: 2, month: 'Feb', sales: 80 },
      ]),
      { key: 'id' },
    )
    at(1e4)
    const [, tall] = boxes(host)
    // The second row has another month now, and it is the same row.
    update(
      make([
        { id: 2, month: 'March', sales: 80 },
        { id: 3, month: 'May', sales: 9 },
      ]),
    )
    const [first] = boxes(host)
    expect(first!.height).toBeCloseTo(tall!.height, 1)
    expect(first!.middle).toBeCloseTo(tall!.middle, 0)
  })
})

describe('the parts of a reader', () => {
  test('the tooltip has the new value at once, and its point stays on the line', () => {
    const make = (...sales: readonly number[]): Chart.Chart => ({
      ...toBars(toSales(...sales)),
      marks: [Marks.line({ x: 'month', y: 'sales' })],
    })
    let select = (_: number) => {}
    const spy: Chart.Part = (stage) => {
      select = (index) => void stage.select!(index)
    }
    const { at, host, update } = Page.pause(make(10, 90, 40), {}, [
      Parts.tooltip(),
      Parts.ruleCursor(),
      spy,
    ])
    at(1e4)
    select(1)
    const panel = () => host.querySelector(':scope>div>div')!.textContent
    expect(panel()).toBe('Feb\nsales  90')
    update(make(50, 20, 80))
    expect(panel()).toBe('Feb\nsales  20')
    const seen = [0, 50, 100, 200, 400].map((time) => {
      at(time)
      const picture = Page.pictureIn(host)
      const point = picture.querySelector('g>circle')!
      const path = picture.querySelector(':scope>path')!.getAttribute('d')!
      const [x, y] = ['cx', 'cy'].map((name) =>
        Number(point.getAttribute(name)),
      )
      expect(Outline.reach([x!, y!], Outline.read(path))).toBeLessThan(0.1)
      return y!
    })
    expect(seen).toEqual([...seen].sort((a, b) => a - b))
    expect(seen[4]! - seen[0]!).toBeGreaterThan(100)
  })

  test('a name keeps its color when another one leaves and comes back', () => {
    const make = (...kinds: readonly string[]): Chart.Chart => ({
      data: kinds.map((kind) => ({ kind, month: 'Jan', sales: 4 })),
      marks: [Marks.bar({ fill: 'kind', x: 'month', y: 'sales' })],
    })
    const host = Reader.addElement()
    const view = Chart.mount(host, {
      ...make('Card', 'Bank', 'Cash'),
      parts: [Parts.keepColors()],
    })
    Reader.onClose(view.destroy)
    const colors = () =>
      [...Page.pictureIn(host).querySelectorAll('path')].map((path) =>
        path.getAttribute('fill'),
      )
    const [card, bank, cash] = colors()
    view.update(make('Bank', 'Cash'))
    expect(colors()).toEqual([bank, cash])
    // A new name takes the free place, and the old one the next place.
    view.update(make('Cash', 'Coin', 'Bank'))
    expect(colors()).toEqual([cash, card, bank])
    view.update(make('Card', 'Bank', 'Coin'))
    expect(new Set(colors()).size).toBe(3)
    expect(colors().slice(1)).toEqual([bank, card])
  })
})

describe('the function that moves a mark', () => {
  test('a function moves the marks in place of the chart', () => {
    const moments: Marks.Moment[] = []
    const make = (...sales: readonly number[]): Chart.Chart => ({
      axes: { y: { domain: [0, 100] } },
      data: toSales(...sales),
      marks: [
        Marks.moved(Marks.bar({ x: 'month', y: 'sales' }), (moment) => {
          moments.push(moment)
          // An old bar leaves, and a new one takes its place.
          const { from, progress, to } = moment
          if (!from || !to) return undefined
          return [
            { ...from, opacity: 1 - progress },
            { ...to, opacity: progress },
          ]
        }),
      ],
    })
    const { at, host, update } = Page.pause(make(40, 80))
    at(1e4)
    moments.length = 0
    const before = heights(host)
    update(make(80, 40))
    expect(moments[0]).toMatchObject({
      count: 2,
      index: 0,
      isEntry: false,
      progress: 0,
    })
    expect(moments[0]!.from!.height).toBeCloseTo(before[0]!, 1)
    expect(moments[0]!.to!.height).toBeCloseTo(before[1]!, 1)
    expect(Page.pictureIn(host).querySelectorAll('path')).toHaveLength(4)
    // The next change comes in the middle, and the copies fade with it.
    at(100)
    update(make(60, 60, 60), 100)
    at(100)
    at(1e4)
    expect(Page.pictureIn(host).outerHTML).toBe(
      Page.draw(host, make(60, 60, 60)),
    )
  })
})

describe('a chart file', () => {
  const file = {
    data: toSales(40, 80),
    marks: [{ type: 'bar', x: 'month', y: 'sales' }],
  }

  test('a chart file moves, and the theme has the times', () => {
    const host = Reader.addElement()
    const view = Chart.mount(host, ChartFile.parse(file))
    Reader.onClose(view.destroy)
    expect(heights(host)).toEqual([0, 0])
    const still = Reader.addElement()
    const theme = { motion: { enter_s: 0, update_s: 0 } }
    const other = Chart.mount(still, ChartFile.parse({ ...file, theme }))
    Reader.onClose(other.destroy)
    expect(heights(still)[0]).toBeGreaterThan(50)
  })
})

describe('the parts beside a motion', () => {
  test('the panel glides with the marks, and its point stays on the line', () => {
    const make = (...sales: readonly number[]): Chart.Chart => ({
      ...toBars(toSales(...sales)),
      marks: [Marks.line({ x: 'month', y: 'sales' })],
    })
    let own!: Chart.Stage
    const spy: Chart.Part = (stage) => {
      own = stage
    }
    const { at, host, update } = Page.pause(make(10, 90, 40), {}, [
      Parts.panel(),
      spy,
    ])
    at(1e4)
    own.select!(1)
    update(make(50, 20, 80))
    const surface = host.querySelector<HTMLElement>(':scope>div>div')!
    expect(surface.textContent).toContain('20')
    const seen = [0, 50, 100, 200, 400].map((time) => {
      at(time)
      const point = host.querySelector(':scope>div>svg>g:nth-child(4)>*')!
      const [x, y] = point
        .getAttribute('transform')!
        .match(/[\d.]+/g)!
        .map(Number)
      const path = Page.pictureIn(host)
        .querySelector(':scope>path')!
        .getAttribute('d')!
      expect(Outline.reach([x!, y!], Outline.read(path))).toBeLessThan(0.1)
      return [
        y!,
        Number(/,\s*(-?[\d.]+)px/.exec(surface.style.transform)![1]),
      ] as const
    })
    for (const column of [0, 1]) {
      const way = seen.map((step) => step[column]!)
      expect(way).toEqual([...way].sort((a, b) => a - b))
      expect(way[2]!).toBeGreaterThan(way[0]! + 5)
      expect(way[2]!).toBeLessThan(way[4]! - 5)
    }
  })

  test('a zoom ends a motion, and new data moves the marks in the range of the reader', async () => {
    const make = (sales: number) => ({
      axes: { y: { domain: [0, 100] } },
      data: Array.from({ length: 20 }, (_, i) => ({
        name: `n${i}`,
        sales: sales + i,
      })),
      marks: [{ type: 'bar', x: 'name', y: 'sales' }],
      zoom: {},
    })
    let own!: Chart.Stage
    const events: Parts.Moving[] = []
    const spy: Chart.Part = (stage) => {
      own = stage
    }
    const host = Reader.addElement()
    const open = (file: object): Chart.Chart => {
      const chart = ChartFile.parse(file)
      const onMotion = (moving: Parts.Moving) => void events.push(moving)
      return {
        ...chart,
        parts: [
          ...chart.parts!.slice(0, -1),
          spy,
          Parts.motion({ onMotion, update: 1 }),
        ],
      }
    }
    const view = Chart.mount(host, open(make(10)))
    Reader.onClose(view.destroy)
    const isMoving = () => events.at(-1)?.isMoving
    expect(isMoving()).toBe(true)
    own.zoom!({ x: ['n5', 'n9'] })
    await expect.poll(isMoving).toBe(false)
    await expect
      .poll(() => own.zoom!())
      .toMatchObject({ isMoving: false, x: [5, 9] })
    const before = heights(host)
    expect(before).toHaveLength(5)
    view.update(open(make(40)))
    expect(own.zoom!()).toMatchObject({ isMoving: false, x: [5, 9] })
    expect(isMoving()).toBe(true)
    expect(heights(host)[0]).toBeCloseTo(before[0]!, 0)
    await expect.poll(isMoving).toBe(false)
    expect(heights(host)[0]).toBeGreaterThan(before[0]! * 2)
  })

  test('a picture of a server rests, and new data moves it', () => {
    const chart = toBars(toSales(40, 80))
    for (const width of [500, 400]) {
      const host = Reader.addElement()
      host.innerHTML = Chart.toHtml({ ...chart, width: 500 })
      host.style.width = `${width}px`
      const events: Parts.Moving[] = []
      const parts = [
        Parts.tooltip(),
        Parts.motion({ onMotion: (moving) => void events.push(moving) }),
      ]
      const view = Chart.hydrate(host, { ...chart, parts })
      Reader.onClose(view.destroy)
      expect(heights(host)[0]).toBeGreaterThan(20)
      expect(events).toEqual([])
      const [small, large] = heights(host)
      view.update(toBars(toSales(80, 40)))
      expect(events).toEqual([{ isEntry: false, isMoving: true }])
      expect(heights(host)[0]).toBeCloseTo(small!, 0)
      expect(heights(host)[1]).toBeCloseTo(large!, 0)
    }
  })

  test('cells keep their columns when a name comes before them', () => {
    const make = (names: readonly string[]): Chart.Chart =>
      ChartFile.parse({
        data: names.flatMap((name) =>
          ['am', 'pm'].map((part) => ({ calls: 4, name, part })),
        ),
        marks: [{ fill: 'calls', type: 'cell', x: 'name', y: 'part' }],
      })
    const { at, host, update } = Page.pause(make(['Tue', 'Wed']))
    at(1e4)
    const lefts = () =>
      [
        ...Page.pictureIn(host).querySelectorAll<SVGGraphicsElement>(
          ':scope>rect',
        ),
      ]
        .slice(1)
        .map((cell) => cell.getBBox().x)
    const before = lefts()
    update(make(['Mon', 'Tue', 'Wed']))
    // The cells of Monday come from the left, and the others start where they
    // were.
    const [first, , ...others] = lefts()
    expect(first).toBeLessThan(before[0]!)
    for (const [i, x] of others.entries()) expect(x).toBeCloseTo(before[i]!, 1)
  })
})

test('a line over a heatmap moves with its cells', () => {
  const make = (...peaks: readonly number[]): Chart.Chart => ({
    data: peaks.flatMap((peak, i) => [
      { count: i, day: `Day ${i}`, hour: '9 h', peak },
      { count: i + 1, day: `Day ${i}`, hour: '10 h', peak: null },
    ]),
    marks: [
      Marks.cell({ fill: 'count', x: 'day', y: 'hour' }),
      Marks.line({ x: 'day', y: 'peak' }),
    ],
  })
  const { at, host, update } = Page.pause(make(0, 1), { morph: Morph.lines })
  update(make(1, 0, 1))
  at(1e4)
  expect(Page.pictureIn(host).outerHTML).toBe(Page.draw(host, make(1, 0, 1)))
})

describe('new data in the middle of a motion', () => {
  test('a theme in the middle of a motion paints at once, and the marks move on', () => {
    const paint = ['#102030', '#a0b0c0'] as const
    const theme = Theme.create({ colors: { background: paint } })
    const { at, host, update } = Page.pause(toBars(toSales(20, 80)))
    at(1e4)
    update(toBars(toSales(80, 20)))
    at(60)
    const before = heights(host)
    const next = { ...toBars(toSales(80, 20)), theme }
    update(next, 60)
    expect(heights(host)).toEqual(before.map((own) => expect.closeTo(own, 1)))
    const card = Page.pictureIn(host).querySelector('rect')!
    expect(card.getAttribute('fill')).toBe(`light-dark(${paint})`)
    let [last] = before
    for (let time = 16; time < 500; time += 16) {
      at(time)
      const [height] = heights(host)
      expect(height!).toBeGreaterThanOrEqual(last! - 0.01)
      last = height
    }
    at(1e4)
    expect(Page.pictureIn(host).outerHTML).toBe(Page.draw(host, next))
  })

  test('a new goal in the middle of a motion keeps the place and the speed', () => {
    const { at, events, host, update, view } = Page.pause(toBars(toSales(10)), {
      enter: false,
      update: 1,
    })
    const low = heights(host)[0]!
    update(toBars(toSales(90)), 0)
    const [length, turn] = [1000 / 60, 14]
    const values: number[] = []
    for (let i = 0; i < 200 && events.at(-1)!.isMoving; i++) {
      if (i === turn) view.update(toBars(toSales(10)))
      at(i * length)
      values.push(heights(host)[0]!)
    }
    expect(events.map(({ isMoving }) => isMoving)).toEqual([true, true, false])
    expect(values.at(-1)).toBeCloseTo(low, 1)

    const speeds = values.slice(1).map((value, i) => value - values[i]!)
    // The bar still goes up, so it goes on for a moment before it turns.
    expect(speeds[turn]!).toBeGreaterThan(0)
    // The spring pushes with the square of its rate at most. A jump would need
    // a larger push.
    const push = low * 8 * ((2 * Math.PI * length) / 1000) ** 2
    for (const [i, speed] of speeds.entries())
      expect(Math.abs(speed - (speeds[i - 1] ?? 0))).toBeLessThan(push + 0.03)
  })

  test('a row that comes in the middle of a motion joins the line', () => {
    const make = (...sales: readonly number[]) => ({
      ...toBars(toSales(...sales)),
      marks: [Marks.line({ x: 'month', y: 'sales' })],
    })
    const { at, host, update } = Page.pause(make(10, 10, 10), {
      morph: Morph.lines,
      update: 1,
    })
    at(1e4)
    const find = () =>
      Page.pictureIn(host)
        .querySelector<SVGPathElement>(':scope>path[stroke]')!
        .getBBox()
    const { y } = find()
    update(make(90, 90, 90))
    at(1e4)
    at(1e4 + 150)
    expect(find().y).toBeLessThan(y - 20)
    update(make(50, 50, 50, 50), 200)
    // Each goal is a level line, so a step between the old end and the new row
    // has a height.
    for (let time = 0; time < 1400; time += 50) {
      at(time)
      expect(find().height).toBeLessThan(0.05)
    }
  })
})

describe('the end of a motion', () => {
  test('a chart that leaves in the middle of a motion stops its frames', async () => {
    const { events, host, isMoving, view } = Page.show(
      toBars(toSales(40, 80)),
      { update: 2 },
    )
    await expect.poll(isMoving).toBe(false)
    view.update(toBars(toSales(80, 40)))
    await Reader.wait(50)
    const native = window.requestAnimationFrame
    let count = 0
    window.requestAnimationFrame = (run) => (count++, native(run))
    try {
      view.destroy()
      expect(events.at(-1)).toEqual({ isEntry: false, isMoving: false })
      // The picture stays, and it has the new values.
      const [large, small] = heights(host) as [number, number]
      expect(large).toBeCloseTo(small * 2, 1)
      await Reader.wait(100)
      expect(count).toBe(0)
      expect(events).toHaveLength(4)
    } finally {
      window.requestAnimationFrame = native
    }
  })

  test('a page that was busy or hidden shows the end in its next frame', async () => {
    const chart = toBars(toSales(40, 80))
    const { host, isMoving } = Page.show(chart)
    await Reader.nextFrame()
    const end = performance.now() + 700
    while (performance.now() < end) Math.random()
    await Reader.nextFrame()
    await Reader.nextFrame()
    expect(isMoving()).toBe(false)
    expect(Page.pictureIn(host).outerHTML).toBe(Page.draw(host, chart))
  })
})

describe('the options of an application', () => {
  test('a clock moves the progress, and the chart gives the clock back', () => {
    let show = (_: number) => {}
    let isFree = false
    const clock = (run: (share: number) => void) => {
      show = run
      return () => {
        isFree = true
      }
    }
    const { host, view } = Page.show(toBars(toSales(40, 80)), {
      clock,
      ease: (time) => time,
    })
    expect(heights(host)).toEqual([0, 0])
    show(1)
    const [small, large] = heights(host) as [number, number]
    show(0.5)
    expect(heights(host)[1]).toBeCloseTo(large / 2, 0)
    show(0.25)
    expect(heights(host)[0]).toBeCloseTo(small / 4, 0)
    view.destroy()
    expect(isFree).toBe(true)
    show(0.1)
    expect(heights(host)).toEqual([small, large])
  })

  test('a delay holds the first step back', () => {
    const { at, events, host } = Page.pause(toBars(toSales(40, 80)), {
      delay: 0.5,
    })
    at(450)
    expect(heights(host)).toEqual([0, 0])
    at(600)
    expect(heights(host)[0]).toBeGreaterThan(5)
    at(1100)
    expect(events).toHaveLength(2)
  })

  test('an application can end a motion when it starts', () => {
    const host = Reader.addElement()
    const events: Parts.Moving[] = []
    const onMotion = (moving: Parts.Moving) => {
      events.push(moving)
      if (events.length === 3) view.update(toBars(toSales(10, 20)))
    }
    const view = Chart.mount(host, {
      ...toBars(toSales(40, 80)),
      parts: [Parts.tooltip(), Parts.motion({ enter: false, onMotion })],
    })
    Reader.onClose(view.destroy)
    view.update(toBars(toSales(80, 40)))
    expect(events).toEqual([{ isEntry: false, isMoving: true }])
  })
})

/** Returns the largest distance between the lines of two pictures. */
function measure(before: Element, after: Element): number {
  const linesOf = (svg: Element) =>
    [...svg.querySelectorAll('path[stroke][fill="none"]')].filter(
      (path) => (path as SVGElement).style.opacity === '',
    )
  const [olds, news] = [linesOf(before), linesOf(after)].map((paths) =>
    paths.map((path) => Outline.read(path.getAttribute('d')!)),
  )
  const range = [26, 560] as const
  const inside = (outline: Outline.Outline) =>
    outline.filter(([x]) => x > range[0] && x < range[1])
  return Math.max(
    0,
    ...olds!.map((old, i) => {
      const own = news![i]
      if (!own) return Infinity
      return Math.max(...inside(old).map((point) => Outline.reach(point, own)))
    }),
  )
}

describe('a line whose rows change', () => {
  const toChart = (...sales: readonly number[]): Chart.Chart => ({
    ...toBars(toSales(...sales)),
    marks: [Marks.line({ points: true, x: 'month', y: 'sales' })],
  })

  test('a line without a length on the base axis keeps its numbers', () => {
    const toPoints = (...at: readonly number[]): Chart.Chart => ({
      axes: { x: { domain: [0, 1e6], scale: Scale.linear } },
      data: at.map((x, i) => ({ x, y: i })),
      marks: [Marks.line({ x: 'x', y: 'y' })],
    })
    const { at, host, update } = Page.pause(toPoints(1, 2, 3), {
      morph: Morph.lines,
    })
    update(toPoints(1, 2, 3, 4))
    for (const time of [0, 100, 250]) {
      at(time)
      expect(Page.pictureIn(host).outerHTML).not.toContain('NaN')
    }
    at(1e4)
    expect(Page.pictureIn(host).outerHTML).toBe(
      Page.draw(host, toPoints(1, 2, 3, 4)),
    )
  })

  test('a new point appears with its line, also without the option `morph`', () => {
    const { at, host, update } = Page.pause(toChart(30, 50))
    update(toChart(30, 50, 70))
    at(100)
    const points = Page.pictureIn(host).querySelectorAll(':scope>circle')
    const shades = [...points].map((point) => (point as SVGElement).style)
    expect(shades).toHaveLength(3)
    expect(Number(shades[2]!.opacity)).toBeGreaterThan(0)
    expect(Number(shades[2]!.opacity)).toBeLessThan(1)
    at(1e4)
    expect(Page.pictureIn(host).outerHTML).toBe(
      Page.draw(host, toChart(30, 50, 70)),
    )
  })

  test('a new point stays on a line that a function moves alone', () => {
    const toMoved = (data: readonly Sale[]): Chart.Chart => ({
      ...toBars(data),
      marks: [
        Marks.moved<Marks.Moved.Line>(
          Marks.line({ points: true, x: 'month', y: 'sales' }),
          ({ progress, to }) => {
            // The points keep the motion of the chart.
            if (!to || !('points' in to)) return undefined
            const rise = 90 * (1 - progress)
            return { points: to.points.map(([x, y]) => [x, y - rise]) }
          },
        ),
      ],
    })
    const sales = toSales(10, 40, 30)
    const { at, host, update } = Page.pause(
      toMoved(sales.filter(({ month }) => month !== 'Feb')),
      { morph: Morph.lines },
    )
    update(toMoved(sales))
    for (const time of [0, 50, 100, 200]) {
      at(time)
      const picture = Page.pictureIn(host)
      const [, point] = picture.querySelectorAll(':scope>circle')
      const path = picture.querySelector(':scope>path[fill=none]')!
      const [x, y] = ['cx', 'cy'].map((name) =>
        Number(point!.getAttribute(name)),
      )
      const outline = Outline.read(path.getAttribute('d')!)
      expect(Outline.reach([x!, y!], outline)).toBeLessThan(0.1)
    }
  })

  test.for(['line', 'time', 'step'])('%s has no jump', (kind) => {
    const random = Random.create(4)
    const toChart = Page.kinds[kind]!
    // The rows keep their order, and the axis follows them.
    const all = Array.from({ length: 40 }, () => Changes.begin(random)[0]!)
    const names = [
      'Ada',
      'Ben',
      'Cy',
      'Dee',
      'Eve',
      'Fay',
      'Gus',
      'Hal',
      'Ivy',
      'Jo',
      'Kit',
      'Lou',
    ]
    const rowsOf = (from: number, count: number) =>
      names
        .slice(from, from + count)
        .map((name, i) => ({ ...all[from + i]!, name, other: 9 }))
    const { host, update } = Page.pause(toChart(rowsOf(0, 6)), {
      morph: Morph.lines,
    })
    const steps = [
      [1, 6, 1e4],
      [2, 6, 100],
      [3, 6, 100],
      [2, 8, 1e4],
      [3, 5, 90],
      [3, 8, 1e4],
    ]
    for (const [from, count, after] of steps) {
      const before = update(toChart(rowsOf(from!, count!)), after)
      const far = measure(before, Page.pictureIn(host))
      expect(far, `${from} ${count} ${after}`).toBeLessThan(0.1)
    }
  })
})

test('a chart that turns to the side in the middle of a motion moves to its new picture', () => {
  const random = Random.create(2)
  const rowsOf = (count: number, size: number) =>
    Array.from({ length: count }, (_, i) => ({
      name: `n${i}`,
      value: random.below(100) * size,
    }))
  const make = (isLevel: boolean, count: number, size: number) => {
    const [x, y] = isLevel ? ['value', 'name'] : ['name', 'value']
    const marks = ['area', 'line'].map((type) => ({
      along: isLevel ? 'x' : 'y',
      type,
      x,
      y,
    }))
    return ChartFile.parse({ data: rowsOf(count, size), height: 400, marks })
  }
  const { at, host, update } = Page.pause(make(false, 100, 0.1), {
    morph: Morph.lines,
  })
  for (let run = 0; run < 40; run++) {
    const chart = make(
      random.below(2) === 0,
      2 + random.below(60),
      random.pick([0.1, -1e7]),
    )
    update(chart, random.pick([40, 90, 1e4]))
    at(120)
    if (run % 4) continue
    at(1e4)
    expect(Page.pictureIn(host).outerHTML, `run ${run}`).toBe(
      Page.draw(host, chart),
    )
  }
})

describe('random changes of the data', () => {
  test.each(Object.keys(Page.kinds))(
    '%s ends in the picture of a new chart',
    (kind) => {
      const seed = Number(import.meta.env['VITE_SEED'] ?? 8)
      const random = Random.create(seed)
      const toChart = Page.kinds[kind]!
      let rows = Changes.begin(random)
      const { at, host, isMoving, update } = Page.pause(toChart(rows), {
        morph: { ...Morph.lines, ...Morph.round },
      })
      for (let turn = 0; turn < 40; turn++) {
        const where = `seed ${seed}, turn ${turn}`
        rows = Changes.change(random, rows)
        update(toChart(rows), random.pick([40, 90, 200, 1e4]))
        for (const time of [0, 17, 60, 150, 300]) {
          at(time)
          expect(Page.faults(host), where).toEqual([])
        }
        if (random.below(2)) continue
        at(1e4)
        expect(isMoving()).toBe(false)
        expect(Page.pictureIn(host).outerHTML, where).toBe(
          Page.draw(host, toChart(rows)),
        )
      }
    },
  )
})

describe('random charts', () => {
  const runs = Number(import.meta.env['VITE_RUNS'] ?? 10)

  // The generators of the comparison with the core know every option of each
  // part.
  const found = Number(import.meta.env['VITE_SEED'] ?? 1)
  const cases = Object.keys(parts).map((part) => [part, found, runs] as const)
  // The first seed found a chart that turned to the side in the middle of a
  // motion, and the second one found dates that lie many years apart.
  const kept = [
    ['stacks', 77, 271],
    ['areas', 78, 450],
  ] as const
  test.each([...cases, ...kept])(
    'a chart of %s becomes any other one, seed %i',
    {
      timeout: 1e8,
    },
    (part, seed, runs) => {
      const random = Random.create(seed)
      const makers = Object.values(parts).map(({ make }) => make)
      const { at, host, isMoving, update } = Page.pause(toBars(toSales(4)), {
        morph: { ...Morph.lines, ...Morph.round },
      })
      for (let run = 0; run < runs; run++) {
        const { make } = parts[part]!
        const file = make(random)
        // A card that grows cuts what is below it, so the charts have one size.
        const charts = [file, change(random, file, random.pick(makers))].map(
          open,
        )
        const [first, last] = charts as [Chart.Chart, Chart.Chart]
        // Fewer rows can leave a chart without a value for its range.
        if (charts.includes(undefined)) continue
        const where = `seed ${seed}, run ${run}`
        update(first, random.pick([90, 1e4]))
        update(last, random.pick([90, 1e4]))
        for (const time of [0, 30, 120, 250]) {
          at(time)
          const text = Page.pictureIn(host).outerHTML
          expect(
            /NaN|Infinity|undefined/.exec(text)?.[0],
            where,
          ).toBeUndefined()
        }
        if (run % 5) continue
        at(1e4)
        expect(isMoving(), where).toBe(false)
        expect(Page.pictureIn(host).outerHTML, where).toBe(
          Page.draw(host, last),
        )
      }
    },
  )
})

function open(file: Json): Chart.Chart | undefined {
  try {
    const chart = ChartFile.parse({ ...file, height: 400 })
    Chart.toSvg(chart)
    return chart
  } catch {
    return undefined
  }
}

/**
 * Returns another chart, or the same one with its rows in another order, fewer
 * rows, or values.
 */
function change(
  random: Random.Random,
  file: Json,
  make: (random: Random.Random) => Json,
): Json {
  // A tree has one object as its data.
  if (!Array.isArray(file['data'])) return make(random)
  const data = file['data'] as readonly Json[]
  const cut = random.below(data.length + 1)
  return random.pick([
    () => make(random),
    () => ({ ...file, data: data.slice(cut) }),
    () => ({ ...file, data: data.slice(0, cut) }),
    () => ({ ...file, data: [...data].reverse() }),
    () => ({
      ...file,
      data: data.map((row, i) => {
        const { name, kind, ...values } = data[(i + 1) % data.length]!
        return { ...row, ...values }
      }),
    }),
  ])()
}
