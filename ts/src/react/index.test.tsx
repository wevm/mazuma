import * as path from 'node:path'
import { Bar } from '@wevm/sanguine'
import { Chart } from '@wevm/sanguine/react'
import { renderToString } from 'react-dom/server'
import { beforeAll, describe, expect } from 'vite-plus/test'
import * as Browsers from '../../test/browsers.js'
import * as Bundle from '../../test/bundle.js'
import * as Bytes from '../../test/bytes.js'
import { Goals } from '../../test/react/goals.js'
import { Revenue } from '../../test/react/revenue.js'
import { Shares } from '../../test/react/shares.js'

const { test } = Browsers

let script = ''
beforeAll(async () => {
  const file = path.join(import.meta.dirname, '../../test/react/client.tsx')
  const bundle = await Bundle.bundle({ file, name: 'react' })
  script = `import ${JSON.stringify(bundle.path)}`
})

/**
 * Keeps the picture of the server, to compare it with the one on the page
 * later.
 */
const keep =
  '<script>globalThis.first = document.querySelector("#root svg")</script>'
const isFirst = () =>
  document.querySelector('#root svg') ===
  (globalThis as { first?: unknown }).first

test('a server draws a picture that follows the width of its element', () => {
  const data = [{ month: 'Jan', sales: 4 }]
  const chart = {
    data,
    marks: [Bar.create({ x: 'month', y: 'sales' })],
    title: 'Sales',
  }
  const html = renderToString(<Chart chart={chart} className="sales" />)
  expect(html).toMatch(
    /^<div class="sales" style="position:relative"><div><div><svg viewBox="0 0 640 384" /,
  )
  expect(html).toContain('style="display:block;pointer-events:none;width:100%"')
  expect(html).toContain('fill="light-dark(#0088ff,#0091ff)"')
  expect(html).toContain('>Jan</text>')
})

test('a server draws the elements of an app inside a chart and on top of it', () => {
  const goals = renderToString(<Goals />)
  expect(
    goals.match(/<g><g class="flag" pointer-events="auto" stroke-width="2">/g),
  ).toHaveLength(4)
  expect(goals).toContain('<title>Goal &amp; limit of Apr: 0</title>')
  expect(goals.match(/light-dark\(#30a46c,#3dd68c\)/g)).toHaveLength(2)
  const revenue = renderToString(<Revenue />)
  expect(revenue).toContain('<output id="marker">No month</output>')
  expect(revenue).toMatch(/<b class="name"[^>]*>revenue<\/b>/)
})

describe.each(Browsers.names)('%s', (browser) => {
  test('the browser keeps the picture of the server, and draws new data', async ({
    visit,
  }) => {
    const body = `<div id="root">${renderToString(<Revenue />)}</div>${keep}`
    const { page } = await visit(browser, { body, script })
    const box = (await page.locator('#root svg').boundingBox())!
    await page.mouse.move(box.x + box.width * 0.12, box.y + box.height * 0.6)
    await expect
      .poll(() => page.locator('#marker').innerText())
      .toBe('Jan 41200 Jan 564')
    expect(await page.locator('body').innerText()).toContain('revenue  $41,200')
    expect(await page.evaluate(isFirst)).toBe(true)

    await page.getByText('Draw again').click()
    expect(await page.locator('#count').innerText()).toBe('1')
    expect(
      await page.evaluate(isFirst),
      'a render without a change draws nothing',
    ).toBe(true)

    await page.getByText('Tooltip').click()
    await page.mouse.move(box.x + box.width * 0.12, box.y + box.height * 0.6)
    await expect
      .poll(() => page.locator('#marker').innerText())
      .toBe('No month')
    expect(await page.evaluate(isFirst)).toBe(true)

    await page.getByText('Tooltip').click()
    await page.getByText('Add May').click()
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.6)
    await expect
      .poll(() => page.locator('#marker').innerText())
      .toMatch(/^May 61200 May/)
    expect(await page.evaluate(isFirst)).toBe(false)
    expect(await page.locator('#root svg').count()).toBe(1)
  })

  test('a chart at another width draws once more before the page shows it', async ({
    visit,
  }) => {
    const body = `<div id="root" style="width:400px">${renderToString(<Revenue />)}</div>${keep}`
    const { page } = await visit(browser, { body, script })
    expect(await page.evaluate(isFirst)).toBe(false)
    expect(await page.locator('#root svg').getAttribute('width')).toBe('400')
  })

  test('the browser keeps the pictures of round charts, and a panel reads them', async ({
    visit,
  }) => {
    const html = renderToString(<Shares />)
    expect(html.match(/<svg viewBox/g)).toHaveLength(3)
    const keepAll =
      '<script>globalThis.first = [...document.querySelectorAll("#root svg")]</script>'
    const body = `<div id="root" data-page="shares">${html}</div>${keepAll}`
    const { page } = await visit(browser, { body, script })
    /** Counts the pictures of the server that the page still shows. */
    const count = () =>
      page.evaluate(
        () =>
          (
            globalThis as unknown as { readonly first: readonly Element[] }
          ).first.filter(
            (picture) =>
              picture.isConnected &&
              picture.parentElement?.lastChild === picture,
          ).length,
      )
    // The slider of the keys shows that the ring responds.
    await expect.poll(() => page.locator('#root input').count()).toBe(1)
    expect(await count()).toBe(3)
    expect(await page.locator('#root svg[role=img]').count()).toBe(3)

    const box = (await page
      .locator('#root svg[role=img]')
      .first()
      .boundingBox())!
    await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2)
    await expect.poll(() => page.locator('#part').innerText()).toBe('Card')
    expect(await count(), 'a panel draws nothing again').toBe(3)
  })

  test('elements of the app stay in the picture, and then respond', async ({
    visit,
  }) => {
    const html = renderToString(<Goals />)
    const body = `<div id="root" data-page="goals">${html}</div>${keep}`
    const { page } = await visit(browser, { body, script })
    expect(await page.evaluate(isFirst)).toBe(true)
    expect(await page.locator('.flag').count()).toBe(4)
    const flag = page.locator('.flag').first()
    await flag.dispatchEvent('click')
    expect(await flag.locator('title').textContent()).toBe(
      'Goal & limit of Jan: 1',
    )

    /** Returns the opacity at the end of each color. */
    const opacities = () =>
      page
        .locator('#root svg>path')
        .evaluateAll((bars) =>
          bars
            .slice(0, 4)
            .map(
              (bar) =>
                /, (0\.\d+)\)$/.exec(getComputedStyle(bar).fill)?.[1] ?? '1',
            ),
        )
    expect(await opacities()).toEqual(['1', '1', '1', '1'])
    await page.getByText('Pick').click()
    const pale = expect.stringContaining('0.25')
    await expect.poll(opacities).toEqual(['1', pale, pale, pale])
    await page.getByText('Remove').click()
    await expect.poll(() => page.locator('.flag').count()).toBe(3)
  })
})

test('the component brings no picture of a server and no unused part to a browser', () => {
  const measure = (names: string) =>
    Bytes.measure(
      `import { ${names} } from '@wevm/sanguine/react'\nglobalThis.app = [${names}]`,
      ['react', 'react-dom', 'react/jsx-runtime'],
    )
  const { gzip, modules } = measure('Bar, Chart')
  for (const name of [
    'internal/markup',
    'internal/svg',
    'react/shaped',
    'Tooltip',
    'Line',
  ])
    expect(modules).not.toContain(name)
  expect(gzip).toBeLessThanOrEqual(5_840)
  expect(
    measure('Bar, Chart, useActive, usePlot, useScale, useSeries, useZoom')
      .gzip - gzip,
  ).toBeLessThanOrEqual(900)
  expect(measure('Bar, Chart, Shaped, Styled').gzip - gzip).toBeLessThanOrEqual(
    1_250,
  )
})
