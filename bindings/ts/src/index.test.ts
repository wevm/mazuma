import * as fs from 'node:fs'
import * as path from 'node:path'
import {
  bar,
  type Chart,
  ChartError,
  CrashError,
  dot,
  layout,
  render,
  type Theme,
} from '@wevm/sanguine'
import { describe, expect, test } from 'vitest'
import * as Browsers from '../../../test/browsers.js'
import * as Bun from '../../../test/bun.js'
import * as Charts from '../../../test/charts.js'
import * as Command from '../../../test/command.js'
import { fees, revenue } from '../../../test/examples.js'
import * as Package from '../../../test/package.js'
import * as Reader from '../../../test/reader.js'
import { convert } from '../../../test/recharts/convert.js'
import * as Recordings from '../../../test/recharts/recordings.js'
import * as Site from '../../../test/site.js'
import * as Themes from '../../../test/themes.js'

const appearances = ['auto', 'light', 'dark'] as const

describe.each(Charts.cases)('$name', (item) => {
  test('the library draws the bytes of the command line', () => {
    const chart = Charts.read(item)
    for (const appearance of appearances) {
      const svg = render(chart, { appearance })
      expect(svg).toBe(Command.draw([...item.args, '--appearance', appearance]))
      expect(render(chart, { appearance, as: 'html' })).toContain(svg)
    }
    expect(layout(chart).items.length).toBeGreaterThan(0)
  })

  // Each mark then meets its own line of the picture.
  test('a function that returns nothing changes nothing', () => {
    const chart = Charts.read(item)
    const marks = chart.marks.map((mark) => {
      return mark.type === 'text' ? mark : { ...mark, shape: () => null, style: () => undefined }
    })
    const custom = { ...chart, marks } as typeof chart
    for (const as of ['html', 'svg'] as const)
      expect(render(custom, { as })).toBe(render(chart, { as }))
  })
})

test('Bun draws the bytes of Node', () => {
  const charts = Charts.cases.map(Charts.read)
  expect(Bun.render(charts)).toEqual(charts.map((chart) => render(chart)))
})

test('a compiled core draws the bytes of the core that the library loads', () => {
  for (const [name, chart] of [
    ['round', fees],
    ['sanguine', revenue],
  ] as const) {
    const file = path.join(Package.library, `dist/internal/${name}.wasm`)
    const module = new WebAssembly.Module(fs.readFileSync(file))
    expect(render(chart, { module })).toBe(render(chart))
  }
})

test('the small core draws the bytes of the whole core, or it stops', () => {
  const file = path.join(Package.library, 'dist/internal/small.wasm')
  const module = new WebAssembly.Module(fs.readFileSync(file))
  const drawn: string[] = []
  for (const item of Charts.cases) {
    const chart = Charts.read(item)
    for (const appearance of appearances) {
      let html: string
      try {
        html = render(chart, { appearance, as: 'html', module })
      } catch (error) {
        expect(error, item.name).toBeInstanceOf(CrashError)
        continue
      }
      expect(html, item.name).toBe(render(chart, { appearance, as: 'html' }))
      drawn.push(item.name)
    }
  }
  const common = ['daily', 'lines', 'monthly', 'scatter', 'signed', 'stack-area', 'stacked', 'time']
  expect(drawn).toEqual(expect.arrayContaining(common))
})

test('the small core draws most charts of a gallery', () => {
  const file = path.join(Package.library, 'dist/internal/small.wasm')
  const module = new WebAssembly.Module(fs.readFileSync(file))
  const recordings = Recordings.names.flatMap((name) => Recordings.read(name).charts)
  const charts = recordings.map((chart) => convert(chart) as Chart)
  const left = charts.filter((chart) => {
    try {
      return render(chart, { as: 'html', module }) !== render(chart, { as: 'html' })
    } catch (error) {
      expect(error).toBeInstanceOf(CrashError)
      return true
    }
  })
  expect(charts.length).toBeGreaterThan(100)
  // One has cells, and three have a rare curve.
  expect(left).toHaveLength(4)
})

test.each([1e-9, -2.5e-7, 1e16, 9.007e15])('the tooltip receives the value %s', (value) => {
  const chart = { data: [{ month: 'Jan', sales: value }], marks: [bar({ x: 'month', y: 'sales' })] }
  const html = render(chart, { as: 'html' })
  const numbers = html.match(/-?\d+(\.\d+)?(e-?\d+)?/g)?.map(Number)
  expect(numbers).toContain(value)
})

test('a page gets the times of the motion from a theme', () => {
  const html = render({ ...revenue, theme: Themes.own }, { as: 'html' })
  expect(html).toContain('--sg-fade:0.25s')
  // A pointer moves the tooltip in the first time, and a key moves it in the second one.
  expect(html).toContain('"motion":[0.3,0.15]')
})

test('a mistake in a chart names its place', () => {
  const data = [{ month: 'Jan', sales: 1 }]
  const mistakes = [
    ['a wrong field', bar({ x: 'month', y: 'profit' }), 'marks[0].y', 'no column'],
    [
      'a second declaration in a style',
      bar({ style: () => ({ fill: 'red;color:blue' }), x: 'month', y: 'sales' }),
      'marks[0].style',
      'is not a color',
    ],
    [
      'a function for a text',
      { style: () => ({}), type: 'text', x: 'month', y: 'sales' } as never,
      'marks[0].style',
      'style holds code',
    ],
  ] as const
  for (const [title, mark, path, message] of mistakes) {
    const draw = () => render({ data, marks: [mark] })
    expect(draw, title).toThrow(ChartError)
    expect(draw, title).toThrow(expect.objectContaining({ path }))
    expect(draw, title).toThrow(message)
  }
})

describe.each(Browsers.names)('%s', (browser) => {
  const { test } = Browsers

  test('a chart from the browser loads the core once', async ({ visit }) => {
    const { page, requests } = await visit(browser, Site.fromBrowser(revenue))
    await Reader.point(page, 0.12)
    await Reader.reads(page, 'Jan$41,200')
    const first = await Reader.rests(page)

    await Reader.point(page, 0.8)
    await Reader.reads(page, 'Apr$49,800')
    expect(await Reader.rests(page)).toBeGreaterThan(first + 100)
    expect(Reader.wasm(requests)).toHaveLength(1)
  })

  test('a page loads the core of its own charts alone', async ({ visit }) => {
    for (const [chart, name] of [
      [fees, 'round'],
      [revenue, 'small'],
      [{ ...revenue, zoom: true }, 'sanguine'],
    ] as const) {
      const { requests } = await visit(browser, Site.fromBrowser(chart))
      expect(Reader.wasm(requests).map((path) => path.split('/').at(-1))).toEqual([`${name}.wasm`])
      expect(requests.some((path) => path.endsWith('/round.js'))).toBe(name === 'round')
    }
  })

  test('two looks on one page stay apart, and a new theme changes one of them', async ({
    visit,
  }) => {
    const charts = { default: revenue, own: { ...revenue, theme: Themes.own } }
    const { page } = await visit(browser, Site.fromCharts(charts))
    const read = (id: string) =>
      page.evaluate((id) => {
        const root = document.querySelector(`#${id} .sanguine`)
        const [card, panel] = ['svg>rect', '.sg-panel'].map((selector) => {
          const element = root?.querySelector(selector)
          return element ? getComputedStyle(element) : undefined
        })
        return { card: card?.fill, font: panel?.fontFamily, panel: panel?.backgroundColor }
      }, id)

    // A chart keeps its picture after a reader used both of them.
    for (const id of Object.keys(charts)) {
      await page.locator(`#${id}`).hover()
      await page.locator(`#${id} .sanguine.sg-on`).waitFor()
    }
    for (const [id, own] of Object.entries(charts)) {
      const chart = `#${id} .sanguine`
      const width = await page.locator(chart).evaluate((element) => element.clientWidth)
      await Reader.leave(page, chart)
      // The second chart enters when the page scrolls to it. Its picture is exact after that.
      await page.locator(`${chart}>svg:first-of-type:not([style*="--sg-fade"])`).waitFor()
      const picture = await Reader.pictures(page, chart, render({ ...own, width }))
      expect(picture.drawn).toBe(picture.expected)
    }

    const [first, own] = await Promise.all(['default', 'own'].map(read))
    expect(first?.card).toBe('rgb(255, 255, 255)')
    expect(own?.card).toBe('rgb(255, 247, 242)')
    expect(own?.panel).not.toBe(first?.panel)
    expect(own?.font).toMatch(/^"?Verdana/)
    expect(first?.font).not.toContain('Verdana')

    const theme: Theme = { colors: { background: '#1C4F96' } }
    await page.evaluate((chart) => globalThis.charts[1]?.update(chart), { ...revenue, theme })
    expect((await read('default')).card).toBe('rgb(255, 255, 255)')
    expect((await read('own')).card).toBe('rgb(28, 79, 150)')
  })
})

describe.each(Browsers.names)('%s with the small core', (browser) => {
  const { test } = Browsers

  test('the whole core draws a chart that the small one leaves', async ({ visit }) => {
    // No word of this chart shows that a dot has a label.
    const chart = { ...revenue, marks: [dot({ label: true, x: 'month', y: 'revenue' })] }
    const { page, requests } = await visit(browser, Site.fromBrowser(chart))
    const files = Reader.wasm(requests).map((path) => path.split('/').at(-1))
    expect(files).toEqual(['small.wasm', 'sanguine.wasm'])
    const width = await page.locator('.sanguine').evaluate((element) => element.clientWidth)
    const picture = await Reader.pictures(page, '.sanguine', render({ ...chart, width }))
    expect(picture.drawn).toBe(picture.expected)
  })

  test('a mistake keeps its message and its place in a browser', async ({ visit }) => {
    const { page } = await visit(browser, Site.fromBrowser(revenue))
    const chart = { ...revenue, marks: [bar({ x: 'month', y: 'profit' })] }
    const error = await page.evaluate(async (chart) => {
      return globalThis.chart.update(chart).catch(({ message, name, path }) => {
        return { message, name, path }
      })
    }, chart)
    expect(error).toMatchObject({ name: 'ChartError', path: 'marks[0].y' })
    expect(error).toMatchObject({ message: expect.stringContaining("no column 'profit'") })
  })
})
