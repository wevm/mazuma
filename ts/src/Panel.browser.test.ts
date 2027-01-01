import {
  Arrows,
  Axes,
  Bar,
  Chart,
  ChartFile,
  Control,
  Cursor,
  Events,
  Explore,
  Format,
  Line,
  Mode,
  Order,
  Panel,
  RuleCursor,
  Scale,
  Target,
  Tooltip,
} from '@wevm/sanguine'
import { describe, expect, test } from 'vite-plus/test'
import { commands, userEvent } from 'vite-plus/test/browser'
import * as Charts from '../test/browser/charts.js'
import * as Pointer from '../test/browser/pointer.js'
import * as Reader from '../test/browser/reader.js'
import * as Examples from '../test/examples.js'
import { open } from '../test/file.js'

/** Shows a chart, and returns the part that reads it. */
function show(
  chart: Omit<Chart.Chart, 'parts'>,
  options: Panel.create.Options = {},
) {
  const reader = Events.create()
  const host = Reader.addElement()
  const view = Chart.mount(host, {
    ...chart,
    parts: [Panel.create(options), Arrows.create(), reader],
  })
  Reader.onClose(view.destroy)
  return { ...view, ...reader, host }
}
const visits = {
  data: Examples.visits.data as Chart.Chart['data'],
  marks: [Line.create({ x: 'day', y: ['direct', 'search'] })],
}
const revenue = {
  axes: { y: { format: Format.number('$') } },
  data: Examples.revenue.data as Chart.Chart['data'],
  marks: [Bar.create({ x: 'month', y: 'revenue' })],
  title: 'Revenue',
}

const root = 'main>div'
const surface = () => Reader.find<HTMLElement>('main>div>div')
const layer = () => Reader.find<SVGElement>('main>div>svg')
const words = () => (surface().style.opacity === '1' ? surface().innerText : '')
const press = (at: Pointer.Point) =>
  commands.mouse(root, [['move', ...at], ['down'], ['up']])
/** Moves the pointer at an exact time. */
const jump = (share: number) => {
  const { height, left, top, width } = Reader.find(root).getBoundingClientRect()
  const place = { clientX: left + width * share, clientY: top + height / 2 }
  Reader.find(root).dispatchEvent(new PointerEvent('pointermove', place))
}
/** Returns the place of the panel on the card. */
const cornerOf = () => {
  const [own, card] = [surface(), Reader.find(root)].map((item) =>
    item.getBoundingClientRect(),
  )
  return [own!.left - card!.left, own!.top - card!.top] as const
}

test('a callout covers the title, and leaves it alone after the pointer', async () => {
  show(revenue)
  await commands.point(root, 0.15, 0.6)
  await expect.poll(words).toBe('Jan\n$41,200')
  const title = Reader.find<SVGElement>('main text')
  expect(title.textContent).toBe('Revenue')
  const { bottom } = surface().getBoundingClientRect()
  const bars = [...document.querySelectorAll('main path')].map((bar) =>
    bar.getBoundingClientRect(),
  )
  for (const bar of bars) expect(bar.top).toBeGreaterThan(bottom - 4)
  // A narrow card has its callout over the title.
  Reader.find<HTMLElement>('main').style.width = '260px'
  await expect
    .poll(() => Reader.find('main>div>svg:last-child').clientWidth)
    .toBe(260)
  await commands.point(root, 0.2, 0.7)
  await Pointer.leave()
  await expect.poll(words).toBe('')
  expect(Reader.find<SVGElement>('main text').style.opacity).toBe('')
})

test('a chart that leaves while its panel glides stops without an error', async () => {
  const chart = { ...visits, width: 640 }
  const host = Reader.addElement()
  host.innerHTML = Chart.toHtml(chart)
  const view = Chart.hydrate(host, { ...chart, parts: [Panel.create()] })
  jump(0.1)
  await Reader.wait(50)
  jump(0.9)
  view.destroy()
  // The page reports an error of a frame, and the test then fails.
  await Reader.wait(200)
  expect(document.querySelectorAll(root)).toHaveLength(1)
})

test('the panel glides from place to place, and never passes its goal', async () => {
  show(visits)
  jump(0.1)
  await expect.poll(words).toContain('Mon')
  await Reader.wait(400)
  const [start] = cornerOf()
  jump(0.9)
  expect(words()).toContain('Thu')
  const lefts: number[] = [start]
  for (let i = 0; i < 60; i++) {
    await Reader.nextFrame()
    lefts.push(cornerOf()[0])
  }
  const end = lefts.at(-1)!
  expect(end).toBeGreaterThan(start + 100)
  expect(lefts.some((left) => left > start + 10 && left < end - 10)).toBe(true)
  for (const [i, left] of lefts.entries())
    expect(left).toBeGreaterThanOrEqual(lefts[i - 1] ?? left)
})

test('a new position in the middle of a glide starts at the present place', async () => {
  show(visits)
  jump(0.1)
  await Reader.wait(400)
  jump(0.9)
  for (let i = 0; i < 4; i++) await Reader.nextFrame()
  const [before] = cornerOf()
  jump(0.1)
  expect(words()).toContain('Mon')
  expect(Math.abs(cornerOf()[0] - before)).toBeLessThan(0.05)
})

test('a point stays on its line on the way between two values', async () => {
  show(visits)
  jump(0.05)
  await Reader.wait(50)
  jump(0.95)
  const [path] = document.querySelectorAll<SVGPathElement>(
    'main path[fill=none]',
  )
  const point = Reader.find('main>div>svg:first-of-type>g:last-child>*')
  for (let i = 0; i < 10; i++) {
    await Reader.nextFrame()
    const [x, y] = point
      .getAttribute('transform')!
      .match(/-?[\d.]+/g)!
      .map(Number)
    const length = path!.getTotalLength()
    let far = Infinity
    for (let at = 0; at <= length; at += 0.5) {
      const own = path!.getPointAtLength(at)
      far = Math.min(far, Math.hypot(own.x - x!, own.y - y!))
    }
    expect(far).toBeLessThan(0.6)
  }
})

test('the points of a panel stay in place when a zoom closes it', async () => {
  const host = Reader.addElement()
  const view = Chart.mount(host, {
    ...visits,
    axes: Axes.zoom(),
    parts: [Panel.create(), Explore.create([Control.wheel])],
  })
  Reader.onClose(view.destroy)
  const placesOf = () =>
    [...Reader.find(`${root}>svg>g:last-child`).children].map((point) =>
      point.getAttribute('transform'),
    )
  jump(0.1)
  await Reader.wait(400)
  jump(0.9)
  Pointer.wheel(root, [300, 150], { ctrlKey: true, deltaY: -40 })
  await expect.poll(() => layer().style.opacity).toBe('0')
  const closed = placesOf()
  expect(closed).toHaveLength(2)
  for (let frame = 0; frame < 9; frame++) {
    await Reader.nextFrame()
    if (layer().style.opacity === '1') break
    expect(placesOf()).toEqual(closed)
  }
})

test('the panel jumps for a reader who prefers reduced motion', async () => {
  await commands.setMedia({ reducedMotion: 'reduce' })
  show(visits)
  jump(0.1)
  await Reader.wait(50)
  jump(0.9)
  const now = cornerOf()
  await Reader.wait(300)
  expect(cornerOf()).toEqual(now)
})

test('the values at one position have the order that the author chose', async () => {
  for (const [order, first] of [
    [Order.byName, 'direct'],
    [Order.byValue, 'search'],
  ] as const) {
    const chart = show(visits, { order })
    chart.select(0)
    expect(chart.active()!.items[0]!.name).toBe(first)
    chart.destroy()
    chart.host.remove()
  }
})

describe('a panel with a trigger', () => {
  test('a click opens the panel, and it stays until another click', async () => {
    const chart = show(visits, { trigger: Target.click })
    await Pointer.move(root, [200, 150])
    await Reader.wait(50)
    expect(chart.active()).toBeUndefined()
    await press([200, 150])
    await expect.poll(() => chart.active()?.title).toBe('Tue')
    await Pointer.move(root, [500, 150])
    await Pointer.leave()
    await Reader.wait(50)
    expect(chart.active()?.title).toBe('Tue')
    await press([610, 150])
    await expect.poll(() => chart.active()?.title).toBe('Thu')
    // A second click at the same place closes it.
    await press([610, 150])
    await expect.poll(chart.active).toBeUndefined()
    await press([610, 150])
    await expect.poll(chart.active).toBeDefined()
    await commands.mouse('body', [['move', 5, 700], ['down'], ['up']])
    await expect.poll(chart.active).toBeUndefined()
  })
})

test('the plot answers alone with this target', async () => {
  const chart = show(revenue, { target: Target.inPlot })
  await commands.point(root, 0.5, 0.05)
  await Reader.wait(50)
  expect(chart.active()).toBeUndefined()
  await commands.point(root, 0.5, 0.5)
  await expect.poll(chart.active).toBeDefined()
  await commands.point(root, 0.5, 0.98)
  await expect.poll(chart.active).toBeUndefined()
})

test('a panel with a place stays there while its values change', async () => {
  const chart = show(visits, { place: [40, 20] })
  for (const [share, title] of [
    [0.1, 'Mon'],
    [0.9, 'Thu'],
  ] as const) {
    await commands.point(root, share, 0.5)
    await expect.poll(() => chart.active()?.title).toBe(title)
    expect(cornerOf()).toEqual([40, 20])
  }
})

test('a panel follows one axis, and a line on another axis keeps its points', async () => {
  const chart = show(
    {
      axes: Axes.create({
        x: { scale: Scale.band },
        x2: { scale: Scale.linear },
      }),
      data: [
        { day: 'Mon', price: 4, share: 0, sold: 30 },
        { day: 'Tue', price: 6, share: 20, sold: 25 },
        { day: 'Wed', price: 5, share: 100, sold: 28 },
      ],
      marks: [
        Line.create({ x: 'day', y: 'sold' }),
        Line.create({ axis: { x: 'x2' }, x: 'share', y: 'price' }),
      ],
    },
    { join: Target.follow('x') },
  )
  await commands.point(root, 0.5, 0.5)
  await expect.poll(() => chart.active()?.title).toBe('Tue')
  const [sold, price] = chart.active()!.items
  expect([sold!.text, price!.text]).toEqual(['25', '6'])
  expect(price!.x).toBeLessThan(sold!.x - 50)
  // The point of the second line lies on its own value, and not below the
  // cursor.
  const points = [
    ...document.querySelectorAll('main>div>svg:first-of-type>g:last-child>*'),
  ]
  const middles = () =>
    points.map((point) => {
      const { left, width } = point.getBoundingClientRect()
      return left + width / 2 - Reader.find(root).getBoundingClientRect().left
    })
  expect(points).toHaveLength(2)
  await expect
    .poll(middles)
    .toEqual([expect.closeTo(sold!.x, 0), expect.closeTo(price!.x, 0)])
})

test('own content takes the place of the values', async () => {
  show(revenue, {
    content: ({ item, title }) => {
      const element = document.createElement('strong')
      element.textContent = `${title}: ${item.value / 1000} thousand`
      return element
    },
    cursor: Cursor.cross,
  })
  await commands.point(root, 0.15, 0.6)
  await expect.poll(words).toBe('Jan: 41.2 thousand')
  expect(layer().querySelector('path[d*=V][d*=h]')).not.toBeNull()
})

test('a row is active from the start', () => {
  show(revenue, { active: 2 })
  expect(words()).toBe('Mar\n$52,300')
})

test('the arrows move through positions, values, pages, and ends', async () => {
  const chart = show(visits)
  const input = () => Reader.find<HTMLInputElement>('main input')
  await userEvent.keyboard('{Tab}')
  await expect.poll(() => chart.active()?.title).toBe('Mon')
  expect(input().ariaValueText).toBe('Mon, direct 12, search 30')
  for (const [key, title, words] of [
    ['ArrowRight', 'Tue', 'Tue, direct 48, search 22'],
    ['ArrowDown', 'Tue', 'Tue, direct 48'],
    ['ArrowDown', 'Tue', 'Tue, search 22'],
    ['ArrowRight', 'Wed', 'Wed, search 41'],
    ['End', 'Thu', 'Thu, direct 51, search 18'],
    ['PageUp', 'Wed', 'Wed, direct 16, search 41'],
    ['Home', 'Mon', 'Mon, direct 12, search 30'],
    ['ArrowLeft', 'Mon', 'Mon, direct 12, search 30'],
  ] as const) {
    await userEvent.keyboard(`{${key}}`)
    expect(chart.active()?.title, key).toBe(title)
    expect(input().ariaValueText, key).toBe(words)
  }
  await userEvent.keyboard('{Escape}')
  expect(chart.active()).toBeUndefined()
})

test('new data keeps the position, and the end removes the panel', async () => {
  const chart = show(revenue)
  await commands.point(root, 0.15, 0.6)
  await expect.poll(words).toBe('Jan\n$41,200')
  chart.update({
    ...revenue,
    data: revenue.data.map((row) => ({ ...row, revenue: 7 })),
  })
  expect(words()).toBe('Jan\n$7')
  chart.destroy()
  expect(Reader.find('main').children).toHaveLength(1)
  expect(Reader.find('main>svg>title').textContent).toContain('Revenue')
})

test('new data without the chosen value shows every value at its position', () => {
  const chart = show(visits)
  chart.select(1, 1)
  expect(words()).toBe('Tue\ndirect\n48\nsearch\n22')
  expect(chart.active()?.item.name).toBe('search')
  chart.update({
    ...visits,
    marks: [Line.create({ x: 'day', y: 'direct' })],
  })
  expect(words()).toBe('Tue\n48')
  expect(chart.active()).toMatchObject({ index: 1, row: undefined })
})

test.for(Charts.names)(
  'a panel for straight axes shows the values of a %s too',
  async (name) => {
    const chart = open(Charts.read(name))
    const around = show(chart, { mode: Mode.around })
    const count = Number(Reader.find<HTMLInputElement>('main input').max) + 1
    const values = Array.from({ length: count }, (_, at) => {
      around.select(at)
      return around.active()
    })
    expect(values.every(Boolean)).toBe(true)
    around.destroy()
    around.host.remove()
    for (const mode of [undefined, Mode.single]) {
      const own = show(chart, { mode })
      for (const [at, value] of values.entries()) {
        own.select(at)
        expect(own.active()).toEqual(value)
      }
      // The pointer and the keys find a position without an error.
      await commands.point(root, 0.5, 0.7)
      await expect.poll(own.active).toBeDefined()
      Reader.find<HTMLInputElement>('main input').focus()
      await userEvent.keyboard('{ArrowRight}{ArrowDown}{End}')
      expect(own.active()?.index).toBe(count - 1)
      own.update(chart)
      own.destroy()
      own.host.remove()
    }
  },
)

test('a panel for straight axes finds the slice below a pointer', async () => {
  const chart = show(open(Examples.fees))
  await commands.point(root, 0.7, 0.6)
  await expect.poll(() => chart.active()?.title).toBe('Card')
  // No value of the slice is active alone.
  expect(chart.active()?.row).toBeUndefined()
})

test.for(Charts.names)('a rule leaves the picture of a %s alone', (name) => {
  const host = Reader.addElement()
  const reader = Events.create()
  const view = Chart.mount(host, {
    ...open(Charts.read(name)),
    parts: [Tooltip.create(), RuleCursor.create(), reader],
  })
  Reader.onClose(view.destroy)
  const count = host.querySelector('svg')!.childElementCount
  reader.select(0)
  expect(host.querySelector<HTMLElement>('div>div')!.style.opacity).toBe('1')
  expect(host.querySelector('svg')!.childElementCount).toBe(count)
})

test('a rule beside a panel keeps the value that a reader chose', () => {
  const reader = Events.create()
  const view = Chart.mount(Reader.addElement(), {
    ...visits,
    parts: [Panel.create(), RuleCursor.create(), reader],
  })
  Reader.onClose(view.destroy)
  reader.select(1, 1)
  expect(reader.active()?.row).toBe(1)
})

test('a chart file picks the panel that its marks need', async () => {
  const file = {
    data: [
      { day: '2026-12-01', a: 1, b: 2.5 },
      { day: '2026-12-02', a: 3, b: 4 },
    ],
    marks: [{ type: 'line', x: 'day', y: ['a', 'b'] }],
    tooltip: { cursor: 'cross', order: 'value', place: [10, 12] },
  }
  Chart.mount(Reader.addElement(), ChartFile.parse(file))
  await commands.point(root, 0.1, 0.5)
  await expect.poll(words).toBe('Dec 1, 2026\nb\n2.5\na\n1.0')
  expect(cornerOf()).toEqual([10, 12])
  // A picture has no tooltip, so only a page reports this mistake.
  const wrong = ChartFile.parse({ ...file, tooltip: { axis: 'x2' } })
  expect(() => Chart.mount(Reader.addElement(), wrong)).toThrow('tooltip.axis')
  expect(() => ChartFile.parse({ ...file, tooltip: { mode: 'one' } })).toThrow(
    'tooltip.mode',
  )
  Chart.mount(Reader.addElement(), ChartFile.parse({ ...file, tooltip: false }))
  expect(document.querySelectorAll('main:last-child>div>*')).toHaveLength(1)
})
