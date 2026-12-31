import { expect, test } from 'vitest'
import { commands, userEvent } from 'vitest/browser'
import * as Pointer from '../../../../test/browser/pointer.js'
import * as Reader from '../../../../test/browser/reader.js'
import * as Zoom from '../../../../test/browser/zoom.js'

const { all, day, days, weeks } = Zoom

test('a plain wheel scrolls the page, and a chart without zoom takes no wheel', async () => {
  const chart = await Zoom.show(days)
  const plain = await Zoom.show({ ...days, zoom: false }, 'plain')
  document.body.append(Object.assign(document.createElement('div'), { style: 'height:3000px' }))
  await Pointer.turn(chart.root, [300, 150], [0, 90])
  await expect.poll(() => window.scrollY).toBeGreaterThan(50)
  expect(chart.chart.zoom()).toMatchObject({ isZoomed: false })
  window.scrollTo(0, 0)

  expect(Zoom.wheel(chart.root, [300, 150], { deltaY: 90 })).toBe(true)
  expect(Zoom.wheel(chart.root, [300, 150], { deltaX: 90 })).toBe(true)
  expect(Zoom.wheel(plain.root, [300, 150], { ctrlKey: true, deltaY: 90 })).toBe(true)
  expect(plain.chart.zoom()).toBeUndefined()
})

test('a wheel with Control keeps the value below the pointer in its place', async () => {
  const shown = await Zoom.show(days)
  const before = Zoom.valueAt(shown, 420)
  for (let count = 0; count < 4; count++)
    Zoom.wheel(shown.root, [420, 150], { ctrlKey: true, deltaY: -20 })
  const { x } = await Zoom.rest(shown)
  // A pinch on a trackpad sends its scale as an exponent, so 80 pixels are a factor of e^0.8.
  expect((all[1] - all[0]) / (x![1] - x![0])).toBeCloseTo(Math.exp(0.8), 3)
  expect(Math.abs(Zoom.valueAt(shown, 420) - before)).toBeLessThan(day * 0.05)

  await Pointer.turn(shown.root, [420, 150], [0, -30], 'Control')
  await expect.poll(() => shown.chart.zoom()!.x![0]).toBeGreaterThan(x![0])
})

test('a swipe to the side moves an enlarged chart, and then the page', async () => {
  const shown = await Zoom.show({ ...days, zoom: { range: ['2026-01-10', '2026-02-10'] } })
  expect(Zoom.wheel(shown.root, [300, 150], { deltaX: 60 })).toBe(false)
  const { x } = await Zoom.rest(shown)
  expect(x![0]).toBeGreaterThan(Date.UTC(2026, 0, 10))
  expect(x![1] - x![0]).toBeCloseTo(31 * day, -3)

  expect(Zoom.wheel(shown.root, [300, 150], { deltaX: -5000 })).toBe(false)
  // The end of the same movement stays in the chart.
  expect(Zoom.wheel(shown.root, [300, 150], { deltaX: -50 })).toBe(false)
  expect((await Zoom.rest(shown)).x![0]).toBe(all[0])
  await Reader.wait(250)
  expect(Zoom.wheel(shown.root, [300, 150], { deltaX: -50 })).toBe(true)
})

test('a drag enlarges its area, and Escape stops it', async () => {
  const shown = await Zoom.show(days)
  const wanted = [Zoom.valueAt(shown, 150), Zoom.valueAt(shown, 400)] as const
  await Pointer.drag(shown.root, [150, 120], [400, 140], { hold: true })
  const area = Reader.find('.sg-area').getBoundingClientRect()
  expect(area.width).toBeCloseTo(250, 0)
  await userEvent.keyboard('{Escape}')
  expect(Reader.find<HTMLElement>('.sg-area').hidden).toBe(true)
  await commands.mouse(shown.root, [['up']])
  expect(shown.chart.zoom()).toMatchObject({ isZoomed: false })

  await Pointer.drag(shown.root, [150, 120], [400, 140])
  const { x } = await Zoom.rest(shown)
  expect(Math.abs(x![0] - wanted[0])).toBeLessThan(day / 100)
  expect(Math.abs(x![1] - wanted[1])).toBeLessThan(day / 100)
})

test('a short drag is a click', async () => {
  const shown = await Zoom.show(days)
  await Pointer.drag(shown.root, [150, 120], [152, 121])
  expect(shown.chart.zoom()).toMatchObject({ isMoving: false, isZoomed: false })
  expect(shown.events).toEqual([])
})

test('a drag with Shift moves the chart with the pointer', async () => {
  const shown = await Zoom.show({ ...days, zoom: { range: ['2026-02-01', '2026-03-01'] } })
  const held = Zoom.valueAt(shown, 400)
  await commands.mouse(shown.root, [['press', 'Shift']])
  await Pointer.drag(shown.root, [400, 120], [250, 140], { hold: true })
  await expect.poll(() => Math.abs(Zoom.valueAt(shown, 250) - held)).toBeLessThan(day / 20)
  await commands.mouse(shown.root, [['up'], ['release', 'Shift']])
  const { x } = await Zoom.rest(shown)
  expect(x![1] - x![0]).toBeCloseTo(28 * day, -3)
})

test('two fingers keep their values below them, and one finger reads a value', async () => {
  const shown = await Zoom.show(days)
  const { root } = shown
  // One finger scrolls the page, so the chart takes no part in it.
  expect(Zoom.touch(root, 'touchstart', [[200, 100]])).toBe(true)
  expect(Zoom.touch(root, 'touchmove', [[200, 140]])).toBe(true)

  const values = [Zoom.valueAt(shown, 250), Zoom.valueAt(shown, 350)]
  expect(Zoom.touch(root, 'touchstart', [[250, 100], [350, 100]])).toBe(false)
  expect(Zoom.touch(root, 'touchmove', [[150, 100], [450, 100]])).toBe(false)
  await expect.poll(() => Math.abs(Zoom.valueAt(shown, 150) - values[0]!)).toBeLessThan(day / 20)
  expect(Math.abs(Zoom.valueAt(shown, 450) - values[1]!)).toBeLessThan(day / 20)
  Zoom.touch(root, 'touchend', [])
  expect(await Zoom.rest(shown)).toMatchObject({ isZoomed: true })
  // The tooltip needs a new touch.
  expect(document.querySelector('.sg-on')).toBeNull()

  await commands.tap(root, 0.5, 0.4)
  await expect.poll(() => document.querySelector('.sg-on')).not.toBeNull()
})

test('a handle follows the pointer, and keeps the focus while the chart draws', async () => {
  const shown = await Zoom.show(days)
  const from = Zoom.handleOf(shown, 0)
  await Pointer.drag(shown.root, from, [from[0] + 180, from[1]], { hold: true })
  await expect.poll(() => Zoom.handleOf(shown, 0)[0]).toBeCloseTo(from[0] + 180, 0)
  const grip = document.querySelectorAll('.sg-grip')[0]
  expect(document.activeElement).toBe(grip)
  expect(shown.chart.zoom()).toMatchObject({ isMoving: true, isZoomed: true })
  await commands.mouse(shown.root, [['up']])
  await Zoom.rest(shown)
  expect(document.activeElement).toBe(grip)
  expect(Zoom.handleOf(shown, 0)[0]).toBeCloseTo(from[0] + 180, 0)

  // The part between the handles moves as one.
  const middle = (Zoom.handleOf(shown, 0)[0] + Zoom.handleOf(shown, 1)[0]) / 2
  await Pointer.drag(shown.root, [middle, from[1]], [middle - 90, from[1]])
  await Zoom.rest(shown)
  expect(Zoom.handleOf(shown, 0)[0]).toBeCloseTo(from[0] + 90, 0)
})

test('each handle has a target of 44 pixels for a finger', async () => {
  const shown = await Zoom.show({ ...days, zoom: { brush: true, range: [all[0], all[1]] } })
  for (const range of [null, ['2026-02-01', '2026-02-04']] as const) {
    shown.chart.zoom(range)
    await Zoom.rest(shown)
    const boxes = [...document.querySelectorAll('.sg-grip')].map((grip) =>
      grip.getBoundingClientRect(),
    )
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(43.9)
      expect(box.height).toBeGreaterThanOrEqual(43.9)
    }
    // Two targets never cover each other.
    expect(boxes[1]!.left - boxes[0]!.right).toBeGreaterThanOrEqual(-0.1)
  }
})

test('the keys change the range, and a screen reader hears it', async () => {
  const shown = await Zoom.show(weeks)
  Reader.find<HTMLElement>(shown.root).focus()
  await userEvent.keyboard('+')
  const near = await Zoom.rest(shown)
  expect(near.x![1] - near.x![0]).toBeLessThan(21)
  await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}')
  const moved = await Zoom.rest(shown)
  expect(moved.x![0]).toBeGreaterThan(near.x![0])
  await userEvent.keyboard('-')
  await Zoom.rest(shown)
  await userEvent.keyboard('0')
  expect(await Zoom.rest(shown)).toMatchObject({ isZoomed: false, x: [0, 29] })

  const [start, end] = [...document.querySelectorAll<HTMLElement>('[role=slider]')]
  start!.focus()
  await userEvent.keyboard('{ArrowRight}{ArrowRight}{PageUp}')
  expect(await Zoom.rest(shown)).toMatchObject({ x: [12, 29] })
  expect(start!.getAttribute('aria-valuetext')).toBe('W13')
  expect(start!.getAttribute('aria-valuenow')).toBe('12')
  await expect.poll(() => Reader.find('.sg-zoom .sg-voice').textContent).toBe('W13 – W30')
  end!.focus()
  await userEvent.keyboard('{Home}')
  // The handles never pass each other.
  expect(await Zoom.rest(shown)).toMatchObject({ x: [12, 13] })
  await userEvent.keyboard('{End}')
  expect(await Zoom.rest(shown)).toMatchObject({ x: [12, 29] })
})

test('a button and a double click show all the data again', async () => {
  const shown = await Zoom.show({ ...days, zoom: { range: ['2026-02-01', '2026-03-01'] } })
  const button = Reader.find<HTMLElement>('.sg-reset')
  expect(button.textContent).toBe('Reset')
  await Pointer.click('.sg-reset')
  expect(await Zoom.rest(shown)).toMatchObject({ isZoomed: false, x: all })
  expect(button.hidden).toBe(true)

  shown.chart.zoom(['2026-02-01', '2026-03-01'])
  await Zoom.rest(shown)
  expect(button.hidden).toBe(false)
  await commands.mouse(shown.root, [['move', 300, 150], ['down'], ['up'], ['down'], ['up']])
  Reader.find(shown.root).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  expect(await Zoom.rest(shown)).toMatchObject({ isZoomed: false })
})

test('the button for all the data covers no title and no label of an axis', async () => {
  const range = ['2026-02-01', '2026-03-01'] as const
  for (const title of ['Visits', '']) {
    const { root } = await Zoom.show({ ...days, title, zoom: { range } }, title || 'untitled')
    const button = Reader.find(root).querySelector('.sg-reset')!.getBoundingClientRect()
    for (const text of Reader.find(root).querySelectorAll('svg text')) {
      const box = text.getBoundingClientRect()
      const isApart = box.right < button.left || box.left > button.right
      expect(isApart || box.bottom < button.top || box.top > button.bottom).toBe(true)
    }
  }
})

test('a chart at rest is the picture that a server draws for the same range', async () => {
  const shown = await Zoom.show({ ...days, width: 640 })
  await Pointer.drag(shown.root, [150, 120], [400, 140])
  const { x } = await Zoom.rest(shown)
  const range = [new Date(x![0]).toISOString(), new Date(x![1]).toISOString()] as const
  shown.chart.zoom(range)
  await Zoom.rest(shown)
  const template = document.createElement('template')
  const { zoom: _, ...rest } = days
  template.innerHTML = await commands.renderChart({
    ...rest,
    width: 640,
    zoom: { brush: true, range },
  })
  const read = (root: ParentNode) =>
    [...root.querySelectorAll('.sanguine>svg:first-of-type>*')].map((shape) => shape.outerHTML)
  expect(read(document)).toEqual(read(template.content))
})

test('the value axis glides to the visible rows without a jump', async () => {
  const data = [900, 20, 25, 22, 28, 24, 26, 21].map((sales, i) => ({ day: `D${i}`, sales }))
  const shown = await Zoom.show({
    data,
    height: 320,
    marks: [{ type: 'bar', x: 'day', y: 'sales' }],
    zoom: { brush: true },
  })
  const top = () => shown.chart.data()!.axes.find(({ name }) => name === 'y')!.domain[1]
  expect(top()).toBe(1000)
  const from = Zoom.handleOf(shown, 0)
  await Pointer.drag(shown.root, from, [from[0] + 130, from[1]], { hold: true })
  const tops: number[] = []
  for (let frame = 0; frame < 60; frame++) {
    tops.push(top())
    await Reader.nextFrame()
  }
  await commands.mouse(shown.root, [['up']])
  await Zoom.rest(shown)
  expect(top()).toBe(30)
  // It only falls, and it never passes its goal.
  for (const [i, value] of tops.entries()) {
    expect(value).toBeLessThanOrEqual(tops[i - 1] ?? 1000)
    expect(value).toBeGreaterThanOrEqual(30)
  }
})

test('reduced motion shows the new range at once', async () => {
  await commands.setMedia({ reducedMotion: 'reduce' })
  const shown = await Zoom.show({ ...days, zoom: { range: ['2026-02-01', '2026-03-01'] } })
  shown.chart.zoom(null)
  await Zoom.rest(shown)
  const ranges = new Set(shown.events.map(({ x }) => String(x)))
  expect(ranges).toEqual(new Set([String(all)]))
})

test('strange ranges stay in the data', async () => {
  const shown = await Zoom.show(days)
  const [from, to] = [Date.UTC(2026, 1, 1), Date.UTC(2026, 2, 1)]
  for (const [range, wanted] of [
    [[from, to], [from, to]],
    [[to, from], [from, to]],
    [['2026-02-01', new Date(to)], [from, to]],
    [[Number.NaN, to], [all[0], to]],
    [[from, null], [from, all[1]]],
    [[-1e300, 1e300], all],
    [[1e15, 1e16], all],
    [[Number.NaN, Number.NaN], all],
    [[from, from], [from - day / 2, from + day / 2]],
    [[from, Number.POSITIVE_INFINITY], [from, all[1]]],
  ] as const) {
    shown.chart.zoom(range)
    const { x } = await Zoom.rest(shown)
    expect(Math.abs(x![0] - wanted[0]), String(range)).toBeLessThan(day / 1000)
    expect(Math.abs(x![1] - wanted[1]), String(range)).toBeLessThan(day / 1000)
  }
})

test('a chart with one row or without rows has nothing to enlarge', async () => {
  for (const [id, data] of [
    ['one', [{ orders: 5, week: 'W1' }]],
    ['none', [{ orders: null, week: null }]],
  ] as const) {
    const shown = await Zoom.show({ ...weeks, data }, id)
    Zoom.wheel(shown.root, [300, 150], { ctrlKey: true, deltaY: -90 })
    shown.chart.zoom([0, 1])
    await Pointer.drag(shown.root, [150, 120], [400, 140])
    expect(await Zoom.rest(shown)).toMatchObject({ isZoomed: false })
    shown.chart.destroy()
  }
})

test('a chart that leaves the page during a gesture stops without an error', async () => {
  for (const isDestroyed of [true, false]) {
    const shown = await Zoom.show(days, isDestroyed ? 'gone' : 'removed')
    const from = Zoom.handleOf(shown, 0)
    await Pointer.drag(shown.root, from, [from[0] + 90, from[1]], { hold: true })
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
  const shown = await Zoom.show(days)
  shown.chart.zoom(['2026-02-01', '2026-03-01'])
  const { x } = await Zoom.rest(shown)
  const data = [...(days.data as readonly object[]), { day: '2026-05-30', sales: 90 }] as never
  await shown.chart.update({ ...days, data })
  expect((await Zoom.rest(shown)).x).toEqual(x)
  await shown.chart.update({ ...days, data, zoom: { brush: true, range: ['2026-05-01', null] } })
  const next = await Zoom.rest(shown)
  expect(next.x).toEqual([Date.UTC(2026, 4, 1), Date.UTC(2026, 4, 30)])
})

test('a range that an application sends back late does not stop the next move', async () => {
  const shown = await Zoom.show(days)
  shown.chart.zoom(['2026-02-01', '2026-03-01'])
  const { x: last } = await Zoom.rest(shown)
  shown.chart.zoom(['2026-01-10', '2026-01-20'])
  shown.chart.zoom(last)
  const { x } = await Zoom.rest(shown)
  expect(x).toEqual([Date.UTC(2026, 0, 10), Date.UTC(2026, 0, 20)])
  // At rest, the same range is a new wish of the application.
  shown.chart.zoom(last)
  expect((await Zoom.rest(shown)).x).toEqual(last)
})

test('a chart that stops the zoom of one axis still moves the other', async () => {
  const shown = await Zoom.show({ ...days, zoom: { axis: 'xy' } })
  shown.chart.zoom({ x: ['2026-02-01', '2026-03-01'], y: [200, 400] })
  const { x: last } = await Zoom.rest(shown)
  await shown.chart.update({ ...days, zoom: { axis: 'x', range: ['2026-04-01', null] } })
  await Zoom.rest(shown)
  shown.chart.zoom(['2026-01-10', '2026-01-20'])
  shown.chart.zoom(last)
  expect((await Zoom.rest(shown)).x).toEqual(last)
})

test('an open end follows the rows that arrive', async () => {
  const shown = await Zoom.show(days)
  shown.chart.zoom(['2026-04-01', null])
  await Zoom.rest(shown)
  const data = [...(days.data as readonly object[]), { day: '2026-05-05', sales: 90 }] as never
  await shown.chart.update({ ...days, data })
  expect((await Zoom.rest(shown)).x).toEqual([Date.UTC(2026, 3, 1), Date.UTC(2026, 4, 5)])
})

test.each([1, 2, 3])('random gestures keep the range in the data, seed %i', async (seed) => {
  const random = Zoom.createRandom(seed)
  for (const [id, chart, full] of [
    ['days', days, all],
    ['weeks', weeks, [0, 29]],
    ['snap', { ...weeks, zoom: { brush: true, snap: true } }, [0, 29]],
  ] as const) {
    const shown = await Zoom.show(chart, id)
    for (let count = 0; count < 12; count++) {
      const kind = await Zoom.act(shown, random)
      for (const { x } of [shown.chart.zoom()!, ...shown.events]) {
        expect(x![0], kind).toBeGreaterThanOrEqual(full[0])
        expect(x![1], kind).toBeLessThanOrEqual(full[1])
        expect(x![0], kind).toBeLessThanOrEqual(x![1])
      }
    }
    await Zoom.rest(shown)
    shown.chart.zoom(null)
    expect((await Zoom.rest(shown)).x).toEqual(full)
    shown.chart.destroy()
    document.querySelector(`#${id}`)!.remove()
  }
})

test('a zoom in and the same zoom out return to the start', async () => {
  const random = Zoom.createRandom(5)
  const shown = await Zoom.show(days)
  for (let run = 0; run < 12; run++) {
    shown.chart.zoom([all[0] + 30 * day, all[0] + 80 * day])
    const { x: start } = await Zoom.rest(shown)
    const at = [120 + random.below(400), 150] as const
    const steps = Array.from({ length: 1 + random.below(5) }, () => 1 + random.below(24))
    for (const deltaY of [...steps.map((step) => -step), ...steps])
      Zoom.wheel(shown.root, at, { ctrlKey: true, deltaY })
    const { x: end } = await Zoom.rest(shown)
    expect(Math.abs(end![0] - start![0])).toBeLessThan(day / 1000)
    expect(Math.abs(end![1] - start![1])).toBeLessThan(day / 1000)
  }
})
