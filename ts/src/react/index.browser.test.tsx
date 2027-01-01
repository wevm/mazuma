import {
  Axes,
  Bar as Bar_,
  Chart as Chart_,
  Control,
  Drill as Drill_,
  Keys as Keys_,
  Label,
  Mode,
  Tooltip as Tooltip_,
} from '@wevm/sanguine'
import {
  Arc,
  Bar,
  Cell,
  Chart,
  Dot,
  Drill,
  Explore,
  Funnel,
  Keys,
  Middle,
  Motion,
  Panel,
  PolarLine,
  Shaped,
  Tooltip,
  Treemap,
  Words,
  asMark,
  asPart,
  useActive,
  useChart,
  useScale,
  useZoom,
} from '@wevm/sanguine/react'
import * as React from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Reader from '../../test/browser/reader.js'

const parts = [Tooltip_.create(), Keys_.create()]
const make = (sales: number) => ({
  data: [{ month: 'Jan', sales }],
  marks: [Bar_.create({ x: 'month', y: 'sales' })],
  parts,
})
const title = () => Reader.find('main title').textContent
const picture = () => Reader.find('main svg')

/** Shows an element of React at the width of a picture from a server. */
function show(node: React.ReactNode, width = 640): HTMLElement {
  const element = Reader.addElement()
  element.style.width = `${width}px`
  const root = createRoot(element)
  root.render(node)
  Reader.onClose(() => root.unmount())
  return element
}

test('a component takes over a chart as an object, and follows new data', async () => {
  const element = Reader.addElement()
  element.innerHTML = `<div style="position:relative"><div>${Chart_.toHtml(make(4))}</div></div>`
  let setSales: (sales: number) => void = () => {}
  function App() {
    const [sales, set] = React.useState(4)
    setSales = set
    return <Chart chart={make(sales)} />
  }
  const root = hydrateRoot(
    element,
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
  Reader.onClose(() => root.unmount())
  await expect
    .poll(() => document.querySelectorAll('main input').length)
    .toBe(1)
  expect(document.querySelectorAll('main svg')).toHaveLength(1)
  expect(title()).toBe(
    'Bar chart with 1 series, Jan to Jan, values from 4 to 4',
  )
  // Strict mode starts the chart twice.
  await Reader.wait(50)
  const before = Reader.find('main input')
  setSales(7)
  await expect
    .poll(title)
    .toBe('Bar chart with 1 series, Jan to Jan, values from 7 to 7')
  expect(Reader.find('main input')).toBe(before)
})

test('the callback of a part sees the last state of the app', async () => {
  /** Calls a function with each new position. */
  const watch =
    (options: { readonly onMove: (index: number) => void }): Chart_.Part =>
    (stage) => {
      const { select } = stage
      stage.select = (index) => {
        options.onMove(index)
        return select!(index)
      }
    }
  const Watch = asPart(watch)
  function App() {
    const [count, setCount] = React.useState(0)
    return (
      <>
        <Chart data={make(4).data}>
          <Bar x="month" y="sales" />
          <Tooltip />
          <Watch onMove={(index) => index >= 0 && setCount(count + 1)} />
        </Chart>
        <output>{count}</output>
      </>
    )
  }
  show(<App />)
  const count = () => Number(Reader.find('output').textContent)
  await commands.point('main', 0.4, 0.4)
  await expect.poll(count).toBeGreaterThan(0)
  const first = count()
  await commands.point('main', 0.6, 0.4)
  // An old callback would write one number again.
  await expect.poll(count).toBeGreaterThan(first)
})

test('a component on top moves the chart, and an own mark is a child', async () => {
  const Total = asMark(({ field }: { readonly field: string }) =>
    Bar_.create({ x: 'month', y: field }),
  )
  function Buttons() {
    const { stage } = useChart()
    const active = useActive()
    const y = useScale('y')
    const [range] = useZoom()
    return (
      <button onClick={() => stage?.select?.(0)} type="button">
        {active
          ? `${active.title} ${y!.px(active.item.value) === active.item.y}`
          : `none ${range}`}
      </button>
    )
  }
  show(
    <Chart data={make(4).data}>
      <>
        <Total field="sales" />
        <Tooltip />
      </>
      <Buttons />
    </Chart>,
  )
  const words = () => document.querySelector('button')?.textContent
  await expect.poll(words).toBe('none undefined')
  Reader.find<HTMLElement>('button').click()
  await expect.poll(words).toBe('Jan true')
})

test('a reader moves the range of a component, and a new render keeps it', async () => {
  const data = ['Jan', 'Feb', 'Mar', 'Apr'].map((month, i) => ({
    month,
    sales: 4 + i,
  }))
  const heard: string[] = []
  function Range() {
    const [visible, move] = useZoom()
    return (
      <button onClick={() => move(['Feb', 'Mar'])} type="button">
        {visible?.isZoomed ? visible.x!.map(Math.round).join('-') : 'all'}
      </button>
    )
  }
  function App() {
    const [count, setCount] = React.useState(0)
    return (
      <>
        <Chart axes={Axes.zoom()} data={data}>
          <Bar x="month" y="sales" />
          <Tooltip />
          <Explore
            controls={[Control.shortcuts]}
            onZoom={({ x }) =>
              heard.push(`${count} ${x!.map(Math.round).join('-')}`)
            }
          />
          <Keys />
          <Range />
        </Chart>
        <output onClick={() => setCount(count + 1)}>{count}</output>
      </>
    )
  }
  show(<App />)
  const words = () => document.querySelector('button')?.textContent
  await expect.poll(words).toBe('all')
  Reader.find<HTMLElement>('output').click()
  await expect.poll(() => Reader.find('output').textContent).toBe('1')
  Reader.find<HTMLElement>('button').click()
  await expect.poll(words).toBe('1-2')
  await expect.poll(() => heard.at(-1)).toBe('1 1-2')
  const names = () =>
    [...document.querySelectorAll('main svg text')].map(
      ({ textContent }) => textContent,
    )
  await expect.poll(names).not.toContain('Jan')
  Reader.find<HTMLElement>('output').click()
  await expect.poll(() => Reader.find('output').textContent).toBe('2')
  await Reader.wait(50)
  expect(names()).not.toContain('Jan')
  expect(words()).toBe('1-2')
})

test('dots, cells, and words are children of a chart', async () => {
  show(
    <Chart data={make(4).data}>
      <Cell x="month" />
      <Dot x="month" y="sales" />
      <Words text={{ value: 'Launch' }} x="month" y="sales" />
    </Chart>,
  )
  await expect
    .poll(() => document.querySelectorAll('main circle').length)
    .toBe(1)
  // The card and the cell are rectangles.
  expect(document.querySelectorAll('main rect')).toHaveLength(2)
  expect(picture().textContent).toContain('Launch')
})

test('an element keeps its state while the app renders for each move of a pointer', async () => {
  function Column({
    r,
    x,
    y,
  }: {
    readonly r: number
    readonly x: number
    readonly y: number
  }) {
    const [id] = React.useState(() => Math.random())
    return <circle className="column" cx={x} cy={y} data-id={id} r={r} />
  }
  type Options = { readonly on: (index: number) => void }
  const hover =
    ({ on }: Options): Chart_.Part =>
    (stage) => {
      const { select } = stage
      stage.select = (index) => {
        on(index)
        return select!(index)
      }
    }
  const Hover = asPart(hover)
  function App() {
    const [active, setActive] = React.useState(-1)
    return (
      <Chart data={make(4).data}>
        <Shaped
          by={({ x, y }) => <Column r={active === 0 ? 9 : 5} x={x} y={y} />}
        >
          <Bar x="month" y="sales" />
        </Shaped>
        <Tooltip />
        <Hover on={setActive} />
      </Chart>
    )
  }
  show(<App />)
  const read = () => document.querySelector('.column')?.getAttribute('r')
  await expect.poll(read).toBe('5')
  const [svg, id] = [picture(), Reader.find('.column').getAttribute('data-id')]
  await commands.point('main', 0.5, 0.5)
  await expect.poll(read).toBe('9')
  expect(picture()).toBe(svg)
  expect(Reader.find('.column').getAttribute('data-id')).toBe(id)
})

test('a branch of a tree opens in a component, and the values of a panel reach a hook', async () => {
  const branch = { children: [{ name: 'dom', value: 3 }], name: 'react' }
  const data = { children: [branch], name: 'app' }
  function Title() {
    return <output>{useActive()?.title ?? 'none'}</output>
  }
  function App() {
    const [open] = React.useState(() => Drill_.create())
    return (
      <Chart height={240}>
        <Treemap data={data} drill={open} label={Label.treemap()} />
        <Panel mode={Mode.around} />
        <Drill by={open} />
        <Title />
      </Chart>
    )
  }
  show(<App />)
  const names = () =>
    [...document.querySelectorAll('main svg:last-child>text')].map(
      (own) => own.textContent,
    )
  await expect.poll(names).toEqual(['app', 'react', 'dom', '3'])
  await commands.point('main', 0.5, 0.6)
  await expect.poll(() => Reader.find('output').textContent).toBe('dom')
  await commands.clickAt('main', 0.5, 0.6)
  await expect.poll(names).toEqual(['app', '›', 'react', 'dom', '3'])
})

test('a ring, a radar, and a funnel are children of a chart', async () => {
  const { data } = make(4)
  const charts = [
    <Chart data={data}>
      <Arc inner={0.6} names="month" value="sales" />
      <Middle text="65%" />
    </Chart>,
    <Chart axes={Axes.polar()} data={[...data, { month: 'Feb', sales: 2 }]}>
      <PolarLine x="month" y="sales" />
    </Chart>,
    <Chart data={data}>
      <Funnel names="month" value="sales" />
    </Chart>,
  ]
  for (const [i, words] of ['65%', 'Feb', ''].entries()) {
    show(charts[i])
    await expect
      .poll(() => document.querySelectorAll('main:last-child svg path').length)
      .toBeGreaterThan(0)
    expect(Reader.find('main:last-child svg').textContent).toContain(words)
  }
})

test('elements of an app move with their marks, also the ones that leave', async () => {
  const seen: (readonly [
    month: unknown,
    height: number,
    progress?: number | undefined,
  ])[] = []
  let change: (next: readonly [count: number, sales: number]) => void = () => {}
  function App() {
    const [[count, sales], set] = React.useState<readonly [number, number]>([
      3, 80,
    ])
    change = set
    const data = ['Jan', 'Feb', 'Mar']
      .slice(0, count)
      .map((month) => ({ month, sales }))
    return (
      <Chart axes={{ y: { domain: [0, 100] } }} data={data}>
        <Shaped
          by={({ datum, height, motion, width, x, y }) => {
            seen.push([datum!['month'], height, motion?.progress])
            return (
              <ellipse
                cx={x + width / 2}
                cy={y + height / 2}
                rx={9}
                ry={height / 2}
              />
            )
          }}
        >
          <Bar x="month" y="sales" />
        </Shaped>
        <Tooltip />
        <Motion enter={false} update={0.6} />
      </Chart>
    )
  }
  show(<App />)
  const heights = () =>
    [...document.querySelectorAll('ellipse')].map(
      (own) => Number(own.getAttribute('ry')) * 2,
    )
  await expect.poll(heights).toHaveLength(3)
  const [large] = heights()
  change([2, 20])
  // The third shape leaves, and it shrinks on its way.
  const ways: number[][] = []
  await expect
    .poll(
      () => {
        ways.push(heights())
        return heights().length
      },
      { interval: 16 },
    )
    .toBe(2)
  await expect.poll(() => heights()[0]).toBeCloseTo(large! / 4, 0)
  const moving = ways.filter(
    ([own]) => own! > large! / 4 + 2 && own! < large! - 2,
  )
  expect(moving.length).toBeGreaterThan(1)
  for (const [first, second] of moving) expect(second).toBeCloseTo(first!, 1)
  expect(moving.some(([, , third]) => third! < large! - 2)).toBe(true)
  const shares = seen.flatMap(([, , progress]) =>
    progress === undefined ? [] : [progress],
  )
  expect(Math.max(...shares)).toBeGreaterThan(0.5)
})

test('a chart without a server draws at the width of its element', async () => {
  show(<Chart chart={make(4)} style={{ margin: 0 }} />, 420)
  await expect
    .poll(() => document.querySelector('main svg')?.getAttribute('width'))
    .toBe('420')
  expect(Chart_.toSvg({ ...make(4), width: 420 })).toContain('width="420"')
})
