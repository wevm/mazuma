import * as React from 'react'
import { hydrateRoot } from 'react-dom/client'
import { expect, test } from 'vitest'
import * as Reader from '../../test/browser/reader.js'
import { bar, keys, render, tooltip } from '../../test/typescript.js'
import { Chart } from '../../test/typescript_react.js'

const parts = { keys: keys(), tooltip: tooltip() }
const make = (sales: number) => ({
  ...parts,
  data: [{ month: 'Jan', sales }],
  marks: [bar({ x: 'month', y: 'sales' })],
})
const title = () => Reader.find('main title').textContent

test('a component draws the picture of a server again, and follows new data', async () => {
  const element = Reader.addElement()
  element.innerHTML = `<div>${render(make(4))}</div>`
  let setSales: (sales: number) => void = () => {}
  function App() {
    const [sales, set] = React.useState(4)
    setSales = set
    const chart = React.useMemo(() => make(sales), [sales])
    return <Chart chart={chart} />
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
  const before = Reader.find('main input')
  setSales(7)
  await expect.poll(title).toBe('Bar chart with 1 series, Jan to Jan, values from 7 to 7')
  expect(Reader.find('main input')).toBe(before)
})
