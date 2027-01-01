// Drives real browsers from a test in Node. A test in browser mode uses
// `browser/` instead.

import {
  type Browser,
  type BrowserContextOptions,
  chromium,
  firefox,
  type Page,
  webkit,
} from 'playwright'
import { test as base } from 'vite-plus/test'
import * as Site from './site.js'

const engines = { chromium, firefox, webkit }

export type Name = keyof typeof engines
export const names = [
  'chromium',
  'firefox',
  'webkit',
] as const satisfies readonly Name[]

/** A page with what it did since it opened. */
export type Visit = {
  readonly page: Page
  /** The paths that the page asked for. */
  readonly requests: readonly string[]
}

/**
 * A `test` with browsers. A page that reports an error of its own fails the
 * test.
 */
export const test = base
  .extend('launch', { scope: 'file' }, async ({}, { onCleanup }) => {
    const running = new Map<Name, Promise<Browser>>()
    onCleanup(async () => {
      for (const browser of running.values()) await (await browser).close()
    })
    return (name: Name): Promise<Browser> => {
      const browser = running.get(name) ?? engines[name].launch()
      running.set(name, browser)
      return browser
    }
  })
  .extend('site', { scope: 'file' }, async ({}, { onCleanup }) => {
    const site = await Site.start()
    onCleanup(site.stop)
    return site
  })
  /** Opens an empty page. */
  .extend('open', async ({ launch }, { onCleanup }) => {
    const pages: Page[] = []
    onCleanup(async () => {
      for (const page of pages) await page.context().close()
    })
    return async (
      name: Name,
      options: BrowserContextOptions = {},
    ): Promise<Page> => {
      const context = await (await launch(name)).newContext(options)
      const page = await context.newPage()
      pages.push(page)
      page.setDefaultTimeout(10_000)
      return page
    }
  })
  /** Opens a page of the site, and waits until it asks for nothing more. */
  .extend('visit', async ({ open, site }, { onCleanup }) => {
    const problems: string[] = []
    onCleanup(() => {
      if (problems.length > 0)
        throw new Error(`The page reports: ${problems.join(', ')}`)
    })
    return async (
      name: Name,
      content: Site.Page,
      options: BrowserContextOptions = {},
    ): Promise<Visit> => {
      const page = await open(name, {
        viewport: { height: 800, width: 688 },
        ...options,
      })
      const requests: string[] = []
      page.on('pageerror', (error) => problems.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text())
      })
      page.on('request', (request) =>
        requests.push(new URL(request.url()).pathname),
      )
      await page.goto(site.add(content), { waitUntil: 'networkidle' })
      return { page, requests }
    }
  })
