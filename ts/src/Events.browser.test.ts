import {
  Area,
  Bar,
  Chart,
  ChartFile,
  Events as Events_,
  Keys,
  Line,
  Mark,
  Panel,
  Tooltip,
} from '@wevm/sanguine'
import { afterAll, beforeAll, expect, test } from 'vite-plus/test'
import { commands, page, userEvent } from 'vite-plus/test/browser'
import * as Pointer from '../test/browser/pointer.js'
import * as Reader from '../test/browser/reader.js'
import * as Examples from '../test/examples.js'
import * as Events from '../test/recharts/events.js'

const root = 'main>div'

/** Shows a chart in its own width, with a part that listens. */
function show(chart: Chart.Chart, options: Events_.create.Options = {}) {
  const host = Reader.addElement()
  host.style.width = `${chart.width ?? 640}px`
  const reader = Events_.create(options)
  const parts = [...(chart.parts ?? [Panel.create()]), reader]
  const view = Chart.mount(host, { ...chart, parts })
  Reader.onClose(view.destroy)
  return { ...view, ...reader }
}

/** Touches the chart with fingers at an exact time. */
function touch(
  type: string,
  places: readonly (readonly [number, number])[],
): void {
  const element = Reader.find(root)
  const { left, top } = element.getBoundingClientRect()
  const touches = places.map(([x, y]) => ({
    clientX: left + x,
    clientY: top + y,
  }))
  // Firefox and WebKit on a computer have no constructor for a touch.
  element.dispatchEvent(
    Object.assign(new Event(type, { bubbles: true }), { touches }),
  )
}

beforeAll(() => page.viewport(960, 800))
afterAll(() => page.viewport(688, 800))

test('each event tells what Recharts tells', async () => {
  const { chart } = Events.read('AreaChart__AreaChartWithCustomEvents')
  const seen: {
    points: Events_.Pointed['points']
    title: string | null
    type: string
  }[] = []
  const note = ({ active, points }: Events_.Pointed, event: Event) =>
    seen.push({ points, title: active?.title ?? null, type: event.type })
  const names = [
    'click',
    'contextmenu',
    'dblclick',
    'mousedown',
    'mouseenter',
    'mouseleave',
    'mousemove',
    'mouseup',
    'touchend',
    'touchmove',
    'touchstart',
  ]
  // The whole card answers without `target`, and Recharts answers in the plot
  // alone.
  show(ChartFile.parse({ ...chart, tooltip: { target: 'plot' } }), {
    on: Object.fromEntries(names.map((name) => [name, note])),
  })
  for (const step of Events.calls) {
    seen.length = 0
    if (step.do.startsWith('touch')) {
      // A finger moves a pointer as well.
      if (step.at) {
        const { left, top } = Reader.find(root).getBoundingClientRect()
        const place = { clientX: left + step.at[0], clientY: top + step.at[1] }
        Reader.find(root).dispatchEvent(new PointerEvent('pointermove', place))
      }
      touch(step.do.toLowerCase(), step.at ? [step.at] : [])
    } else if (step.do === 'move') await Pointer.move(root, step.at!)
    else if (step.do === 'leave') await Pointer.leave()
    else if (step.do === 'right') await commands.mouse(root, [['context']])
    else if (step.do === 'double') await commands.mouse(root, [['double']])
    else await commands.mouse(root, [step.do === 'down' ? ['down'] : ['up']])
    // Recharts sends one more move after a click, and it knows no position when
    // a touch starts.
    const wanted = step.calls
      .filter(({ type }) => step.do === 'move' || type !== 'mousemove')
      .map(({ points, title, type }) => ({ points, title, type }))
    await expect
      .poll(() => seen.length, { message: step.do })
      .toBeGreaterThanOrEqual(wanted.length)
    const own = seen.filter(
      ({ type }) => step.do === 'move' || type !== 'mousemove',
    )
    const sort = (all: typeof seen) =>
      all.map((call) => JSON.stringify(call)).sort()
    if (step.do === 'touchStart') for (const call of own) call.title = null
    // Firefox moves the pointer before it enters the element, so a position is
    // active already.
    for (const call of own) if (call.type === 'mouseenter') call.title = null
    if (step.do === 'leave')
      for (const call of [...own, ...wanted]) call.points = []
    expect(sort(own), step.do).toEqual(sort(wanted))
  }
})

test('a function stops the menu of a right click', async () => {
  const { chart } = Events.read('AreaChart__PreventRightClickExample')
  show(ChartFile.parse(chart), {
    on: { contextmenu: (_, event) => event.preventDefault() },
  })
  const menus: boolean[] = []
  const listeners = new AbortController()
  Reader.onClose(() => listeners.abort())
  const note = (event: Event) => {
    menus.push(event.defaultPrevented)
    event.preventDefault()
  }
  window.addEventListener('contextmenu', note, listeners)
  for (const { at, isPrevented } of Events.menus) {
    menus.length = 0
    await commands.mouse(root, [['move', ...at], ['context']])
    await expect.poll(() => menus).toEqual([isPrevented])
  }
})

test('a click finds the bar below the pointer, and nothing beside all bars', async () => {
  // The bars of a chart file grow, and a click meets them at rest.
  await commands.setMedia({ reducedMotion: 'reduce' })
  const { chart } = Events.read('BarChart__BarChartWithCustomizedEvent')
  const active = new Set<number>()
  const rows: (number | null)[] = []
  const opacities = () =>
    [
      ...document.querySelectorAll<SVGElement>('main>div>svg:last-child>path'),
    ].map((_, row) => (active.has(row) ? 1 : 0.5))
  show(ChartFile.parse(chart), {
    on: {
      click({ mark }) {
        rows.push(mark?.row ?? null)
        if (!mark) return
        if (!active.delete(mark.row!)) active.add(mark.row!)
      },
    },
  })
  for (const { at, opacity, row } of Events.bars) {
    await commands.mouse(root, [['move', ...at], ['down'], ['up']])
    await expect.poll(opacities).toEqual(opacity)
    expect(rows.at(-1)).toBe(row)
  }
})

test('the active values have the words and the places of Recharts', async () => {
  const { chart } = Events.read('ComposedChart__TargetPriceChart')
  const { active } = show(ChartFile.parse({ ...chart, tooltip: true }))
  for (const { at, labels } of Events.labels) {
    if (at) await Pointer.move(root, at)
    else await Pointer.leave()
    // The example writes each value 10 pixels beside its place, and 5 pixels
    // below it.
    const near = labels.map(([text, x, y]) => [
      text,
      expect.closeTo(x, 0),
      expect.closeTo(y, 0),
    ])
    await expect
      .poll(
        () =>
          active()?.items.map(({ value, x, y }) => [
            `${value}`,
            x + 10,
            y + 5,
          ]) ?? [],
      )
      .toEqual(near)
  }
})

const data = [
  { cost: 20, month: 'Jan', sales: 40, target: 90 },
  { cost: 50, month: 'Feb', sales: 80, target: 95 },
]
const chart: Chart.Chart = {
  data,
  height: 300,
  marks: [
    Mark.layered(
      { layer: 0, mark: Bar.create({ x: 'month', y: ['sales', 'cost'] }) },
      { layer: -1, mark: Area.create({ x: 'month', y: 'target' }) },
    ),
  ],
  width: 600,
}

test('each shape has its mark, its series, and its row', async () => {
  const marks: Events_.Pointed['mark'][] = []
  show(chart, { on: { pointerdown: ({ mark }) => marks.push(mark) } })
  // The area lies below the bars, and its two shapes come first in the picture.
  const [area, , ...bars] = document.querySelectorAll<SVGGraphicsElement>(
    'main>div>svg:last-child>path',
  )
  const boxes = [...bars, area!].map((shape) => shape.getBBox())
  for (const { height, width, x, y } of boxes)
    await commands.mouse(root, [
      ['move', x + width / 2, y + height - 5],
      ['down'],
      ['up'],
    ])
  await commands.mouse(root, [['move', 3, 3], ['down'], ['up']])
  await expect.poll(() => marks.length).toBe(6)
  expect(marks).toEqual([
    { index: 0, name: 'sales', row: 0, series: 0 },
    { index: 0, name: 'sales', row: 1, series: 0 },
    { index: 0, name: 'cost', row: 0, series: 1 },
    { index: 0, name: 'cost', row: 1, series: 1 },
    { index: 1, name: 'target', row: undefined, series: 2 },
    undefined,
  ])
})

test('new data needs no new listener, and the end stops each function', async () => {
  const names: string[] = []
  const hovers: (string | undefined)[] = []
  const own = {
    data,
    marks: [Bar.create({ x: 'month', y: 'sales' })],
    width: 600,
  }
  const view = show(own, {
    on: { pointerdown: ({ active }) => names.push(active!.title) },
    onHover: (active) => hovers.push(active?.title),
  })
  await commands.mouse(root, [['move', 450, 100], ['down'], ['up']])
  await expect.poll(() => names).toEqual(['Feb'])
  view.update({
    ...own,
    data: data.map((row) => ({ ...row, month: `${row.month} 2` })),
  })
  await commands.mouse(root, [['down'], ['up']])
  await expect.poll(() => names).toEqual(['Feb', 'Feb 2'])
  expect(hovers).toEqual(['Feb'])
  view.destroy()
  await commands.mouse('main', [['down'], ['up'], ['move', 100, 100]])
  await Reader.wait(50)
  expect(names).toHaveLength(2)
  expect(hovers).toHaveLength(1)
})

test('a click, Enter, and Space open the active position', async () => {
  const seen: string[] = []
  const { active, select } = show(
    {
      data: Examples.visits.data as Chart.Chart['data'],
      marks: [Line.create({ x: 'day', y: ['direct', 'search'] })],
      parts: [Tooltip.create(), Keys.create()],
    },
    { onClick: ({ title }, event) => seen.push(`${title} ${event.type}`) },
  )
  // The plain tooltip has no values for an application.
  expect(active()).toBeUndefined()
  select(1)
  expect(document.querySelector('main>div>div')!.textContent).toMatch(/^Tue/)
  document.body.replaceChildren()

  const rich = show(
    {
      data,
      marks: [Bar.create({ x: 'month', y: 'sales' })],
      parts: [Panel.create(), Keys.create()],
    },
    { onClick: ({ title }, event) => seen.push(`${title} ${event.type}`) },
  )
  await commands.clickAt(root, 0.7, 0.5)
  await expect.poll(() => seen).toEqual(['Feb click'])
  await userEvent.tab()
  rich.select(0)
  await userEvent.keyboard('{Enter} ')
  expect(seen).toEqual(['Feb click', 'Jan keydown', 'Jan keydown'])
  rich.select()
  expect(rich.active()).toBeUndefined()
})
