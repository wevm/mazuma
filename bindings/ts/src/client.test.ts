import { render } from '@wevm/sanguine'
import { describe, expect } from 'vitest'
import * as Browsers from '../../../test/browsers.js'
import { fees, modules, revenue } from '../../../test/examples.js'
import * as Reader from '../../../test/reader.js'
import * as Site from '../../../test/site.js'

const { test } = Browsers

describe.each(Browsers.names)('%s', (browser) => {
  test('a chart from the server shows and moves its tooltip without the core', async ({
    visit,
  }) => {
    const { page, requests } = await visit(browser, Site.fromServer(revenue))
    await Reader.point(page, 0.12)
    await Reader.reads(page, 'Jan$41,200')
    const first = await Reader.rests(page)

    await Reader.point(page, 0.8)
    await Reader.reads(page, 'Apr$49,800')
    expect(await Reader.rests(page)).toBeGreaterThan(first + 100)

    await Reader.leave(page)
    expect(Reader.core(requests)).toEqual([])
  })

  test('new data on a chart from the server loads the core and keeps the tooltip', async ({
    visit,
  }) => {
    const { page, requests } = await visit(browser, Site.fromServer(revenue))
    const next = { ...revenue, data: [{ month: 'Dec', revenue: 90 }], title: 'December' }
    await Reader.point(page, 0.12)
    const width = await page.evaluate(async (next) => {
      await globalThis.chart.update(next)
      return document.querySelector('.sanguine')?.clientWidth ?? 0
    }, next)

    const picture = await Reader.pictures(page, '.sanguine', render({ ...next, width }))
    expect(picture.drawn).toBe(picture.expected)
    await Reader.reads(page, 'Dec$90')
    expect(Reader.wasm(requests)).toHaveLength(1)
  })

  test('a small new width scales the picture, and a large one draws it again', async ({
    visit,
  }) => {
    const options = `{ chart: ${JSON.stringify(revenue)} }`
    const { page, requests } = await visit(browser, Site.fromServer(revenue, options))
    await page.setViewportSize({ height: 800, width: 620 })
    await page.waitForTimeout(200)
    expect(Reader.core(requests)).toEqual([])

    await page.setViewportSize({ height: 800, width: 390 })
    await page.waitForFunction(() => {
      const svg = document.querySelector('.sanguine>svg')
      return Number(svg?.getAttribute('width')) === svg?.clientWidth
    })
    await Reader.point(page, 0.12)
    await Reader.reads(page, 'Jan$41,200')
    expect(Reader.wasm(requests)).toHaveLength(1)
  })
})

describe.each(Browsers.names)('%s with zoom', (browser) => {
  const zoomed = { ...revenue, zoom: { brush: true } } as const

  test('a chart from the server loads the core with its first gesture', async ({ visit }) => {
    const options = `{ chart: ${JSON.stringify(zoomed)} }`
    const { page, requests } = await visit(browser, Site.fromServer(zoomed, options))
    expect(requests.some((path) => path.endsWith('/zoom.js'))).toBe(true)
    await Reader.point(page, 0.12, 0.4)
    await Reader.reads(page, 'Jan$41,200')
    expect(Reader.core(requests)).toEqual([])

    const box = (await page.locator('.sg-grip').first().boundingBox())!
    await page.mouse.move(box.x + 22, box.y + 22)
    await page.mouse.down()
    await page.mouse.move(box.x + 250, box.y + 22, { steps: 6 })
    // The handle follows before the core is there.
    await page.mouse.up()
    await page.waitForFunction(() => globalThis.chart.zoom()?.isMoving === false)
    expect(await page.evaluate(() => globalThis.chart.zoom()?.isZoomed)).toBe(true)
    expect(Reader.wasm(requests)).toHaveLength(1)
    const names = await page.locator('.sanguine>svg>text').allTextContents()
    expect(names).not.toContain('Jan')
    expect(names).toContain('Apr')
  })

  test('a chart without zoom loads no module for it', async ({ visit }) => {
    const { requests } = await visit(browser, Site.fromBrowser(revenue))
    expect(requests.filter((path) => /(brush|explore|gestures|sync|zoom)\.js$/.test(path))).toEqual(
      [],
    )
  })
})

describe.each(Browsers.names)('%s without straight axes', (browser) => {
  test('a ring from the server answers without the core', async ({ visit }) => {
    const { page, requests } = await visit(browser, Site.fromServer(fees))
    await Reader.point(page, 0.7)
    await Reader.reads(page, 'Cardfees50Share50%')
    await Reader.point(page, 0.35, 0.8)
    await Reader.reads(page, 'Bankfees30Share30%')
    await Reader.leave(page)
    expect(Reader.core(requests)).toEqual([])
  })

  test('a tree from the server opens a branch when it has its chart', async ({ visit }) => {
    const options = `{ chart: ${JSON.stringify(modules)} }`
    const { page, requests } = await visit(browser, Site.fromServer(modules, options))
    const picture = page.locator('.sanguine>svg').first()
    const names = () => picture.locator(':scope>text').allTextContents()
    const first = await names()
    await Reader.point(page, 0.2)
    await page.locator('.sanguine.sg-on').waitFor()
    expect(Reader.core(requests)).toEqual([])
    await page.mouse.down()
    await page.mouse.up()
    await expect.poll(names).toEqual(['Modules', 'bundle', '›', 'react', 'dom', '30', 'core', '20'])
    expect(Reader.wasm(requests)).toHaveLength(1)

    await page.getByText('bundle', { exact: true }).click()
    await expect.poll(names).toEqual(first)
  })

  test('a tree from the server without its chart stays as it is', async ({ visit }) => {
    const { page, requests } = await visit(browser, Site.fromServer(modules))
    await Reader.point(page, 0.2)
    await page.locator('.sanguine.sg-on').waitFor()
    const cursor = await page.locator('.sanguine').evaluate((root) => getComputedStyle(root).cursor)
    expect(cursor).not.toBe('pointer')
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForTimeout(200)
    expect(await page.getByText('›', { exact: true }).count()).toBe(0)
    expect(Reader.core(requests)).toEqual([])
  })
})
