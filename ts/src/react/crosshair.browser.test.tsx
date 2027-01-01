import { ChartFile } from '@wevm/sanguine'
import type * as React from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, test } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser'
import * as Pointer from '../../test/browser/pointer.js'
import * as Reader from '../../test/browser/reader.js'
import * as Events from '../../test/recharts/events.js'
import * as Examples from '../../test/recharts/examples.js'

const root = 'main>div>div>div'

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

const data = Events.read('useXAxisInverseDataSnapScale__DataSnapExample').chart
const ticks = Events.read(
  'useXAxisInverseTickSnapScale__AxisTicksSnapExample',
).chart
const pixels = Events.read('getRelativeCoordinate__CrosshairExample').chart
const axes = ticks['axes'] as Readonly<Record<string, object>>
const y = { ...axes['y'], ticks: Events.ticks }
test.each<
  [
    string,
    React.ReactElement<{ chart: { width?: number | undefined } }>,
    readonly Events.Cross[],
  ]
>([
  [
    'the place of the pointer',
    <Examples.Pixels chart={ChartFile.parse(pixels)} />,
    Events.crosses.pixels,
  ],
  [
    'the nearest value',
    <Examples.Snaps chart={ChartFile.parse(data)} to="data" />,
    Events.crosses.values,
  ],
  [
    'the nearest tick',
    <Examples.Snaps
      chart={ChartFile.parse({ ...ticks, axes: { ...axes, y } })}
      to="ticks"
    />,
    Events.crosses.ticks,
  ],
])('a crosshair shows %s as in Recharts', async (_, element, steps) => {
  const host = Reader.addElement()
  // A chart on a page has the width of its element.
  host.style.width = `${element.props.chart.width}px`
  const app = createRoot(host)
  Reader.onClose(() => app.unmount())
  app.render(element)
  await expect
    .poll(() => document.querySelectorAll(`${root}>svg`).length)
    .toBeGreaterThan(0)
  const read = (name: string, keys: readonly string[]) =>
    [...document.querySelectorAll(`.cross ${name}`)].map((part) =>
      keys.map((key) => Number(part.getAttribute(key))),
    )
  const near = (all: readonly (readonly number[])[]) =>
    all.map((numbers) => numbers.map((number) => expect.closeTo(number, 0)))
  for (const { at, cross, crosses, lines = [], texts, touches } of steps) {
    if (touches) touch('touchmove', touches)
    else if (at) await Pointer.move(root, at)
    else await Pointer.leave()
    const outlines = crosses ?? (cross ? [cross] : [])
    const paths = () =>
      [...document.querySelectorAll('.cross path')].map((path) =>
        path.getAttribute('d'),
      )
    await expect.poll(paths).toEqual(outlines)
    await expect
      .poll(() => read('line', ['x1', 'y1', 'x2', 'y2']))
      .toEqual(near(lines))
    if (!texts) continue
    const words = [...document.querySelectorAll('.cross text')].map(
      (text) => text.textContent,
    )
    expect(words).toEqual(texts.map(([text]) => text))
    expect(read('text', ['x', 'y'])).toEqual(
      near(texts.map(([, x, y]) => [x, y])),
    )
  }
  touch('touchend', [])
  await expect.poll(() => document.querySelectorAll('.cross').length).toBe(0)
})
