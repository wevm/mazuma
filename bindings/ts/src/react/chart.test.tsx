import * as path from 'node:path'
import { renderToString } from 'react-dom/server'
import { beforeAll, describe, expect } from 'vitest'
import * as Browsers from '../../../../test/browsers.js'
import * as Bundle from '../../../../test/bundle.js'
import * as Package from '../../../../test/package.js'
import { Goals } from '../../../../test/react/goals.js'
import { Parts } from '../../../../test/react/parts.js'
import { Revenue } from '../../../../test/react/revenue.js'
import * as Reader from '../../../../test/reader.js'

const { test } = Browsers

let script = ''
beforeAll(async () => {
  const file = path.join(Package.root, 'test/react/client.tsx')
  const bundle = await Bundle.bundle({ file, name: 'react' })
  script = `import ${JSON.stringify(bundle.path)}`
})

describe.each(Browsers.names)('%s', (browser) => {
  test('a chart from the server hydrates without the core and then takes new data', async ({
    visit,
  }) => {
    const body = `<div id="root">${renderToString(<Revenue />)}</div>`
    const { page, requests } = await visit(browser, { body, script })
    await Reader.point(page, 0.12)
    await Reader.reads(page, 'Jan$41,200')
    expect(await page.locator('#marker').innerText()).toMatch(/^Jan 41200(\.\d+)? \d+$/)
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForFunction(() => document.querySelector('#clicked')?.textContent === 'Jan')
    expect(Reader.core(requests)).toEqual([])

    // The pointer waits at the place of the new bar before a slow core arrives.
    await page.route('**/*.wasm', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300))
      await route.continue()
    })
    await page.getByText('Add May').click()
    await Reader.point(page, 0.8)
    await Reader.reads(page, 'May$61,200')
    expect(Reader.wasm(requests)).toHaveLength(1)
  })

  test('round charts from the server hydrate without the core and then open', async ({ visit }) => {
    const body = `<div id="root" data-page="parts">${renderToString(<Parts />)}</div>`
    const { page, requests } = await visit(browser, { body, script })
    expect(await page.locator('.sanguine').count()).toBe(4)
    await page.locator('#fees .sanguine').hover({ position: { x: 480, y: 200 } })
    await page.waitForFunction(() => document.querySelector('#slice')?.textContent === 'Card')
    expect(Reader.core(requests)).toEqual([])

    await page.locator('#modules .sanguine').click({ position: { x: 100, y: 200 } })
    await page.locator('#modules').getByText('›', { exact: true }).waitFor()
    expect(Reader.wasm(requests)).toHaveLength(1)
    expect(await page.locator('#stages .own').count()).toBe(1)
  })

  test('elements of a server stay without the core, and then respond in the browser', async ({
    visit,
  }) => {
    const body = `<div id="root" data-page="goals">${renderToString(<Goals />)}</div>`
    const { page, requests } = await visit(browser, { body, script })
    const picture = page.locator('.sanguine>svg').first()
    const opacities = () =>
      picture
        .locator(':scope>path')
        .evaluateAll((bars) => bars.map((bar) => getComputedStyle(bar).opacity))
    expect(await picture.locator('.flag>path[stroke=currentColor]').count()).toBe(4)
    expect(await picture.locator('.flag').first().getAttribute('stroke-width')).toBe('2')
    expect(await picture.locator('title').last().textContent()).toBe('Goal & limit of Apr: 0')
    expect(await opacities()).toEqual(['1', '1', '1', '1'])
    await page.waitForTimeout(100)
    expect(Reader.core(requests)).toEqual([])

    await Reader.point(page, 0.12)
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForFunction(() => document.querySelector('svg>[style*="opacity:0.25"]'))
    expect(await opacities()).toEqual(['1', '0.25', '0.25', '0.25'])

    const flag = picture.locator('.flag').first()
    await flag.dispatchEvent('click')
    expect(await flag.locator('title').textContent()).toBe('Goal & limit of Jan: 1')
    await page.getByText('Remove').click()
    await page.waitForFunction(() => document.querySelectorAll('.flag').length === 3)
    expect(Reader.wasm(requests)).toHaveLength(1)
  })
})
