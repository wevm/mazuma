import {
  Axes,
  Chart,
  ChartFile,
  Events,
  Linked,
  Mark,
  PolarLine,
  Tooltip,
} from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands, userEvent } from 'vite-plus/test/browser'
import * as Charts from '../test/browser/charts.js'
import * as Pointer from '../test/browser/pointer.js'
import * as Reader from '../test/browser/reader.js'
import * as Recordings from '../test/browser/recordings.js'
import { fees, modules, people } from '../test/examples.js'

/** Shows a chart file at rest, and returns the part that reads it. */
function show(
  file: object,
  options: Events.create.Options = {},
  host: HTMLElement = Reader.addElement(),
) {
  const reader = Events.create(options)
  const chart: Chart.Chart = ChartFile.parse({
    ...file,
    theme: { motion: { enter_s: 0, update_s: 0 } },
  })
  if (chart.width) host.style.width = `${chart.width}px`
  let stage!: Chart.Stage
  const spy = (own: Chart.Stage) => {
    stage = own
  }
  const view = Chart.mount(host, {
    ...chart,
    parts: [...chart.parts!, reader, spy],
  })
  Reader.onClose(view.destroy)
  return { ...reader, stage, view }
}

const root = 'main>div'
const point = (x: number, y = 0.6) => commands.point(root, x, y)
const click = (x: number, y: number) => commands.clickAt(root, x, y)
const panel = () => Reader.find<HTMLElement>('main>div>div')
const words = () => (panel().style.opacity === '1' ? panel().textContent : '')
const texts = () =>
  [...document.querySelectorAll('main>div>svg:last-child>text')].map(
    (own) => own.textContent,
  )

test('a panel shows the value and the share of a slice', async () => {
  show(fees)
  await point(0.7)
  await expect.poll(words).toBe('Cardfees50Share50%')
})

test('a panel shows the sum of a stack at an angle', async () => {
  show({
    coordinates: { type: 'polar' },
    data: [
      { day: 'Mon', a: 1.5, b: 2 },
      { day: 'Tue', a: 3, b: 4 },
    ],
    marks: [{ stack: true, type: 'bar', x: 'day', y: ['a', 'b'] }],
  })
  await userEvent.tab()
  await expect.poll(words).toBe('Mon3.5a1.5b2.0')
})

test('a radar without a value shows nothing for a pointer', async () => {
  const view = Chart.mount(Reader.addElement(), {
    axes: Axes.polar(),
    data: [],
    marks: [PolarLine.create({ x: 'skill', y: 'score' })],
    parts: [Tooltip.create()],
  })
  Reader.onClose(view.destroy)
  // The page reports an error of the chart, and the test then fails.
  await point(0.5)
  expect(panel().style.opacity).toBe('0')
})

test('the label of the active part keeps its font', async () => {
  const { select } = show(Charts.read('sunburst'))
  select(0)
  const layer = 'main>div>svg:not(:last-child)'
  await expect
    .poll(() => document.querySelectorAll(`${layer} text`).length)
    .toBe(1)
  const copy = Reader.find(`${layer} text`)
  const label = [
    ...document.querySelectorAll('main>div>svg:last-child>text'),
  ].find((own) => own.textContent === copy.textContent)
  expect(getComputedStyle(copy).fontFamily).toBe(
    getComputedStyle(label!).fontFamily,
  )
})

test('Enter opens a branch, and Backspace goes back to the one above', async () => {
  show(modules)
  const first = texts()
  await userEvent.tab()
  await userEvent.keyboard('{Enter}')
  await expect.poll(texts).toContain('›')
  // The element stays, so the next key needs no click.
  await userEvent.keyboard('{Backspace}')
  await expect.poll(texts).toEqual(first)
})

test('a slice, a ring, a corner of a radar, and a dot answer alone', async () => {
  const tooltip = { target: 'mark' }
  const pie = show({ ...fees, tooltip })
  await point(0.7)
  await expect.poll(() => pie.active()?.title).toBe('Card')
  // The hole of the ring and the corner of the card belong to no slice.
  for (const [x, y] of [
    [0.5, 0.55],
    [0.02, 0.98],
  ] as const) {
    await point(x, y)
    await expect.poll(pie.active).toBeUndefined()
  }
  document.body.replaceChildren()

  const data = [
    { a: 9, day: 'Mon' },
    { a: 5, day: 'Tue' },
    { a: 7, day: 'Wed' },
  ]
  const coordinates = { type: 'polar' }
  const files = [
    {
      coordinates: { ...coordinates, angle: 'y' },
      marks: [{ type: 'bar', x: 'day', y: 'a' }],
    },
    { coordinates, marks: [{ type: 'bar', x: 'day', y: 'a' }] },
    { coordinates, marks: [{ type: 'line', x: 'day', y: 'a' }] },
  ]
  for (const file of files) {
    const { active, stage } = show({ ...file, data, height: 300, tooltip })
    const [first] = stage.stops!
    await Pointer.move(root, [first!.x, first!.y])
    await expect.poll(() => active()?.title).toBe('Mon')
    await Pointer.move(root, [6, 294])
    await expect.poll(active).toBeUndefined()
    document.body.replaceChildren()
  }

  const dots = show({ ...people, tooltip })
  const { x, y } = dots.stage.stops![1]!
  await Pointer.move(root, [x, y])
  await expect.poll(dots.active).toBeDefined()
  await Pointer.move(root, [x + 30, y + 30])
  await expect.poll(dots.active).toBeUndefined()
})

test('a click on a slice names its mark, and the hole of the ring has none', async () => {
  const found: (Events.Pointed.Mark | undefined)[] = []
  show(fees, { on: { click: ({ mark }) => void found.push(mark) } })
  await click(0.7, 0.6)
  await click(0.5, 0.55)
  expect(found[0]).toMatchObject({ index: 0, name: 'Card', row: 0, series: 0 })
  expect(found[1]).toBeUndefined()
})

test('a name in the legend makes the other slices pale', async () => {
  // The labels of the slices would take the place of the names.
  const file = {
    ...fees,
    legend: { focus: true },
    marks: [{ ...fees.marks[0], label: false }],
  }
  show(file)
  const opacities = () =>
    [
      ...document.querySelectorAll<SVGElement>('main>div>svg:last-child>path'),
    ].map(({ style }) => style.opacity)
  await expect
    .poll(() => document.querySelectorAll('main button').length)
    .toBe(3)
  Reader.find<HTMLButtonElement>('main button:nth-child(2)').click()
  await expect.poll(opacities).toEqual(['0.32', '', '0.32'])
})

test('a ring and bars of one group share their row', async () => {
  const make = (file: object) => {
    const chart = ChartFile.parse({
      ...file,
      theme: { motion: { enter_s: 0 } },
    })
    const reader = Events.create()
    const view = Chart.mount(Reader.addElement(), {
      ...chart,
      parts: [...chart.parts!, reader, Linked.create('fees')],
    })
    Reader.onClose(view.destroy)
    return reader
  }
  const ring = make({ ...fees, height: 200 })
  const bars = make({
    ...fees,
    height: 200,
    marks: [{ type: 'bar', x: 'way', y: 'fees' }],
  })
  ring.select(1)
  expect(bars.active()?.title).toBe('Bank')
  bars.select(2)
  expect(ring.active()?.title).toBe('Cash')
})

test('a click opens the branch that Recharts opens', async () => {
  const { chart, recorded } = Recordings.read('TreeMap__NestedTreemap')
  const marks = chart.marks.map((mark) => ({
    ...mark,
    drill: true,
    label: true,
  }))
  // The names above the marks take 24 pixels.
  const height = recorded.height + 24
  for (const own of recorded.clicks ?? []) {
    const { view } = show({ ...chart, height, marks })
    await click(own.x / recorded.width, (own.y + 24) / height)
    await expect.poll(texts).toContain('›')
    expect(texts().slice(0, 3)).toEqual(['All', '›', own.crumbs])
    view.destroy()
    document.body.replaceChildren()
  }
})

test('a click fades the other rings, and a second click ends this', async () => {
  const name = 'RadialBarChart__RadialBarChartClickToFocusLegendExample'
  const { chart: file, recorded } = Recordings.read(name)
  const chart = ChartFile.parse(file)
  let focus: string | undefined
  const paint = (): Chart.Chart => ({
    ...chart,
    marks: chart.marks.map((mark) =>
      Mark.styled(mark, ({ datum }) => ({
        opacity: focus && focus !== datum?.['label'] ? 0.2 : 1,
      })),
    ),
  })
  const reader = Events.create({
    onClick({ title }) {
      focus = focus === title ? undefined : title
      view.update(paint())
    },
  })
  const host = Reader.addElement()
  host.style.width = `${recorded.width}px`
  const parts = chart.parts!.slice(0, 2)
  const view = Chart.mount(host, { ...paint(), parts: [...parts, reader] })
  Reader.onClose(view.destroy)
  /** Returns the opacity in the color of each ring. */
  const opacities = () =>
    // A pale ring lies behind each of them.
    [...document.querySelectorAll('main>div>svg:last-child>path')]
      .slice(-6)
      .map((ring) =>
        Number(/, (0\.\d+)\)$/.exec(getComputedStyle(ring).fill)?.[1] ?? 1),
      )
  for (const own of recorded.clicks ?? []) {
    // Recharts ignores a click on the pale part of a ring.
    const wanted = own.shapes.filter((shape) =>
      shape.of.startsWith('sector radial-bar-sector'),
    )
    const expected = wanted.map((shape) => shape.opacity ?? 1)
    if (!expected.includes(0.2)) continue
    await click(own.x / recorded.width, own.y / recorded.height)
    await expect.poll(opacities).toEqual(expected)
    await click(own.x / recorded.width, own.y / recorded.height)
    await expect.poll(opacities).toEqual(expected.map(() => 1))
  }
})

test('a chart in a closed shadow tree answers as in Recharts', async () => {
  const { chart, recorded } = Recordings.read('ZIndexLayer__ShadowDomExample')
  const host = document.createElement('div')
  Reader.addElement().append(host)
  const own = document.createElement('div')
  host.attachShadow({ mode: 'closed' }).append(own)
  const { active } = show({ ...chart, tooltip: { target: 'mark' } }, {}, own)
  for (const { tooltip, x, y } of recorded.hovers) {
    await commands.mouse('main>div', [['move', x, y]])
    const [title, value] = tooltip.split(' : ')
    const wanted = tooltip ? [title, Number(value)] : [undefined, undefined]
    await expect
      .poll(() => [active()?.title, active()?.items[0]?.value])
      .toEqual(wanted)
    // A press inside the tree is no press beside the chart.
    await commands.mouse('main>div', [['down'], ['up']])
    await Reader.wait(20)
    expect(active()?.title).toBe(wanted[0])
  }
  await commands.mouse('body', [['move', 600, 700], ['down'], ['up']])
  await expect.poll(active).toBeUndefined()
})
