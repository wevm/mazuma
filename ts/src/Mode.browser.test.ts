import { Chart, Events } from '@wevm/sanguine'
import { afterAll, beforeAll, expect, test } from 'vite-plus/test'
import { commands, page, userEvent } from 'vite-plus/test/browser'
import * as Charts from '../test/browser/charts.js'
import * as Reader from '../test/browser/reader.js'
import * as Recordings from '../test/browser/recordings.js'
import * as Examples from '../test/examples.js'
import { open } from '../test/file.js'

/** Shows a chart in its own size, with a part that reads it. */
function show(chart: Chart.Chart) {
  const host = Reader.addElement()
  host.style.width = `${chart.width ?? 640}px`
  const reader = Events.create()
  const view = Chart.mount(host, { ...chart, parts: [...chart.parts!, reader] })
  Reader.onClose(view.destroy)
  return reader
}
const point = (x: number, y: number) => commands.point('main>div', x, y)
const press = (key: string) => userEvent.keyboard(`{${key}}`)

beforeAll(() => page.viewport(1024, 900))
afterAll(() => page.viewport(688, 800))

test('the arrow keys go around a ring, and Escape leaves it', async () => {
  const chart = open({ ...Examples.fees })
  const { active } = show(chart)
  for (const [key, title] of [
    ['Tab', 'Card'],
    ['ArrowRight', 'Bank'],
    ['ArrowDown', 'Cash'],
    ['ArrowRight', 'Card'],
    ['ArrowLeft', 'Cash'],
    ['Home', 'Card'],
    ['End', 'Cash'],
  ] as const) {
    await press(key)
    await expect.poll(() => active()?.title, { message: key }).toBe(title)
  }
  await press('Escape')
  expect(active()).toBeUndefined()
})

test.for([...Charts.names, ...Charts.spots])(
  'the keys reach every part of the %s',
  (name) => {
    const chart = open(Charts.read(name))
    const { active, select } = show(chart)
    const input = Reader.find<HTMLInputElement>('main input')
    const count = Number(input.max) + 1
    expect(count).toBeGreaterThan(1)
    const seen = new Set<number>()
    const queue = [0]
    // Each part is one step from another, so a walk from the first one meets
    // all of them.
    for (let at = queue.shift(); at !== undefined; at = queue.shift())
      for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
        seen.add(at)
        select(at)
        input.dispatchEvent(
          new KeyboardEvent('keydown', { bubbles: true, key }),
        )
        const next = active()!.index
        if (!seen.has(next) && !queue.includes(next)) queue.push(next)
      }
    // The arrows of a grid of dots do not lead into each corner, and the keys
    // for pages do.
    if (name !== 'scatter') expect(seen.size).toBe(count)
  },
)

test.for(Recordings.pointed)(
  'a pointer on %s finds the value of Recharts',
  async (name) => {
    const { chart: file, recorded } = Recordings.read(name)
    const chart = open(file)
    const { active } = show(chart)
    const values = () => active()?.items.map(({ value }) => value) ?? []
    for (const hover of recorded.hovers) {
      const expected = Recordings.parse(hover.tooltip)
      if (!expected) continue
      await point(hover.x / recorded.width, hover.y / recorded.height)
      await expect.poll(() => values()[0]).toBe(expected.values[0])
      expect(values().slice(0, expected.values.length)).toEqual(expected.values)
      // Recharts counts the rows of these examples, because their marks have no
      // names.
      const title = expected.title.replace(' - ', ' → ')
      if (!/^\d$/.test(title)) expect(active()!.title).toBe(title)
    }
  },
)

test.for(Recordings.pressed)(
  'the keys move through %s as in Recharts',
  async (name, own) => {
    const { chart: file, recorded } = Recordings.read(name)
    const chart = open(file)
    // The funnel of Recharts stays at its first stage, and a chart without keys
    // has no focus here.
    if (name.startsWith('Funnel')) return own.skip()
    const { active } = show(chart)
    for (const { key, tooltip } of recorded.keys) {
      await press(key || 'Tab')
      const { values } = Recordings.parse(tooltip)!
      const found = active()?.items.map(({ value }) => value)
      expect(found?.slice(0, values.length)).toEqual(values)
    }
  },
)

test.for(
  [...Charts.names, ...Charts.spots].flatMap((name) =>
    [240, 342, 640].map((width) => ({ name, width })),
  ),
)(
  'the panel lies beside each mark of a $name of $width pixels',
  async (item) => {
    const chart = open({ ...Charts.read(item.name), width: item.width })
    await commands.setMedia({ reducedMotion: 'reduce' })
    const { select } = show(chart)
    const card = Reader.find('main>div').getBoundingClientRect()
    const count = Number(Reader.find<HTMLInputElement>('main input').max) + 1
    for (let at = 0; at < count; at++) {
      select(at)
      const panel = Reader.find('main>div>div').getBoundingClientRect()
      const outside = Math.max(
        card.left - panel.left,
        card.top - panel.top,
        panel.right - card.right,
        panel.bottom - card.bottom,
      )
      expect(
        outside,
        `position ${at} has its panel outside of the card`,
      ).toBeLessThan(0.51)
    }
  },
)
