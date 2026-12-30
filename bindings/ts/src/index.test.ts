import * as fs from 'node:fs'
import * as path from 'node:path'
import { bar, ChartError, layout, render, type ThemeName } from '@wevm/sanguine'
import { describe, expect, test } from 'vitest'
import * as Browsers from '../../../test/browsers.js'
import * as Bun from '../../../test/bun.js'
import * as Charts from '../../../test/charts.js'
import * as Command from '../../../test/command.js'
import { fees, revenue } from '../../../test/examples.js'
import * as Package from '../../../test/package.js'
import * as Reader from '../../../test/reader.js'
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

test.each(Themes.names)('the theme %s draws the same bytes from its name and its file', (name) => {
  for (const item of Charts.pick(['lines', 'patterns'])) {
    const chart = Charts.read(item)
    const expected = Command.draw([...item.args, '--theme', Themes.fileOf(name)])
    expect(expected).toMatch(/^<svg/)
    expect(render({ ...chart, theme: Themes.read(name) })).toBe(expected)
    expect(render({ ...chart, theme: name as ThemeName })).toBe(expected)
  }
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

test.each([1e-9, -2.5e-7, 1e16, 9.007e15])('the tooltip receives the value %s', (value) => {
  const chart = { data: [{ month: 'Jan', sales: value }], marks: [bar({ x: 'month', y: 'sales' })] }
  const html = render(chart, { as: 'html' })
  const numbers = html.match(/-?\d+(\.\d+)?(e-?\d+)?/g)?.map(Number)
  expect(numbers).toContain(value)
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

  test('a chart from the browser loads the core once, and no theme', async ({ visit }) => {
    const { page, requests } = await visit(browser, Site.fromBrowser(revenue))
    await Reader.point(page, 0.12)
    await Reader.reads(page, 'Jan$41,200')
    const first = await Reader.rests(page)

    await Reader.point(page, 0.8)
    await Reader.reads(page, 'Apr$49,800')
    expect(await Reader.rests(page)).toBeGreaterThan(first + 100)
    expect(Reader.wasm(requests)).toHaveLength(1)
    expect(requests.filter((path) => path.includes('/dist/themes/'))).toEqual([])
  })

  test('a page loads the core of its own charts alone', async ({ visit }) => {
    for (const [chart, name] of [
      [fees, 'round'],
      [revenue, 'sanguine'],
    ] as const) {
      const { requests } = await visit(browser, Site.fromBrowser(chart))
      expect(Reader.wasm(requests).map((path) => path.split('/').at(-1))).toEqual([`${name}.wasm`])
      expect(requests.some((path) => path.endsWith('/round.js'))).toBe(name === 'round')
    }
  })

  test('two themes on one page keep their looks, and each loads its own file', async ({
    visit,
  }) => {
    const { page, requests } = await visit(browser, Site.fromThemes(revenue, ['ink', 'soft']))
    const files = () => requests.filter((path) => path.includes('/dist/themes/')).sort()
    const read = (theme: string) =>
      page.evaluate((theme) => {
        const root = document.querySelector(`#${theme} .sanguine`)
        const [card, panel] = ['svg>rect', '.sg-panel'].map((selector) => {
          const element = root?.querySelector(selector)
          return element ? getComputedStyle(element) : undefined
        })
        return { card: card?.fill, font: panel?.fontFamily, panel: panel?.backgroundColor }
      }, theme)

    // A chart keeps its picture after a reader used both of them.
    for (const theme of ['ink', 'soft']) {
      await page.locator(`#${theme}`).hover()
      await page.locator(`#${theme} .sanguine.sg-on`).waitFor()
    }
    for (const theme of ['ink', 'soft'] as const) {
      const chart = `#${theme} .sanguine`
      const width = await page.locator(chart).evaluate((element) => element.clientWidth)
      await Reader.leave(page, chart)
      const expected = render({ ...revenue, theme, width })
      const picture = await Reader.pictures(page, chart, expected)
      expect(picture.drawn).toBe(picture.expected)
    }

    const [ink, soft] = await Promise.all(['ink', 'soft'].map(read))
    expect(ink?.card).toBe('rgb(251, 249, 244)')
    expect(soft?.card).toBe('rgb(255, 255, 255)')
    expect(ink?.panel).not.toBe(soft?.panel)
    expect(ink?.font).not.toBe(soft?.font)
    expect(files().map((path) => path.split('/').at(-1))).toEqual(['ink.js', 'soft.js'])

    const next = { ...revenue, theme: 'blueprint' } as const
    await page.evaluate((chart) => globalThis.charts[0]?.update(chart), next)
    expect((await read('ink')).card).toBe('rgb(28, 79, 150)')
    expect((await read('soft')).card).toBe('rgb(255, 255, 255)')
    expect(files()).toHaveLength(3)
  })
})
