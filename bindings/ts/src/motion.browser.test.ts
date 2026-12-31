import { bar, type Chart, line, type Moment, type Moving, mount } from '@wevm/sanguine'
import { hydrate } from '@wevm/sanguine/client'
import { describe, expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as Motion from '../../../test/browser/motion.js'
import * as Reader from '../../../test/browser/reader.js'
import * as Random from '../../../test/fuzz/random.js'
import * as Moves from '../../../test/recharts/moves.js'
import * as Outline from '../../../test/recharts/outline.js'

type Sale = { readonly month: string; readonly sales: number }

const toSales = (...sales: readonly number[]): readonly Sale[] =>
  sales.map((value, i) => ({ month: ['Jan', 'Feb', 'Mar', 'Apr'][i]!, sales: value }))

/** Returns bars on an axis that keeps its ends, so 100 is the height of the plot. */
const toBars = (data: readonly Sale[]): Chart => ({
  axes: { y: { domain: [0, 100] } },
  data,
  marks: [bar({ label: true, x: 'month', y: 'sales' })],
})

/** Shows a chart, and collects what it says about its motion. */
async function show(chart: Chart, options: mount.Options = {}, host = Reader.addElement()) {
  const events: Moving[] = []
  const instance = mount(host, chart, { ...options, onMotion: (moving) => events.push(moving) })
  Reader.onClose(instance.destroy)
  await instance.ready
  const rest = () =>
    expect.poll(() => events.at(-1)?.isMoving, { interval: 8 }).toBe(false)
  return { chart: instance, events, host, rest }
}

/** Returns the boxes of the bars in the order of the picture. */
const boxes = (host: Element) =>
  [...Motion.pictureIn(host).querySelectorAll<SVGGraphicsElement>(':scope>path')].map((shape) => {
    const { height, width, x, y } = shape.getBBox()
    return { height, middle: x + width / 2, y }
  })

const heights = (host: Element) => boxes(host).map(({ height }) => height)

describe('the marks of a new chart', () => {
  test('bars grow from zero, and the application learns the start and the end', async () => {
    const { events, host, rest } = await show(toBars(toSales(40, 80)))
    // The first picture and the first frame come in one task, so nothing flashes.
    expect(heights(host)).toEqual([0, 0])
    expect(events).toEqual([{ isEntry: true, isMoving: true }])
    const frames = await Motion.record(() => (events[1] ? undefined : heights(host)))
    const [small, large] = heights(host) as [number, number]
    expect(large).toBeCloseTo(small * 2, 1)
    expect(events[1]).toEqual({ isEntry: true, isMoving: false })
    expect(frames.some(({ value: [own] }) => own! > 1 && own! < small - 1)).toBe(true)
    for (const [i, { value }] of frames.entries()) {
      // Both bars have the same share of their way, and none of them passes its goal.
      expect(value[1]!).toBeCloseTo(value[0]! * 2, 0)
      expect(value[0]!).toBeLessThanOrEqual(small + 0.01)
      expect(value[0]!).toBeGreaterThanOrEqual((frames[i - 1]?.value[0] ?? 0) - 0.01)
    }
    await rest()
    expect(Motion.pictureIn(host).querySelector('[clip-path],[opacity]')).toBeNull()
  })

  test('a chart from a server keeps its picture when the client starts', async () => {
    const chart = toBars(toSales(40, 80, 20))
    const host = Reader.addElement()
    host.innerHTML = await commands.renderChart(chart)
    const events: Moving[] = []
    const before = Motion.pictureIn(host).outerHTML
    const instance = hydrate(host, { chart, onMotion: (moving) => events.push(moving) })
    Reader.onClose(instance.destroy)
    await instance.ready
    await Reader.wait(100)
    expect(Motion.pictureIn(host).outerHTML).toBe(before)
    expect(events).toEqual([])

    // New data moves the marks from the picture of the server.
    const [first] = heights(host)
    await instance.update(toBars(toSales(90, 80, 20)))
    expect(events).toEqual([{ isEntry: false, isMoving: true }])
    expect(heights(host)[0]).toBeCloseTo(first!, 1)
    await expect.poll(() => events.length).toBe(2)
    expect(heights(host)[0]).toBeCloseTo((first! / 40) * 90, 0)
  })
})

describe('a chart that stands still', () => {
  test.for([
    ['reduced motion', async () => commands.setMedia({ reducedMotion: 'reduce' }), {}],
    ['the option', async () => {}, { motion: false }],
    ['a time of zero', async () => {}, { motion: { enter: 0, update: 0 } }],
  ] as const)('%s turns the motion off', async ([, prepare, options]) => {
    await prepare()
    const { chart, events, host } = await show(toBars(toSales(40, 80)), options)
    const [small, large] = heights(host) as [number, number]
    expect(large).toBeCloseTo(small * 2, 1)
    await chart.update(toBars(toSales(80, 40)))
    expect(heights(host)).toEqual([large, small])
    expect(events).toEqual([])
  })

  test('a chart outside of the view stands still', async () => {
    const space = Object.assign(document.createElement('div'), { style: 'height:3000px' })
    document.body.append(space)
    const { events, host } = await show(toBars(toSales(40, 80)))
    expect(heights(host)[0]).toBeGreaterThan(50)
    expect(events).toEqual([])
  })

  test('a chart with more than 1,000 values stands still', async () => {
    const data = Array.from({ length: 1001 }, (_, i) => ({ at: i, value: i % 10 }))
    const make = (rows: typeof data) => ({ data: rows, marks: [line({ x: 'at', y: 'value' })] })
    const { chart, events } = await show(make(data))
    await chart.update(make(data.slice(0, 500)))
    expect(events).toEqual([])
    await chart.update(make(data.slice(0, 400)))
    expect(events).toEqual([{ isEntry: false, isMoving: true }])
  })
})

describe('new data', () => {
  test('the texts have the new values before the marks move', async () => {
    const own = { summary: 'total', tooltip: true } as const
    const { chart, host, rest } = await show({ ...toBars(toSales(40, 80)), ...own })
    await rest()
    chart.select(1)
    await Reader.reads('Feb80')
    const before = heights(host)
    expect(Reader.texts()).toContain('120')
    await chart.update({ ...toBars(toSales(70, 30)), ...own })
    expect(heights(host)[1]).toBeCloseTo(before[1]!, 1)
    expect(document.querySelector('.sg-panel')!.textContent).toBe('Feb30')
    expect(Reader.texts()).toContain('30')
    expect(Reader.texts()).not.toContain('80')
    const total = [...Motion.pictureIn(host).querySelectorAll('text')].filter(
      (text) => text.textContent === '100' && Number(text.getAttribute('font-size')) > 20,
    )
    expect(total.map((text) => text.getAttribute('opacity'))).toEqual([null])
    // The copy of the active bar moves with the bar.
    await expect.poll(() => heights(host)[1], { interval: 8 }).toBeLessThan(before[1]! - 1)
    const copy = document.querySelector<SVGGraphicsElement>('.sg-cursor>g>path')!
    expect(copy.getBBox().height).toBeCloseTo(heights(host)[1]!, 1)
    await rest()
    await Reader.reads('Feb30')
  })

  test('a bar keeps its height when the rows change their order', async () => {
    const rows = toSales(20, 80, 50)
    const { chart, events, host, rest } = await show(toBars(rows), { motion: { update: 0.2 } })
    await rest()
    const before = boxes(host)
    await chart.update(toBars([...rows].sort((a, b) => a.sales - b.sales)))
    // The picture has its new order at once, so the second bar of it is the one of March.
    const order = [0, 2, 1]
    const frames = await Motion.record(() => (events.length < 4 ? boxes(host) : undefined))
    const [first, last] = [before[2]!.middle, before[1]!.middle]
    const ways = frames.map(({ value }) => (value[1]!.middle - first) / (last - first))
    expect(ways.some((way) => way > 0.01 && way < 0.99)).toBe(true)
    for (const { value } of frames)
      value.forEach(({ height }, i) => expect(height).toBeCloseTo(before[order[i]!]!.height, 1))
    expect(frames[0]!.value.map(({ middle }) => middle)).toEqual(
      order.map((i) => expect.closeTo(before[i]!.middle, 0)),
    )
    expect(boxes(host)[1]!.middle).toBeCloseTo(before[1]!.middle, 1)
  })

  test('the option `key` names the rows', async () => {
    const make = (rows: readonly (Sale & { id: number })[]) => toBars(rows)
    const { chart, host, rest } = await show(
      make([{ id: 1, month: 'Jan', sales: 20 }, { id: 2, month: 'Feb', sales: 80 }]),
      { motion: { key: 'id', update: 0.2 } },
    )
    await rest()
    const [, tall] = boxes(host)
    // The second row has another month now, and it is the same row.
    await chart.update(
      make([{ id: 2, month: 'March', sales: 80 }, { id: 3, month: 'May', sales: 9 }]),
    )
    const [first] = boxes(host)
    expect(first!.height).toBeCloseTo(tall!.height, 1)
    expect(first!.middle).toBeCloseTo(tall!.middle, 0)
  })
})

describe('new data in the middle of a motion', () => {
  test('a new goal in the middle of a motion keeps the place and the speed', async () => {
    const time = Moves.drive()
    Reader.onClose(time.stop)
    const { chart, events, host } = await show(toBars(toSales(10)), {
      motion: { enter: false, update: 1 },
    })
    const low = heights(host)[0]!
    await chart.update(toBars(toSales(90)))
    const [length, turn] = [1000 / 60, 14]
    const values: number[] = []
    for (let i = 0; i < 200 && events.at(-1)!.isMoving; i++) {
      if (i === turn) await chart.update(toBars(toSales(10)))
      time.at(i * length)
      values.push(heights(host)[0]!)
    }
    expect(events.map(({ isMoving }) => isMoving)).toEqual([true, true, false])
    expect(values.at(-1)).toBeCloseTo(low, 1)

    const speeds = values.slice(1).map((value, i) => value - values[i]!)
    // The bar still goes up, so it goes on for a moment before it turns.
    expect(speeds[turn]!).toBeGreaterThan(0)
    // The spring pushes with the square of its rate at most. A jump would need a larger push.
    const push = low * 8 * ((2 * Math.PI * length) / 1000) ** 2
    for (const [i, speed] of speeds.entries())
      expect(Math.abs(speed - (speeds[i - 1] ?? 0))).toBeLessThan(push + 0.03)
  })

  test('a row that comes in the middle of a motion joins the line', async () => {
    const make = (...sales: readonly number[]) => ({
      ...toBars(toSales(...sales)),
      marks: [line({ x: 'month', y: 'sales' })],
    })
    const { chart, events, host, rest } = await show(make(10, 10, 10), { motion: { update: 1 } })
    await rest()
    const find = () =>
      Motion.pictureIn(host).querySelector<SVGPathElement>(':scope>path[stroke]')!.getBBox()
    const { y } = find()
    await chart.update(make(90, 90, 90))
    await expect.poll(() => find().y, { interval: 8 }).toBeLessThan(y - 20)
    await chart.update(make(50, 50, 50, 50))
    expect(events).toHaveLength(4)
    // Each goal is a level line, so a step between the old end and the new row has a height.
    const frames = await Motion.record(() => (events.length < 5 ? find().height : undefined))
    expect(frames.length).toBeGreaterThan(1)
    expect(Math.max(...frames.map(({ value }) => value))).toBeLessThan(0.05)
  })
})

describe('the end of a motion', () => {
  test('a zoom in the middle of a motion ends the motion', async () => {
    const make = (k: number): Chart => ({
      data: Array.from({ length: 30 }, (_, i) => ({ at: i, value: (i * k) % 17 })),
      marks: [{ type: 'line', x: 'at', y: 'value' }],
      zoom: true,
    })
    const { chart, events, host, rest } = await show(make(3), { motion: { update: 2 } })
    await rest()
    await chart.update(make(5))
    await Reader.wait(50)
    expect(events.at(-1)?.isMoving).toBe(true)
    chart.zoom({ x: [5, 12] })
    expect(events.at(-1)?.isMoving).toBe(false)
    await expect.poll(() => chart.zoom()!.isMoving).toBe(false)
    await expect.poll(() => Motion.pictureIn(host).querySelector('g')).toBeNull()
    const own = { ...make(5), zoom: { range: { x: [5, 12] as const } } }
    expect(chart.data()!.zoom!.axes[0]!.slice(3, 5)).toEqual([5, 12])
    expect(Motion.pictureIn(host).outerHTML).toBe(await Motion.draw(host, own))
  })

  test('a chart that leaves in the middle of a motion stops its frames', async () => {
    const { chart, events, host, rest } = await show(toBars(toSales(40, 80)), {
      motion: { update: 2 },
    })
    await rest()
    await chart.update(toBars(toSales(80, 40)))
    await Reader.wait(50)
    const native = window.requestAnimationFrame
    let count = 0
    window.requestAnimationFrame = (run) => (count++, native(run))
    try {
      chart.destroy()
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
    const { chart, events, host } = await show(toBars(toSales(40, 80)))
    await Reader.nextFrame()
    const end = performance.now() + 700
    while (performance.now() < end) Math.random()
    await Reader.nextFrame()
    await Reader.nextFrame()
    expect(events.at(-1)?.isMoving).toBe(false)
    expect(Motion.pictureIn(host).outerHTML).toBe(
      await Motion.draw(host, toBars(toSales(40, 80))),
    )
    chart.destroy()
  })
})

describe('the options of an application', () => {
  test('a clock moves the progress, and the chart gives the clock back', async () => {
    let show_: ((share: number) => void) | undefined
    let isFree = false
    const { chart, host } = await show(toBars(toSales(40, 80)), {
      motion: {
        clock: (run) => {
          show_ = run
          return () => {
            isFree = true
          }
        },
        curve: 'linear',
      },
    })
    expect(heights(host)).toEqual([0, 0])
    show_!(1)
    const [small, large] = heights(host) as [number, number]
    show_!(0.5)
    expect(heights(host)[1]).toBeCloseTo(large / 2, 0)
    show_!(0.25)
    expect(heights(host)[0]).toBeCloseTo(small / 4, 0)
    chart.destroy()
    expect(isFree).toBe(true)
    show_!(0.1)
    expect(heights(host)).toEqual([small, large])
  })

  test('a function turns the time into the progress', async () => {
    let show_ = (_: number) => {}
    const clock = (run: (share: number) => void) => ((show_ = run), () => {})
    const curve = (time: number) => (time < 0.5 ? 0.25 : 1)
    const { host } = await show(toBars(toSales(40, 80)), { motion: { clock, curve } })
    show_(0.3)
    const [first] = heights(host)
    show_(0.8)
    expect(heights(host)[0]).toBeCloseTo(first! * 4, 0)
  })

  test('a shape of an application reads the progress', async () => {
    const seen: (number | undefined)[] = []
    const { rest } = await show({
      data: toSales(40),
      marks: [
        bar({
          shape: ({ height, motion, x, y }) => {
            seen.push(motion?.progress)
            return `<rect x="${x}" y="${y}" width="9" height="${height}"/>`
          },
          x: 'month',
          y: 'sales',
        }),
      ],
    })
    await rest()
    const shares = seen.filter((share) => share !== undefined)
    expect(shares.some((share) => share > 0 && share < 1)).toBe(true)
    expect(shares[0]).toBe(0)
    expect(shares).toEqual([...shares].sort((a, b) => a - b))
    // At rest, there is no motion to read.
    expect(seen.at(-1)).toBeUndefined()
  })
})

describe('the function that moves a mark', () => {
  test('a function moves the marks in place of the chart', async () => {
    const moments: Moment<'bar'>[] = []
    const make = (...sales: readonly number[]): Chart => ({
      axes: { y: { domain: [0, 100] } },
      data: toSales(...sales),
      marks: [
        bar({
          motion: (moment) => {
            moments.push(moment)
            // An old bar leaves, and a new one takes its place.
            const { from, progress, to } = moment
            if (!from || !to) return undefined
            return [{ ...from, opacity: 1 - progress }, { ...to, opacity: progress }]
          },
          x: 'month',
          y: 'sales',
        }),
      ],
    })
    const { chart, host, rest } = await show(make(40, 80), { motion: { update: 0.2 } })
    await rest()
    moments.length = 0
    const before = heights(host)
    await chart.update(make(80, 40))
    expect(moments[0]).toMatchObject({ count: 2, index: 0, isEntry: false, progress: 0 })
    expect(moments[0]!.from!.height).toBeCloseTo(before[0]!, 1)
    expect(moments[0]!.to!.height).toBeCloseTo(before[1]!, 1)
    expect(Motion.pictureIn(host).querySelectorAll('path')).toHaveLength(4)
    await rest()
    expect(Motion.pictureIn(host).outerHTML).toBe(await Motion.draw(host, make(80, 40)))
  })
})

describe('other charts', () => {
  test('another theme keeps the card whole', async () => {
    const own = toBars(toSales(40, 80))
    const { chart, events, host, rest } = await show(own)
    await rest()
    const theme = { card: { edge: 1 }, colors: { background: '#1C4F96' } }
    const next: Chart = { ...toBars(toSales(80, 40)), theme }
    await chart.update(next)
    expect(events.at(-1)?.isMoving).toBe(true)
    const card = Motion.pictureIn(host).querySelector<SVGGraphicsElement>(':scope>rect')!
    expect(['clip-path', 'opacity'].map((name) => card.getAttribute(name))).toEqual([null, null])
    const { width } = card.getBBox()
    await rest()
    expect(Math.abs(card.getBBox().width - width)).toBeLessThan(2)
  })

  // The test draws each shared chart twice, so it has more time than the others.
  test('a chart that becomes any other one ends in its picture', { timeout: 60_000 }, async () => {
    const random = Random.create(3)
    const { chart, events, host, rest } = await show(toBars(toSales(40, 80)), {
      motion: { enter: 0.03, update: 0.03 },
    })
    await rest()
    const frames = Motion.watch(host)
    for (const [name, original] of Motion.shared) {
      // A card that grows cuts what is below it, so these charts have one size.
      const own = { ...original, height: 400, width: undefined } as Chart
      // The rows change their order, so each chart also moves to its own data.
      const data = Array.isArray(own.data) ? [...own.data].reverse() : own.data
      for (const next of [own, { ...own, data } as Chart]) {
        await chart.update(next)
        if (random.below(3) === 0) continue
        await expect.poll(() => events.at(-1)?.isMoving, { interval: 8 }).not.toBe(true)
        expect(Motion.pictureIn(host).outerHTML, name).toBe(await Motion.draw(host, next))
      }
    }
    expect(frames.stop().faults).toEqual([])
  })
})

describe('round charts', () => {
  test('a radar keeps its points on its loop when rows leave and arrive', async () => {
    let step = (_: number) => {}
    const clock = (run: (share: number) => void) => ((step = run), () => {})
    const make = (rows: readonly Sale[]): Chart => ({
      coordinates: { type: 'polar' },
      data: rows,
      marks: [{ points: true, type: 'area', x: 'month', y: 'sales' }],
    })
    const rows = [...toSales(40, 80, 60, 90), { month: 'May', sales: 70 }]
    const { chart, host } = await show(make(rows), { motion: { clock } })
    /** Returns the largest distance of a point from the loop. */
    const measure = () => {
      const loops = Motion.pictureIn(host).querySelectorAll('path[stroke-width="2"]')
      expect(loops).toHaveLength(1)
      const loop = Outline.read(loops[0]!.getAttribute('d')!)
      const dots = [...Motion.pictureIn(host).querySelectorAll('circle')]
      const far = dots.map((dot) => {
        const [x, y] = ['cx', 'cy'].map((name) => Number(dot.getAttribute(name)))
        return Outline.reach([x!, y!], loop)
      })
      return Math.max(...far)
    }
    step(1)
    // A row leaves, another one leaves on the way, and the first one comes back.
    for (const next of [rows.slice(1), rows.slice(1, 4), rows.slice(0, 4)]) {
      await chart.update(make(next))
      step(0)
      expect(measure()).toBeLessThan(0.1)
      step(0.4)
      expect(measure()).toBeLessThan(0.1)
    }
  })

  test.each(['pie', 'radar', 'rings', 'rose', 'sunburst'])(
    'the core draws the last frame of the %s as it draws the picture',
    async (kind) => {
      const chart = Motion.kinds[kind]!(Motion.begin(Random.create(5)))
      let step = (_: number) => {}
      const clock = (run: (share: number) => void) => ((step = run), () => {})
      const { host } = await show(chart, { motion: { clock } })
      const read = () =>
        [...Motion.pictureIn(host).querySelectorAll(':scope>path')].map((shape) =>
          Outline.read(shape.getAttribute('d')!),
        )
      step(0.5)
      const middle = read()
      step(1)
      const last = read()
      host.innerHTML = await Motion.draw(host, chart)
      const rest = [...host.querySelectorAll('svg>path')].map((shape) =>
        Outline.read(shape.getAttribute('d')!),
      )
      expect(last.map((own, i) => Outline.distance(own, rest[i]!) < 0.05)).not.toContain(false)
      expect(middle.map((own, i) => Outline.distance(own, rest[i]!) < 0.05)).toContain(false)
    },
  )
})

describe('random changes of the data', () => {
  test.each(Object.keys(Motion.kinds))('%s ends in the picture of a new chart', async (kind) => {
    const seed = Number(import.meta.env['VITE_SEED'] ?? 8)
    const random = Random.create(seed)
    const toChart = Motion.kinds[kind]!
    const host = Reader.addElement()
    const events: Moving[] = []
    let rows = Motion.begin(random)
    const chart = mount(host, toChart(rows), {
      motion: { enter: 0.04, update: 0.06 },
      onMotion: (moving) => events.push(moving),
    })
    Reader.onClose(chart.destroy)
    await chart.ready
    const isMoving = () => events.at(-1)?.isMoving
    await expect.poll(isMoving, { interval: 8 }).toBe(false)

    const frames = Motion.watch(host)
    for (let turn = 0; turn < 12; turn++) {
      // Half of the changes come in the middle of the last motion.
      const changes = 1 + random.below(3)
      for (let i = 0; i < changes; i++) {
        rows = Motion.change(random, rows)
        await chart.update(toChart(rows))
        if (i < changes - 1) await Reader.wait(random.below(50))
      }
      await expect.poll(isMoving, { interval: 8 }).not.toBe(true)
      const where = `seed ${seed}, turn ${turn}`
      const picture = await Motion.draw(host, toChart(rows))
      expect(Motion.pictureIn(host).outerHTML, where).toBe(picture)
    }
    const { count, faults } = frames.stop()
    expect(count).toBeGreaterThan(1)
    expect(faults).toEqual([])
  })
})
