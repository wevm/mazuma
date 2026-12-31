import { type Chart, mount } from '@wevm/sanguine'
import { describe, expect, test } from 'vitest'
import { commands, userEvent } from 'vitest/browser'
import * as Pointer from '../../../../test/browser/pointer.js'
import * as Reader from '../../../../test/browser/reader.js'
import * as Recordings from '../../../../test/browser/recordings.js'
import { fees, people, visits } from '../../../../test/examples.js'

/** Shows a chart that stands still. */
async function show(chart: Chart, options: mount.Options = {}, host = Reader.addElement()) {
  const instance = mount(host, chart, { motion: false, ...options })
  Reader.onClose(instance.destroy)
  await instance.ready
  return instance
}

const press = (at: Pointer.Point) =>
  commands.mouse('.sanguine', [['move', ...at], ['down'], ['up']])

describe('a tooltip with a trigger', () => {
  test('a click opens the tooltip, and it stays until another click', async () => {
    const chart = await show({ ...visits, tooltip: { trigger: 'click' } })
    await Pointer.move('.sanguine', [200, 150])
    await Reader.wait(50)
    expect(chart.active()).toBeNull()
    await press([200, 150])
    await expect.poll(() => chart.active()?.title).toBe('Tue')
    await Pointer.move('.sanguine', [500, 150])
    await Pointer.leave()
    await Reader.wait(50)
    expect(chart.active()?.title).toBe('Tue')
    await press([610, 150])
    await expect.poll(() => chart.active()?.title).toBe('Thu')
    // A second click at the same place closes it.
    await press([610, 150])
    await expect.poll(chart.active).toBeNull()
    await press([610, 150])
    await expect.poll(chart.active).not.toBeNull()
    await userEvent.keyboard('{Escape}')
    await expect.poll(chart.active).toBeNull()
  })
})

describe('a tooltip with a target', () => {
  test('the plot answers alone', async () => {
    const chart = await show({ ...visits, tooltip: { target: 'plot' } })
    const [x, y, width, height] = chart.data()!.plot
    for (const [at, isActive] of [
      [[x + 5, y + 5], true],
      [[x + 5, y + height + 8], false],
      [[x + width - 5, y + height - 5], true],
      [[x + width / 2, y - 5], false],
    ] as const) {
      await Pointer.move('.sanguine', at)
      await expect.poll(() => chart.active() !== null).toBe(isActive)
    }
  })

  test('a slice and a dot answer alone', async () => {
    const pie = await show({ ...fees, tooltip: { target: 'mark' } })
    await Reader.point(0.7)
    await expect.poll(() => pie.active()?.title).toBe('Card')
    // The hole of the ring and the corner of the card belong to no slice.
    await Reader.point(0.5, 0.55)
    await expect.poll(pie.active).toBeNull()
    await Reader.point(0.02, 0.98)
    await expect.poll(pie.active).toBeNull()
    pie.destroy()
    document.body.replaceChildren()

    const dots = await show({ ...people, tooltip: { target: 'mark' } })
    const [left, top] = dots.data()!.stops[1]!
    await Pointer.move('.sanguine', [left, top])
    await expect.poll(dots.active).not.toBeNull()
    await Pointer.move('.sanguine', [left + 30, top + 30])
    await expect.poll(dots.active).toBeNull()
  })
})

test('the arrow keys stay free without `keys`', async () => {
  const chart = await show({ ...visits, tooltip: { keys: false } })
  await userEvent.keyboard('{Tab}')
  await expect.poll(() => chart.active()?.title).toBe('Mon')
  let isFree = false
  const note = (event: KeyboardEvent) => (isFree = !event.defaultPrevented)
  window.addEventListener('keydown', note, { once: true })
  await userEvent.keyboard('{ArrowRight}')
  await expect.poll(() => isFree).toBe(true)
  expect(chart.active()?.title).toBe('Mon')
})

test('a tooltip follows one axis, and a line on another axis keeps its points', async () => {
  const chart = await show({
    axes: { x: { type: 'category' }, x2: { type: 'linear' } },
    data: [
      { day: 'Mon', price: 4, share: 0, sold: 30 },
      { day: 'Tue', price: 6, share: 20, sold: 25 },
      { day: 'Wed', price: 5, share: 100, sold: 28 },
    ],
    marks: [
      { type: 'line', x: 'day', y: 'sold' },
      { axis: 'x2', type: 'line', x: 'share', y: 'price' },
    ],
    tooltip: { axis: 'x' },
  })
  await Reader.point(0.5)
  await Reader.reads('Tuesold25price6')
  const [sold, price] = chart.active()!.items
  expect(price!.x).toBeLessThan(sold!.x - 50)
  // The point of the second line lies on its own value, and not below the cursor.
  const points = [...document.querySelectorAll<SVGGraphicsElement>('.sg-points>*')]
  const middles = () =>
    points.map((point) => {
      const { left, width } = point.getBoundingClientRect()
      return left + width / 2 - Reader.find('.sanguine').getBoundingClientRect().left
    })
  expect(points).toHaveLength(2)
  await expect.poll(middles).toEqual([expect.closeTo(sold!.x, 0), expect.closeTo(price!.x, 0)])
})

test('a tooltip with a place stays there while its values change', async () => {
  const chart = await show({ ...visits, tooltip: { place: [40, 20] } })
  const corner = () => {
    const [panel, root] = ['.sg-panel', '.sanguine'].map((name) => {
      return Reader.find(name).getBoundingClientRect()
    })
    return [Math.round(panel!.left - root!.left), Math.round(panel!.top - root!.top)]
  }
  for (const [x, title] of [[0.1, 'Mon'], [0.9, 'Thu']] as const) {
    await Reader.point(x)
    await expect.poll(() => chart.active()?.title).toBe(title)
    expect(corner()).toEqual([40, 20])
  }
})

test('the values at one position have the order that the author chose', async () => {
  const orders = { name: ['direct', 'search'], value: ['search', 'direct'] }
  for (const [order, names] of Object.entries(orders)) {
    const chart = await show({ ...visits, tooltip: { order: order as 'name' | 'value' } })
    await Reader.point(0.05)
    await expect.poll(() => chart.active()?.items.map(({ name }) => name)).toEqual(names)
    chart.destroy()
    document.body.replaceChildren()
  }
})

test('a chart in a closed shadow tree answers as in Recharts', async () => {
  const { chart, recorded } = Recordings.read('ZIndexLayer__ShadowDomExample')
  const host = document.createElement('div')
  Reader.addElement().append(host)
  const own = document.createElement('div')
  host.attachShadow({ mode: 'closed' }).append(own)
  const instance = await show({ ...chart, tooltip: { target: 'mark' } }, {}, own)
  for (const { tooltip, x, y } of recorded.hovers) {
    await commands.mouse('main>div', [['move', x, y]])
    const [title, value] = tooltip.split(' : ')
    const wanted = tooltip ? [title, Number(value)] : [undefined, undefined]
    await expect
      .poll(() => [instance.active()?.title, instance.active()?.items[0]?.value])
      .toEqual(wanted)
    // A press inside the tree is no press beside the chart.
    await commands.mouse('main>div', [['down'], ['up']])
    await Reader.wait(20)
    expect(instance.active()?.title).toBe(wanted[0])
  }
  await commands.mouse('body', [['move', 600, 700], ['down'], ['up']])
  await expect.poll(instance.active).toBeNull()
})
