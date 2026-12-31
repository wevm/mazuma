import { afterAll, beforeAll, describe, expect } from 'vite-plus/test'
import * as Browsers from '../../browsers.js'
import * as Hosts from '../../server/hosts.js'
import { encode } from '../../server/messages.js'

const { test } = Browsers
const chart = `{"title":"Sales","data":[{"month":"Jan","sales":4},{"month":"Feb","sales":7}],
"marks":[{"type":"bar","x":"month","y":"sales"}]}`

let image = ''
let server: Hosts.Host | undefined
beforeAll(async () => {
  server = await Hosts.startNative()
  image = `${server.address}${encode(chart)}`
})
afterAll(() => server?.stop())

describe.each(Browsers.names)('%s', (browser) => {
  test('the headers of an image keep its colors in light and dark', async ({
    open,
  }) => {
    const colors: string[] = []
    const reports: string[] = []
    for (const colorScheme of ['light', 'dark'] as const) {
      const page = await open(browser, { colorScheme })
      page.on('console', (message) => reports.push(message.text()))
      await page.goto(image)
      const title = page.locator('text', { hasText: 'Sales' })
      colors.push(
        await title.evaluate((element) => getComputedStyle(element).fill),
      )
    }
    expect(new Set(colors).size).toBe(2)
    // Firefox asks for an icon of the site, and the headers block it.
    expect(reports.filter((text) => !text.includes('favicon.ico'))).toEqual([])
  })

  test('a page of another site shows the image', async ({ visit }) => {
    const { page } = await visit(browser, {
      body: `<img alt="Sales" src="${image}">`,
    })
    expect(new URL(page.url()).origin).not.toBe(new URL(image).origin)
    const width = page
      .locator('img')
      .evaluate((image: HTMLImageElement) => image.naturalWidth)
    expect(await width).toBe(640)
  })

  test('the headers of an image stop a script', async ({ open }) => {
    const page = await open(browser)
    await page.goto(image)
    const ran = await page.evaluate(() => {
      const script = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'script',
      )
      script.textContent =
        'document.documentElement.setAttribute("data-ran", "yes")'
      document.documentElement.append(script)
      return document.documentElement.getAttribute('data-ran')
    })
    expect(ran).toBeNull()
  })
})
