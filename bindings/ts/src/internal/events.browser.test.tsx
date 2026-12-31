import type * as React from 'react'
import { type Chart, mount, type Pointed } from '@wevm/sanguine'
import { hydrate } from '@wevm/sanguine/client'
import { afterAll, beforeAll, expect, test } from 'vitest'
import { commands, page } from 'vitest/browser'
import * as Pointer from '../../../../test/browser/pointer.js'
import * as Reader from '../../../../test/browser/reader.js'
import * as Events from '../../../../test/recharts/events.js'
import * as Examples from '../../../../test/recharts/examples.js'

/** Shows a chart that stands still. */
async function show(chart: Chart, options: mount.Options = {}) {
  const host = Reader.addElement()
  host.style.width = `${chart.width ?? 640}px`
  const instance = mount(host, chart, { motion: false, ...options })
  Reader.onClose(instance.destroy)
  await instance.ready
  return instance
}

/** Touches the chart with fingers at an exact time. */
function touch(type: string, places: readonly (readonly [number, number])[]): void {
  const root = Reader.find('.sanguine')
  const { left, top } = root.getBoundingClientRect()
  const touches = places.map(([x, y]) => ({ clientX: left + x, clientY: top + y }))
  // Firefox and WebKit on a computer have no constructor for a touch.
  root.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { touches }))
}

beforeAll(() => page.viewport(960, 800))
afterAll(() => page.viewport(688, 800))

test('each event tells what Recharts tells', async () => {
  const { chart } = Events.read('AreaChart__AreaChartWithCustomEvents')
  const seen: { points: Pointed['points']; title: string | null; type: string }[] = []
  const note = ({ active, points }: Pointed, event: Event) =>
    seen.push({ points, title: active?.title ?? null, type: event.type })
  const names = [
    ...['click', 'contextmenu', 'dblclick', 'mousedown', 'mouseenter', 'mouseleave'],
    ...['mousemove', 'mouseup', 'touchend', 'touchmove', 'touchstart'],
  ] as const
  // The whole card answers without `target`, and Recharts answers in the plot alone.
  const tooltip = { target: 'plot' } as const
  await show({ ...chart, tooltip }, {
    on: Object.fromEntries(names.map((name) => [name, note])),
  })
  const down = ['down'] as const
  const up = ['up'] as const
  for (const step of Events.calls) {
    seen.length = 0
    const [x = 0, y = 0] = step.at ?? []
    if (step.do.startsWith('touch')) {
      // A finger moves a pointer as well.
      if (step.at) {
        Reader.jump(x / chart.width!, y / chart.height!)
      }
      touch(step.do.toLowerCase(), step.at ? [step.at] : [])
    } else if (step.do === 'move') await Pointer.move('.sanguine', [x, y])
    else if (step.do === 'leave') await Pointer.leave()
    else if (step.do === 'right') await commands.mouse('.sanguine', [['context']])
    else if (step.do === 'double') await commands.mouse('.sanguine', [['double']])
    else await commands.mouse('.sanguine', [step.do === 'down' ? down : up])
    // Recharts sends one more move after a click, and it knows no position when a touch starts.
    const wanted = step.calls
      .filter(({ type }) => step.do === 'move' || type !== 'mousemove')
      .map(({ points, title, type }) => ({ points, title, type }))
    await expect.poll(() => seen.length, { message: step.do }).toBeGreaterThanOrEqual(wanted.length)
    const own = seen.filter(({ type }) => step.do === 'move' || type !== 'mousemove')
    const sort = (all: typeof seen) => all.map((call) => JSON.stringify(call)).sort()
    if (step.do === 'touchStart') for (const call of own) call.title = null
    // Firefox moves the pointer before it enters the element, so a position is active already.
    for (const call of own) if (call.type === 'mouseenter') call.title = null
    if (step.do === 'leave') for (const call of [...own, ...wanted]) call.points = []
    expect(sort(own), step.do).toEqual(sort(wanted))
  }
})

test('a function stops the menu of a right click', async () => {
  const { chart } = Events.read('AreaChart__PreventRightClickExample')
  await show(chart, { on: { contextmenu: (_, event) => event.preventDefault() } })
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
    await commands.mouse('.sanguine', [['move', ...at], ['context']])
    await expect.poll(() => menus).toEqual([isPrevented])
  }
})

test('a click finds the bar below the pointer, and nothing beside all bars', async () => {
  const { chart } = Events.read('BarChart__BarChartWithCustomizedEvent')
  const active = new Set<number>()
  const rows: (number | null)[] = []
  const paint = (): Chart => {
    const fill_opacity = (row: number) => (active.has(row) ? 1 : 0.5)
    const style = ({ row }: { readonly row: number }) => ({ fill_opacity: fill_opacity(row) })
    return { ...chart, marks: chart.marks.map((mark) => ({ ...mark, style })) as never }
  }
  const instance = await show(paint(), {
    on: {
      click({ mark }) {
        rows.push(mark?.row ?? null)
        if (!mark) return
        if (!active.delete(mark.row!)) active.add(mark.row!)
        void instance.update(paint())
      },
    },
  })
  const opacities = () =>
    [...document.querySelectorAll('.sanguine>svg>[style*="fill-opacity"]')].map((bar) =>
      Number(getComputedStyle(bar).fillOpacity),
    )
  for (const { at, opacity, row } of Events.bars) {
    await commands.mouse('.sanguine', [['move', ...at], ['down'], ['up']])
    await expect.poll(opacities).toEqual(opacity)
    expect(rows.at(-1)).toBe(row)
  }
})

test('the values beside the pointer have the words and the places of Recharts', async () => {
  const { chart } = Events.read('ComposedChart__TargetPriceChart')
  await Reader.render(<Examples.Labels chart={chart} />)
  const read = () =>
    [...document.querySelectorAll('.sanguine~* text, main svg:not(.sanguine svg) text')].map(
      (text) => [text.textContent, Number(text.getAttribute('x')), Number(text.getAttribute('y'))],
    )
  for (const { at, labels } of Events.labels) {
    if (at) await Pointer.move('.sanguine', at)
    else await Pointer.leave()
    const near = labels.map(([text, x, y]) => [text, expect.closeTo(x, 0), expect.closeTo(y, 0)])
    await expect.poll(read).toEqual(near)
  }
})

const data = Events.read('useXAxisInverseDataSnapScale__DataSnapExample').chart
const ticks = Events.read('useXAxisInverseTickSnapScale__AxisTicksSnapExample').chart
const pixels = Events.read('getRelativeCoordinate__CrosshairExample').chart
const y = { ...ticks.axes!['y'], ticks: Events.ticks }
test.each<[string, React.ReactElement, readonly Events.Cross[]]>([
  ['the place of the pointer', <Examples.Pixels chart={pixels} />, Events.crosses.pixels],
  ['the nearest value', <Examples.Snaps chart={data} to="data" />, Events.crosses.values],
  [
    'the nearest tick',
    <Examples.Snaps chart={{ ...ticks, axes: { ...ticks.axes, y } }} to="ticks" />,
    Events.crosses.ticks,
  ],
])('a crosshair shows %s as in Recharts', async (_, element, steps) => {
  await Reader.render(element)
  await Reader.wait(50)
  const read = (name: string, keys: readonly string[]) =>
    [...document.querySelectorAll(`.cross ${name}`)].map((part) =>
      keys.map((key) => Number(part.getAttribute(key))),
    )
  const near = (all: readonly (readonly number[])[]) =>
    all.map((numbers) => numbers.map((number) => expect.closeTo(number, 0)))
  for (const { at, cross, crosses, lines = [], texts, touches } of steps) {
    if (touches) touch('touchmove', touches)
    else if (at) await Pointer.move('.sanguine', at)
    else await Pointer.leave()
    const outlines = crosses ?? (cross ? [cross] : [])
    const paths = () =>
      [...document.querySelectorAll('.cross path')].map((path) => path.getAttribute('d'))
    await expect.poll(paths).toEqual(outlines)
    await expect.poll(() => read('line', ['x1', 'y1', 'x2', 'y2'])).toEqual(near(lines))
    if (!texts) continue
    const words = [...document.querySelectorAll('.cross text')].map((text) => text.textContent)
    expect(words).toEqual(texts.map(([text]) => text))
    expect(read('text', ['x', 'y'])).toEqual(near(texts.map(([, x, y]) => [x, y])))
  }
  touch('touchend', [])
  await expect.poll(() => document.querySelectorAll('.cross').length).toBe(0)
})
const chart: Chart = {
  data: [
    { cost: 20, month: 'Jan', sales: 40, target: 90 },
    { cost: 50, month: 'Feb', sales: 80, target: 95 },
  ],
  height: 300,
  legend: false,
  marks: [
    { type: 'bar', x: 'month', y: ['sales', 'cost'] },
    { layer: -1, type: 'area', x: 'month', y: 'target' },
  ],
  width: 600,
}

test.each(['browser', 'server'])('a chart of a %s names each shape', async (host) => {
  const marks: Pointed['mark'][] = []
  const on = { pointerdown: ({ mark }: Pointed) => marks.push(mark) }
  if (host === 'browser') await show(chart, { on })
  else {
    const element = Reader.addElement()
    element.innerHTML = await commands.renderChart({ ...chart, events: true })
    const instance = hydrate(element, { on })
    Reader.onClose(instance.destroy)
    await instance.ready
  }
  // The area lies below the bars, and its two shapes come first in the picture.
  const [area, , ...bars] = document.querySelectorAll<SVGGraphicsElement>('.sanguine>svg>path')
  const boxes = [...bars, area!].map((shape) => shape.getBBox())
  for (const { height, width, x, y } of boxes)
    await commands.mouse('.sanguine', [
      ['move', x + width / 2, y + height - 5],
      ['down'],
      ['up'],
    ])
  await commands.mouse('.sanguine', [['move', 3, 3], ['down'], ['up']])
  await expect.poll(() => marks.length).toBe(6)
  expect(marks).toEqual([
    { index: 0, name: 'sales', row: 0, series: 0 },
    { index: 0, name: 'sales', row: 1, series: 0 },
    { index: 0, name: 'cost', row: 0, series: 1 },
    { index: 0, name: 'cost', row: 1, series: 1 },
    { index: 1, name: 'target', row: null, series: 2 },
    null,
  ])
})

test('new data and a new function need no new listener', async () => {
  const names: string[] = []
  const instance = await show(chart, {
    on: { pointerdown: ({ active }) => names.push(active!.title) },
  })
  await commands.mouse('.sanguine', [['move', 450, 100], ['down'], ['up']])
  await expect.poll(() => names).toEqual(['Feb'])
  await instance.update({
    ...chart,
    data: (chart.data as { month: string }[]).map((row) => ({ ...row, month: `${row.month} 2` })),
  })
  await commands.mouse('.sanguine', [['down'], ['up']])
  await expect.poll(() => names).toEqual(['Feb', 'Feb 2'])
  instance.destroy()
  await commands.mouse('.sanguine', [['down'], ['up']])
  await Reader.wait(50)
  expect(names).toHaveLength(2)
})