import * as React from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { expect, test } from 'vitest'
import { commands } from 'vitest/browser'
import * as Reader from '../../test/browser/reader.js'
import { bar, keys, type Part, render, renderHtml, tooltip } from '../../test/typescript.js'
import {
  asMark, asPart, Bar, Chart, Shaped, Tooltip, useActive, useChart, useScale, useZoom,
} from '../../test/typescript_react.js'

const parts = [tooltip(), keys()]
const make = (sales: number) => ({
  data: [{ month: 'Jan', sales }],
  marks: [bar({ x: 'month', y: 'sales' })],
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
  element.innerHTML = `<div style="position:relative"><div>${renderHtml(make(4))}</div></div>`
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
  await expect.poll(() => document.querySelectorAll('main input').length).toBe(1)
  expect(document.querySelectorAll('main svg')).toHaveLength(1)
  expect(title()).toBe('Bar chart with 1 series, Jan to Jan, values from 4 to 4')
  // Strict mode starts the chart twice.
  await Reader.wait(50)
  const before = Reader.find('main input')
  setSales(7)
  await expect.poll(title).toBe('Bar chart with 1 series, Jan to Jan, values from 7 to 7')
  expect(Reader.find('main input')).toBe(before)
})

test('the callback of a part sees the last state of the app', async () => {
  /** Calls a function with each new position. */
  const watch = (options: { readonly onMove: (index: number) => void }): Part => (stage) => {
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
  const Total = asMark(({ field }: { readonly field: string }) => bar({ x: 'month', y: field }))
  function Buttons() {
    const { stage } = useChart()
    const active = useActive()
    const y = useScale('y')
    const [range] = useZoom()
    return (
      <button onClick={() => stage?.select?.(0)} type="button">
        {active ? `${active.title} ${y!.px(active.item.value) === active.item.y}` : `none ${range}`}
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

test('an element keeps its state while the app renders for each move of a pointer', async () => {
  function Column(props: { readonly isActive: boolean; readonly x: number; readonly y: number }) {
    const [id] = React.useState(() => Math.random())
    return <circle className="column" cx={props.x} cy={props.y} data-id={id} r={props.isActive ? 9 : 5} />
  }
  function App() {
    const [active, setActive] = React.useState(-1)
    const Hover = React.useMemo(() => asPart(({ on }: { readonly on: (index: number) => void }): Part =>
      (stage) => {
        const { select } = stage
        stage.select = (index) => {
          on(index)
          return select!(index)
        }
      }), [])
    return (
      <Chart data={make(4).data}>
        <Shaped by={({ x, y }) => <Column isActive={active === 0} x={x} y={y} />}>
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

test('a chart without a server draws at the width of its element', async () => {
  show(<Chart chart={make(4)} style={{ margin: 0 }} />, 420)
  await expect.poll(() => document.querySelector('main svg')?.getAttribute('width')).toBe('420')
  expect(render({ ...make(4), width: 420 })).toContain('width="420"')
})
