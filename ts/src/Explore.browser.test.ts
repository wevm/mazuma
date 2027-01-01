// The gestures, the keys, and the brush have the results that they have in the
// core.
import {
  Area,
  Axes,
  Bar,
  Cell,
  Chart,
  ChartFile,
  Control,
  Curve,
  Dot,
  Label,
  Line,
  Look,
  Scale,
  Texture,
  Words,
} from '@wevm/sanguine'
import type { Mark } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands, userEvent } from 'vite-plus/test/browser'
import * as Pointer from '../test/browser/pointer.js'
import * as Range from '../test/browser/range.js'
import * as Reader from '../test/browser/reader.js'
import * as Random from '../test/fuzz/random.js'
import { load, render as draw } from '../test/oracle.js'

const { all, day, days, over, weeks } = Range

const line = (options: Axes.zoom.Options = {}): Chart.Chart => ({
  ...days,
  axes: over(options),
})
const bars = (options: Axes.zoom.Options = {}): Chart.Chart => ({
  axes: Axes.zoom({ brush: Control.brush, ...options }),
  data: weeks,
  height: 320,
  marks: [Bar.create({ x: 'week', y: 'orders' })],
  title: 'Orders',
})

test('a plain wheel scrolls the page, and a chart without the part takes no wheel', async () => {
  const shown = Range.show(line())
  const plain = Range.show(line(), 'plain', [])
  document.body.append(
    Object.assign(document.createElement('div'), { style: 'height:3000px' }),
  )
  await Pointer.turn(shown.root, [300, 150], [0, 90])
  await expect.poll(() => window.scrollY).toBeGreaterThan(50)
  expect(shown.stage.zoom!()).toMatchObject({ isZoomed: false })
  window.scrollTo(0, 0)

  expect(Pointer.wheel(shown.root, [300, 150], { deltaY: 90 })).toBe(true)
  expect(Pointer.wheel(shown.root, [300, 150], { deltaX: 90 })).toBe(true)
  expect(
    Pointer.wheel(plain.root, [300, 150], { ctrlKey: true, deltaY: 90 }),
  ).toBe(true)
})

test('a wheel with Control keeps the value below the pointer in its place', async () => {
  const shown = Range.show(line())
  const before = Range.valueAt(shown, 420)
  for (let count = 0; count < 4; count++)
    Pointer.wheel(shown.root, [420, 150], { ctrlKey: true, deltaY: -20 })
  const { x } = await Range.rest(shown)
  // A pinch on a trackpad sends its scale as an exponent, so 80 pixels are a
  // factor of e^0.8.
  expect((all[1] - all[0]) / (x![1] - x![0])).toBeCloseTo(Math.exp(0.8), 3)
  expect(Math.abs(Range.valueAt(shown, 420) - before)).toBeLessThan(day * 0.05)

  await Pointer.turn(shown.root, [420, 150], [0, -30], 'Control')
  await expect.poll(() => shown.stage.zoom!()!.x![0]).toBeGreaterThan(x![0])
})

test('a swipe to the side moves an enlarged chart, and then the page', async () => {
  const shown = Range.show(line({ range: ['2026-01-10', '2026-02-10'] }))
  expect(Pointer.wheel(shown.root, [300, 150], { deltaX: 60 })).toBe(false)
  const { x } = await Range.rest(shown)
  expect(x![0]).toBeGreaterThan(Date.UTC(2026, 0, 10))
  expect(x![1] - x![0]).toBeCloseTo(31 * day, -3)

  expect(Pointer.wheel(shown.root, [300, 150], { deltaX: -5000 })).toBe(false)
  // The end of the same movement stays in the chart.
  expect(Pointer.wheel(shown.root, [300, 150], { deltaX: -50 })).toBe(false)
  expect((await Range.rest(shown)).x![0]).toBe(all[0])
  await Reader.wait(250)
  expect(Pointer.wheel(shown.root, [300, 150], { deltaX: -50 })).toBe(true)
})

test('a drag enlarges its area, and Escape stops it', async () => {
  const shown = Range.show(line())
  const wanted = [Range.valueAt(shown, 150), Range.valueAt(shown, 400)] as const
  await Pointer.drag(shown.root, [150, 120], [400, 140], { hold: true })
  const areaOf = () => {
    const own = [...document.querySelectorAll<HTMLElement>(`${shown.root} div`)]
    return own.find(({ style }) => style.borderWidth === '0px 1px')!
  }
  expect(areaOf().getBoundingClientRect().width).toBeCloseTo(250, 0)
  await userEvent.keyboard('{Escape}')
  expect(areaOf().hidden).toBe(true)
  await commands.mouse(shown.root, [['up']])
  expect(await Range.rest(shown)).toMatchObject({ isZoomed: false })

  await Pointer.drag(shown.root, [150, 120], [400, 140])
  const { x } = await Range.rest(shown)
  expect(Math.abs(x![0] - wanted[0])).toBeLessThan(day / 100)
  expect(Math.abs(x![1] - wanted[1])).toBeLessThan(day / 100)
})

test('a short drag is a click', async () => {
  const shown = Range.show(line())
  await Pointer.drag(shown.root, [150, 120], [152, 121])
  expect(shown.stage.zoom!()).toMatchObject({
    isMoving: false,
    isZoomed: false,
  })
  expect(shown.events).toEqual([])
})

test('a drag with Shift moves the chart with the pointer', async () => {
  const shown = Range.show(line({ range: ['2026-02-01', '2026-03-01'] }))
  const held = Range.valueAt(shown, 400)
  await commands.mouse(shown.root, [['press', 'Shift']])
  await Pointer.drag(shown.root, [400, 120], [250, 140], { hold: true })
  await expect
    .poll(() => Math.abs(Range.valueAt(shown, 250) - held))
    .toBeLessThan(day / 20)
  await commands.mouse(shown.root, [['up'], ['release', 'Shift']])
  const { x } = await Range.rest(shown)
  expect(x![1] - x![0]).toBeCloseTo(28 * day, -3)
})

test('two fingers keep their values below them, and one finger reads a value', async () => {
  const shown = Range.show(line())
  const { root } = shown
  // One finger scrolls the page, so the chart takes no part in it.
  expect(Pointer.touch(root, 'touchstart', [[200, 100]])).toBe(true)
  expect(Pointer.touch(root, 'touchmove', [[200, 140]])).toBe(true)

  const values = [Range.valueAt(shown, 250), Range.valueAt(shown, 350)]
  expect(
    Pointer.touch(root, 'touchstart', [
      [250, 100],
      [350, 100],
    ]),
  ).toBe(false)
  expect(
    Pointer.touch(root, 'touchmove', [
      [150, 100],
      [450, 100],
    ]),
  ).toBe(false)
  await expect
    .poll(() => Math.abs(Range.valueAt(shown, 150) - values[0]!))
    .toBeLessThan(day / 20)
  expect(Math.abs(Range.valueAt(shown, 450) - values[1]!)).toBeLessThan(
    day / 20,
  )
  Pointer.touch(root, 'touchend', [])
  expect(await Range.rest(shown)).toMatchObject({ isZoomed: true })
})

test('a handle follows the pointer, and keeps the focus while the chart draws', async () => {
  const shown = Range.show(line())
  const from = Range.handleOf(shown, 0)
  await Pointer.drag(shown.root, from, [from[0] + 180, from[1]], { hold: true })
  await expect
    .poll(() => Range.handleOf(shown, 0)[0])
    .toBeCloseTo(from[0] + 180, 0)
  const [grip] = Range.grips()
  expect(document.activeElement).toBe(grip)
  expect(shown.stage.zoom!()).toMatchObject({ isMoving: true, isZoomed: true })
  await commands.mouse(shown.root, [['up']])
  await Range.rest(shown)
  expect(document.activeElement).toBe(grip)
  expect(Range.handleOf(shown, 0)[0]).toBeCloseTo(from[0] + 180, 0)

  // The part between the handles moves as one.
  const middle = (Range.handleOf(shown, 0)[0] + Range.handleOf(shown, 1)[0]) / 2
  await Pointer.drag(shown.root, [middle, from[1]], [middle - 90, from[1]])
  await Range.rest(shown)
  expect(Range.handleOf(shown, 0)[0]).toBeCloseTo(from[0] + 90, 0)
})

test('a finger reaches a handle from 22 pixels, and never the one past the middle', async () => {
  const shown = Range.show(line({ range: ['2026-02-01', '2026-02-10'] }))
  const [low, high] = [Range.handleOf(shown, 0), Range.handleOf(shown, 1)]
  const track = Range.grips()[0].parentElement!
  expect(track.getBoundingClientRect().height).toBe(44)
  const box = Reader.find(shown.root).getBoundingClientRect()
  const press = (x: number, y: number) => {
    const place = { clientX: box.left + x, clientY: box.top + y }
    // A finger of a test has no pointer that an element can capture.
    track.setPointerCapture = () => {}
    const own = { ...place, bubbles: true, pointerId: 9, pointerType: 'touch' }
    track.dispatchEvent(new PointerEvent('pointerdown', own))
    track.dispatchEvent(new PointerEvent('pointerup', own))
    return Range.grips().indexOf(document.activeElement as HTMLElement)
  }
  expect(press(low[0] - 21, low[1] - 21)).toBe(0)
  expect(press(high[0] + 21, high[1] + 21)).toBe(1)
  const middle = (low[0] + high[0]) / 2
  expect(press(middle - 2, low[1])).toBe(0)
  expect(press(middle + 2, low[1])).toBe(1)
})

test('the keys change the range, and a screen reader hears it', async () => {
  const shown = Range.show(bars())
  Reader.find<HTMLElement>(`${shown.root} input`).focus()
  await userEvent.keyboard('+')
  const near = await Range.rest(shown)
  expect(near.x![1] - near.x![0]).toBeLessThan(21)
  await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}')
  const moved = await Range.rest(shown)
  expect(moved.x![0]).toBeGreaterThan(near.x![0])
  await userEvent.keyboard('-')
  await Range.rest(shown)
  await userEvent.keyboard('0')
  expect(await Range.rest(shown)).toMatchObject({ isZoomed: false, x: [0, 29] })

  const [start, end] = Range.grips()
  start.focus()
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{PageUp}')
  expect(await Range.rest(shown)).toMatchObject({ x: [12, 29] })
  expect(start.ariaValueText).toBe('W13')
  expect(start.ariaValueNow).toBe('12')
  expect(Reader.find(`${shown.root} [aria-live]`).textContent).toBe('W13 – W30')
  end.focus()
  await userEvent.keyboard('{Home}')
  // The handles never pass each other.
  expect(await Range.rest(shown)).toMatchObject({ x: [12, 13] })
  await userEvent.keyboard('{End}')
  expect(await Range.rest(shown)).toMatchObject({ x: [12, 29] })
})

test('the active value stays active, and the arrows continue at it', async () => {
  const shown = Range.show(bars())
  const input = Reader.find<HTMLInputElement>(`${shown.root} input`)
  const panel = () =>
    [...document.querySelectorAll<HTMLElement>(`${shown.root}>div`)].find(
      ({ style }) => style.whiteSpace === 'pre',
    )!
  input.focus()
  await userEvent.keyboard('{Home}')
  for (let count = 0; count < 15; count++)
    await userEvent.keyboard('{ArrowRight}')
  expect(panel().textContent).toContain('W16')
  await userEvent.keyboard('+')
  await Range.rest(shown)
  expect(panel().textContent).toContain('W16')
  expect(panel().style.opacity).toBe('1')
  await userEvent.keyboard('{ArrowRight}')
  expect(panel().textContent).toContain('W17')
})

test('a button and a double click show all the data again', async () => {
  const shown = Range.show(line({ range: ['2026-02-01', '2026-03-01'] }))
  const button = Reader.find<HTMLElement>(`${shown.root} button`)
  expect(button.textContent).toBe('Reset')
  await Pointer.click(`${shown.root} button`)
  expect(await Range.rest(shown)).toMatchObject({ isZoomed: false, x: all })
  expect(button.checkVisibility()).toBe(false)

  shown.stage.zoom!(['2026-02-01', '2026-03-01'])
  await Range.rest(shown)
  expect(button.checkVisibility()).toBe(true)
  Reader.find(shown.root).dispatchEvent(
    new MouseEvent('dblclick', { bubbles: true }),
  )
  expect(await Range.rest(shown)).toMatchObject({ isZoomed: false })
})

test('the button covers no title and no label of an axis', () => {
  const axes = over({ range: ['2026-02-01', '2026-03-01'] })
  for (const title of ['Visits', '']) {
    const { root } = Range.show({ ...days, axes, title }, title || 'untitled')
    const button = Reader.find(`${root} button`).getBoundingClientRect()
    for (const text of document.querySelectorAll(`${root}>svg text`)) {
      const box = text.getBoundingClientRect()
      const isApart = box.right < button.left || box.left > button.right
      expect(
        isApart || box.bottom < button.top || box.top > button.bottom,
      ).toBe(true)
    }
  }
})

test('a chart at rest is the picture that the core draws for the same range', async () => {
  const file = {
    data: days.data,
    height: 320,
    marks: [{ type: 'line' as const, x: 'day', y: 'sales' }],
    title: 'Sales',
    width: 640,
  }
  const shown = Range.show(line())
  Reader.find<HTMLElement>('#chart').style.width = '640px'
  await expect.poll(() => shown.stage.scene.width).toBe(640)
  await Pointer.drag(shown.root, [150, 120], [400, 140])
  const { x } = await Range.rest(shown)
  await load()
  const chart = { ...file, zoom: { brush: true, range: x! } }
  expect(Chart.toSvg(ChartFile.parse(chart))).toBe(draw(chart))
  const texts = (root: ParentNode) =>
    [...root.querySelectorAll('text,path,rect')].map((own) => [
      own.textContent,
      Math.round(Number(own.getAttribute('x')) * 100),
      own.getAttribute('d'),
    ])
  const template = document.createElement('template')
  template.innerHTML = draw(chart)
  expect(texts(document.querySelector(`${shown.root}>svg`)!)).toEqual(
    texts(template.content),
  )
})

test('the value axis glides to the visible rows without a jump', async () => {
  const data = [900, 20, 25, 22, 28, 24, 26, 21].map((orders, i) => ({
    orders,
    week: `D${i}`,
  }))
  const shown = Range.show({ ...bars(), data })
  const top = () => shown.stage.scene.tracks['y']!.hi
  expect(top()).toBe(1000)
  const from = Range.handleOf(shown, 0)
  await Pointer.drag(shown.root, from, [from[0] + 130, from[1]], { hold: true })
  const tops: number[] = []
  for (let frame = 0; frame < 60; frame++) {
    tops.push(top())
    await Reader.nextFrame()
  }
  await commands.mouse(shown.root, [['up']])
  await Range.rest(shown)
  expect(top()).toBe(30)
  // It only falls, and it never passes its goal.
  for (const [i, value] of tops.entries()) {
    expect(value).toBeLessThanOrEqual(tops[i - 1] ?? 1000)
    expect(value).toBeGreaterThanOrEqual(30)
  }
})

test('reduced motion shows the new range at once', async () => {
  await commands.setMedia({ reducedMotion: 'reduce' })
  const shown = Range.show(line({ range: ['2026-02-01', '2026-03-01'] }))
  shown.stage.zoom!(null)
  await Range.rest(shown)
  expect(new Set(shown.events.map(({ x }) => String(x)))).toEqual(
    new Set([String(all)]),
  )
})

test('strange ranges stay in the data', async () => {
  const shown = Range.show(line())
  const [from, to] = [Date.UTC(2026, 1, 1), Date.UTC(2026, 2, 1)]
  for (const [range, wanted] of [
    [
      [from, to],
      [from, to],
    ],
    [
      [to, from],
      [from, to],
    ],
    [
      ['2026-02-01', new Date(to)],
      [from, to],
    ],
    [
      [Number.NaN, to],
      [all[0], to],
    ],
    [
      [from, null],
      [from, all[1]],
    ],
    [[-1e300, 1e300], all],
    [[1e15, 1e16], all],
    [[Number.NaN, Number.NaN], all],
    [
      [from, from],
      [from - day / 2, from + day / 2],
    ],
    [
      [from, Number.POSITIVE_INFINITY],
      [from, all[1]],
    ],
  ] as const) {
    shown.stage.zoom!(range)
    const { x } = await Range.rest(shown)
    expect(Math.abs(x![0] - wanted[0]), String(range)).toBeLessThan(day / 1000)
    expect(Math.abs(x![1] - wanted[1]), String(range)).toBeLessThan(day / 1000)
  }
})

test('a chart with one row or without rows has nothing to enlarge', async () => {
  for (const [id, data] of [
    ['one', [{ orders: 5, week: 'W1' }]],
    ['none', []],
  ] as const) {
    const shown = Range.show({ ...bars(), data }, id)
    Pointer.wheel(shown.root, [300, 150], { ctrlKey: true, deltaY: -90 })
    shown.stage.zoom!([0, 1])
    await Pointer.drag(shown.root, [150, 120], [400, 140])
    expect(await Range.rest(shown)).toMatchObject({ isZoomed: false })
    shown.chart.destroy()
  }
})

test('a chart that leaves the page during a gesture stops without an error', async () => {
  for (const isDestroyed of [true, false]) {
    const shown = Range.show(line(), isDestroyed ? 'gone' : 'removed')
    const from = Range.handleOf(shown, 0)
    await Pointer.drag(shown.root, from, [from[0] + 90, from[1]], {
      hold: true,
    })
    if (isDestroyed) shown.chart.destroy()
    document.querySelector(`#${isDestroyed ? 'gone' : 'removed'}`)!.remove()
    await commands.mouse('body', [['move', 300, 300], ['up']])
    await Reader.wait(200)
    const count = shown.events.length
    await Reader.wait(100)
    expect(shown.events).toHaveLength(count)
  }
})

test('new data keeps the range of the reader, and a new range replaces it', async () => {
  const shown = Range.show(line())
  shown.stage.zoom!(['2026-02-01', '2026-03-01'])
  const { x } = await Range.rest(shown)
  const data = [...days.data, { day: '2026-05-30', sales: 90 }]
  shown.chart.update({ ...line(), data })
  expect((await Range.rest(shown)).x).toEqual(x)
  shown.chart.update({ ...line({ range: ['2026-05-01', null] }), data })
  const next = await Range.rest(shown)
  expect(next.x).toEqual([Date.UTC(2026, 4, 1), Date.UTC(2026, 4, 30)])
})

test('an open end follows the rows that arrive', async () => {
  const shown = Range.show(line())
  shown.stage.zoom!(['2026-04-01', null])
  await Range.rest(shown)
  shown.chart.update({
    ...line(),
    data: [...days.data, { day: '2026-05-05', sales: 90 }],
  })
  expect((await Range.rest(shown)).x).toEqual([
    Date.UTC(2026, 3, 1),
    Date.UTC(2026, 4, 5),
  ])
})

test('a range that an application sends back late does not stop the next move', async () => {
  const shown = Range.show(line())
  shown.stage.zoom!(['2026-02-01', '2026-03-01'])
  const { x: last } = await Range.rest(shown)
  const wanted = { x: [Date.UTC(2026, 0, 10), Date.UTC(2026, 0, 20)] }
  shown.stage.zoom!(['2026-01-10', '2026-01-20'])
  shown.stage.zoom!(last!)
  expect(await Range.rest(shown)).toMatchObject(wanted)
  // An application that holds the range in its state draws the chart with it.
  shown.stage.zoom!(['2026-02-01', '2026-03-01'])
  await Range.rest(shown)
  shown.stage.zoom!(['2026-01-10', '2026-01-20'])
  shown.chart.update(line({ range: last }))
  expect(await Range.rest(shown)).toMatchObject(wanted)
  // At rest, the same range is a new wish of the application.
  shown.stage.zoom!(last!)
  expect((await Range.rest(shown)).x).toEqual(last)
})

test('another chart moves this one at once, and the wait for it has an end', async () => {
  const shown = Range.show(line())
  const heard: unknown[] = []
  shown.stage.zoomed = (visible) => heard.push(visible)
  const wanted = [Date.UTC(2026, 1, 1), Date.UTC(2026, 2, 1)] as const
  expect(shown.stage.zoom!(wanted, true)).toMatchObject({
    isMoving: true,
    x: wanted,
  })
  await Reader.wait(100)
  expect(shown.stage.zoom!()).toMatchObject({ isMoving: true })
  expect(await Range.rest(shown)).toMatchObject({ isZoomed: true, x: wanted })
  expect(heard).toEqual([])
  shown.stage.zoom!(null)
  await Range.rest(shown)
  expect(heard.length).toBeGreaterThan(0)
})

test('a mark that adds its values while it draws adds them once in each frame', async () => {
  // Points and cells do so, because a line below them decides the base axis.
  const late: Mark.Mark = (scene) => () => {
    const [base, values] = scene.sources[0]!
    scene.sources.push([base, values, []])
  }
  const shown = Range.show({ ...line(), marks: [...days.marks, late] })
  const { data } = shown.stage.scene
  for (let count = 0; count < 4; count++) {
    Pointer.wheel(shown.root, [420, 150], { ctrlKey: true, deltaY: -20 })
    await Reader.nextFrame()
    await Reader.nextFrame()
    expect(shown.stage.scene.sources).toHaveLength(2)
    // A part that compares two drawings sees the rows and the marks of the
    // application.
    expect(shown.stage.scene.data).toBe(data)
    expect(shown.stage.scene.marks).toContain(late)
  }
  await Range.rest(shown)
  expect(shown.stage.scene.sources).toHaveLength(2)
})

test('a frame of a gesture has the shapes of a drawing with its range', async () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({
    calls: 10 + ((i * 37) % 50),
    hour: i,
    name: `n${i}`,
    size: 2 ** (i % 7),
  }))
  const place = { x: 'hour', y: 'size' }
  const scales = { x: { scale: Scale.linear }, y: { scale: Scale.linear } }
  const names = { x: 'name', y: 'calls' }
  const fill = Look.create({
    texture: Texture.gradient({ stops: [[0], [1, null, 0.2]] }),
  })
  type Case = readonly [
    axes: Chart.Chart['axes'],
    mark: Mark.Mark,
    x: readonly [number, number],
  ]
  const charts: Readonly<Record<string, Case>> = {
    area: [
      Axes.create(),
      Area.create({
        ...names,
        curve: Curve.basis,
        label: Label.create(),
        look: fill,
      }),
      [2, 7],
    ],
    cell: [
      Axes.create(),
      Cell.create({ fill: Scale.color('calls'), x: 'name' }),
      [2, 7],
    ],
    dot: [
      Axes.create(scales),
      Dot.create({
        ...place,
        fill: Scale.color('calls'),
        label: Label.create(),
      }),
      [1.5, 8.2],
    ],
    log: [
      Axes.create({ x: { scale: Scale.linear }, y: { scale: Scale.log } }),
      Line.create({ ...place, curve: Curve.natural }),
      [1.5, 8.2],
    ],
    text: [Axes.create(scales), Words.create(place), [1.5, 8.2]],
  }
  for (const [name, [own, mark, x]] of Object.entries(charts)) {
    const chart = { data: rows, height: 320, marks: [mark], width: 640 }
    const shown = Range.show(
      { ...chart, axes: Axes.zoom({ axis: 'x' }, own) },
      name,
      [],
    )
    for (const range of [[x[0], x[1] + 1], x] as const) {
      // Another chart moves this one, so its next frame has the whole range.
      shown.stage.zoom!({ x: range }, true)
      await Reader.nextFrame()
      await Reader.nextFrame()
      const still = Chart.layout({
        ...chart,
        axes: Axes.zoom({ axis: 'x', range: { x: range } }, own),
      })
      const [frame, wanted] = [shown.stage.scene, still].map(({ shapes }) =>
        shapes.map((shape) => JSON.stringify(shape.slice(0, 3))),
      )
      expect(frame, name).toEqual(wanted)
    }
  }
})

test('both axes zoom, and a drag along one of them selects a part of that axis', async () => {
  const shown = Range.show(line({ axis: 'xy' }))
  await Pointer.drag(shown.root, [150, 120], [400, 122])
  const { x, y } = await Range.rest(shown)
  expect(x![0]).toBeGreaterThan(all[0])
  expect(y).toEqual(shown.stage.scene.zoom!.axes[1]!.full)
  shown.stage.zoom!({ y: [200, 400] })
  expect(await Range.rest(shown)).toMatchObject({ x, y: [200, 400] })
})

test.each([1, 2, 3])(
  'random gestures keep the range in the data, seed %i',
  async (seed) => {
    const random = Random.create(seed)
    for (const [id, chart, full] of [
      ['days', line(), all],
      ['weeks', bars(), [0, 29]],
      ['snap', bars({ snap: true }), [0, 29]],
    ] as const) {
      const shown = Range.show(chart, id)
      for (let count = 0; count < 12; count++) {
        const kind = await Range.act(shown, random)
        for (const { x } of [shown.stage.zoom!()!, ...shown.events]) {
          expect(x![0], kind).toBeGreaterThanOrEqual(full[0])
          expect(x![1], kind).toBeLessThanOrEqual(full[1])
          expect(x![0], kind).toBeLessThanOrEqual(x![1])
        }
      }
      await Range.rest(shown)
      shown.stage.zoom!(null)
      expect((await Range.rest(shown)).x).toEqual(full)
      shown.chart.destroy()
      document.querySelector(`#${id}`)!.remove()
    }
  },
)

test('a zoom in and the same zoom out return to the start', async () => {
  const random = Random.create(5)
  const shown = Range.show(line())
  for (let run = 0; run < 12; run++) {
    shown.stage.zoom!([all[0] + 30 * day, all[0] + 80 * day])
    const { x: start } = await Range.rest(shown)
    const at = [120 + random.below(400), 150] as const
    const steps = Array.from(
      { length: 1 + random.below(5) },
      () => 1 + random.below(24),
    )
    for (const deltaY of [...steps.map((step) => -step), ...steps])
      Pointer.wheel(shown.root, at, { ctrlKey: true, deltaY })
    const { x: end } = await Range.rest(shown)
    expect(Math.abs(end![0] - start![0])).toBeLessThan(day / 1000)
    expect(Math.abs(end![1] - start![1])).toBeLessThan(day / 1000)
  }
})

test('a chart file brings the controls that it names', async () => {
  const file = {
    data: weeks,
    marks: [{ type: 'bar', x: 'week', y: 'orders' }],
    zoom: { by: ['wheel'], range: ['W5', 'W9'], reset: 'Everything' },
  }
  const view = Chart.mount(Reader.addElement(), ChartFile.parse(file))
  Reader.onClose(view.destroy)
  expect(Reader.find('main button').textContent).toBe('Everything')
  const texts = () =>
    [...document.querySelectorAll('main svg text')].map(
      (own) => own.textContent,
    )
  expect(texts()).toContain('W5')
  expect(texts()).not.toContain('W10')
  await Pointer.click('main button')
  await expect.poll(texts).toContain('W26')
})
