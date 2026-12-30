// The part of browser mode that runs in Node. A test in a page calls these functions as `commands`.

import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Page } from 'playwright'
import type { BrowserCommand, BrowserCommandContext } from 'vitest/node'
import type { Chart } from '@wevm/sanguine'
import * as Package from '../package.js'

declare module 'vitest/browser' {
  interface BrowserCommands {
    /** Clicks at a share of the width and the height of an element. */
    readonly clickAt: (selector: string, x: number, y: number) => Promise<void>
    /** Returns the errors that the page reported since the last call. */
    readonly problems: () => Promise<readonly string[]>
    /** Moves the pointer to a share of the width and the height of an element. */
    readonly point: (selector: string, x: number, y: number) => Promise<void>
    /** Draws a chart in Node, as a server does. */
    readonly renderChart: (chart: Chart) => Promise<string>
    /** Sets the page as a new test finds it. */
    readonly reset: () => Promise<void>
    /** Sets what the reader prefers. */
    readonly setMedia: (options: Media) => Promise<void>
    /** Touches the screen at a share of the width and the height of an element. */
    readonly tap: (selector: string, x: number, y: number) => Promise<void>
  }
}

export type Media = {
  readonly colorScheme?: 'dark' | 'light' | null
  readonly reducedMotion?: 'no-preference' | 'reduce' | null
}

type Library = typeof import('@wevm/sanguine')

const reported = new WeakMap<Page, string[]>()

/** Returns a place on the page in pixels. */
async function find(context: BrowserCommandContext, selector: string, x: number, y: number) {
  const box = await context.iframe.locator(selector).first().boundingBox()
  if (!box) throw new Error(`${selector} is not on the page.`)
  return [box.x + box.width * x, box.y + box.height * y] as const
}

const point: BrowserCommand<[string, number, number]> = async (context, selector, x, y) => {
  await context.page.mouse.move(...(await find(context, selector, x, y)))
}

const clickAt: BrowserCommand<[string, number, number]> = async (context, selector, x, y) => {
  await context.page.mouse.click(...(await find(context, selector, x, y)))
}

const tap: BrowserCommand<[string, number, number]> = async (context, selector, x, y) => {
  await context.page.touchscreen.tap(...(await find(context, selector, x, y)))
}

const problems: BrowserCommand<[]> = ({ page }) => reported.get(page)?.splice(0) ?? []

const renderChart: BrowserCommand<[Chart]> = async ({ project }, chart) => {
  const file = pathToFileURL(path.join(Package.library, 'dist/index.js')).href
  const library: Library = Package.isSource
    ? ((await project.vite.ssrLoadModule('@wevm/sanguine')) as Library)
    : await import(file)
  return library.render(chart, { as: 'html' })
}

const reset: BrowserCommand<[]> = async ({ page }) => {
  if (!reported.has(page)) {
    const problems: string[] = []
    reported.set(page, problems)
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text())
    })
  }
  await page.mouse.move(1, 1)
  await page.emulateMedia({ colorScheme: null, reducedMotion: null })
}

const setMedia: BrowserCommand<[Media]> = ({ page }, options) => page.emulateMedia(options)

export const commands = { clickAt, point, problems, renderChart, reset, setMedia, tap }
