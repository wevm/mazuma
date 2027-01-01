// Each test adds a part to a chart on a page, as the parts for motion, zoom,
// and events do.
import { Bar, Chart, Scale, Tooltip } from '@wevm/sanguine'
import { expect, test } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Reader from '../test/browser/reader.js'
import * as Identity from './internal/identity.js'

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const make = (values: readonly number[]) => ({
  data: values.map((sales, i) => ({ month: months[i], sales })),
  marks: [Bar.create({ x: 'month', y: 'sales' })],
})
const values = [4, 9, 6, 7, 3, 8]

function show(chart: Chart.Chart) {
  const view = Chart.mount(Reader.addElement(), chart)
  Reader.onClose(view.destroy)
  return view
}
const texts = () =>
  [...document.querySelectorAll('main svg text')].map(
    (text) => text.textContent,
  )

test('an own tooltip takes the place of the plain one', async () => {
  const own: Chart.Part = (stage) => {
    const { root } = stage
    const panel = document.createElement('output')
    root.prepend(panel)
    root.onpointermove = ({ offsetX }) => {
      const [, , entries] = stage.scene.sources[0]!
      const found = entries.find(
        ({ box }) => box![0] <= offsetX && offsetX <= box![0] + box![2],
      )
      panel.textContent = found
        ? `${stage.scene.series[found.series]!.name}: ${found.value}`
        : ''
    }
  }
  show({ ...make(values), parts: [own] })
  const [bar] = document.querySelectorAll('main path')
  const box = bar!.getBoundingClientRect()
  const root = Reader.find('main>div').getBoundingClientRect()
  const share = (box.left + box.width / 2 - root.left) / root.width
  await commands.point('main>div', share, 0.5)
  await expect
    .poll(() => Reader.find('main output').textContent)
    .toBe('sales: 4')
})

test('a part hears each new position, and moves the reader to one', async () => {
  const heard: (string | undefined)[] = []
  let select = (_: number) => {}
  const events: Chart.Part = (stage) => {
    const { select: next } = stage
    select = (index) => void stage.select!(index)
    stage.select = (index) => {
      heard.push(months[stage.positions[index]!])
      return next!(index)
    }
  }
  show({ ...make(values), parts: [Tooltip.create(), events] })
  heard.length = 0
  select(2)
  expect(heard).toEqual(['Mar'])
  await commands.point('main>div', 0.02, 0.5)
  await expect.poll(() => heard).toEqual(['Mar', 'Jan'])
})

test('two charts share their position through one value', () => {
  /** Makes a part that every chart of a group takes. */
  const link = (): Chart.Part => {
    const stages: Chart.Stage[] = []
    let isMoving = false
    return (stage) => {
      const { select } = stage
      stages.push(stage)
      stage.select = (index) => {
        // The other charts answer, and they do not call back.
        if (!isMoving) {
          isMoving = true
          for (const other of stages) if (other !== stage) other.select?.(index)
          isMoving = false
        }
        return select!(index)
      }
    }
  }
  const group = link()
  show({ ...make(values), parts: [Tooltip.create(), group] })
  show({ ...make([1, 2, 3, 4, 5, 6]), parts: [Tooltip.create(), group] })
  const move = new PointerEvent('pointermove', { clientX: 30 })
  Reader.find('main:first-of-type>div').dispatchEvent(move)
  const panels = [...document.querySelectorAll<HTMLElement>('main>div>div')]
  expect(panels.map((panel) => panel.textContent)).toEqual([
    'Jan\nsales  4',
    'Jan\nsales  1',
  ])
})

test('a part pairs the shapes of two drawings, and moves them from their old place', async () => {
  const moved: string[] = []
  const motion: Chart.Part = (stage) => {
    let last = new Map<string, DOMRect>()
    return () => {
      const next = new Map<string, DOMRect>()
      Identity.name(stage.scene)
      for (const { element, name } of Identity.open(
        stage.scene,
        stage.root.lastElementChild!,
      )) {
        const box = element!.getBoundingClientRect()
        const old = last.get(name)
        next.set(name, box)
        if (!old || !name.includes('sales') || old.top === box.top) continue
        moved.push(name)
        element!.animate(
          [{ translate: `0 ${old.top - box.top}px` }, { translate: '0 0' }],
          50,
        )
      }
      last = next
    }
  }
  const chart = show({ ...make(values), parts: [motion] })
  expect(moved).toEqual([])
  // One month leaves, and the others keep their names.
  chart.update({ ...make([5, 9, 6, 7, 3]) })
  expect(moved).toEqual(['bar sales sales false,Jan 1'])
  expect(document.getAnimations()).toHaveLength(1)
})

test('a part changes each chart before its drawing, and removes its listeners at the end', () => {
  let count = 0
  const limit: Chart.Part = (stage) => {
    const { destroy, draw } = stage
    stage.draw = (chart) =>
      draw(chart && { ...chart, data: chart.data.slice(0, 2) })
    stage.destroy = () => {
      count++
      destroy()
    }
  }
  const view = Chart.mount(Reader.addElement(), {
    ...make(values),
    parts: [limit],
  })
  expect(texts().slice(0, 3)).toEqual(['Jan', 'Feb', '0'])
  view.update(make([5, 6, 7]))
  expect(texts().slice(0, 3)).toEqual(['Jan', 'Feb', '0'])
  view.destroy()
  expect(count).toBe(1)
})

test('a part shows a range of an axis, and draws a frame for each step', () => {
  /** Shows the names from one place to another. */
  const cut = (scale: Scale.Scale, from: number, to: number): Scale.Scale => ({
    ...scale,
    fit(track, scene) {
      scale.fit(track, scene)
      track.lo = from - 0.5
      track.hi = to + 0.5
      track.labels = track.labels.filter(([, at]) => at >= from && at <= to)
    },
    name: (_, at) => months[at]!,
  })
  let zoom = (_from: number, _to: number) => {}
  const chart = make(values)
  const part: Chart.Part = (stage) => {
    zoom = (from, to) =>
      stage.draw({
        ...chart,
        axes: { x: { scale: cut(Scale.band, from, to) } },
      })
  }
  show({ ...chart, parts: [part] })
  expect(texts().slice(0, 6)).toEqual(months)
  const start = performance.now()
  for (let step = 0; step < 60; step++) zoom(1 + (step % 2), 3)
  // A frame of 60 in a second has 16 milliseconds.
  expect((performance.now() - start) / 60).toBeLessThan(16)
  expect(texts().slice(0, 2)).toEqual(['Mar', 'Apr'])
})
