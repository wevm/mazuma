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
    /** Does what a mouse does, in pixels from the corner of an element. */
    readonly mouse: (selector: string, actions: readonly MouseAction[]) => Promise<void>
    /** Returns the errors that the page reported since the last call. */
    readonly problems: () => Promise<readonly string[]>
    /** Moves the pointer to a share of the width and the height of an element. */
    readonly point: (selector: string, x: number, y: number) => Promise<void>
    /** Draws a chart in Node, as a server does. */
    readonly renderChart: (chart: Chart) => Promise<string>
    /** Draws a chart as a picture in Node, and returns the bytes of the file. */
    readonly renderImage: (chart: Chart, format: 'png' | 'webp') => Promise<readonly number[]>
    /** Sets the page as a new test finds it. */
    readonly reset: () => Promise<void>
    /** Sets what the reader prefers. */
    readonly setMedia: (options: Media) => Promise<void>
    /** Touches the screen at a share of the width and the height of an element. */
    readonly tap: (selector: string, x: number, y: number) => Promise<void>
  }
}

/** One action of a mouse, or of a key that a reader holds. */
export type MouseAction =
  | readonly ['context' | 'double' | 'down' | 'up']
  | readonly ['move' | 'wheel', x: number, y: number]
  | readonly ['press' | 'release', key: string]

export type Media = {
  readonly colorScheme?: 'dark' | 'light' | null
  readonly reducedMotion?: 'no-preference' | 'reduce' | null
}

type Library = typeof import('@wevm/sanguine')
type ImageLibrary = typeof import('@wevm/sanguine/image')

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

const mouse: BrowserCommand<[string, readonly MouseAction[]]> = async (
  context,
  selector,
  actions,
) => {
  const { keyboard, mouse } = context.page
  const [left, top] = await find(context, selector, 0, 0)
  for (const [kind, x, y] of actions) {
    if (kind === 'context') {
      await mouse.down({ button: 'right' })
      await mouse.up({ button: 'right' })
    }
    if (kind === 'double')
      for (const clickCount of [1, 2]) {
        await mouse.down({ clickCount })
        await mouse.up({ clickCount })
      }
    if (kind === 'down') await mouse.down()
    if (kind === 'move') await mouse.move(left + Number(x), top + Number(y))
    if (kind === 'press') await keyboard.down(String(x))
    if (kind === 'release') await keyboard.up(String(x))
    if (kind === 'up') await mouse.up()
    if (kind === 'wheel') await mouse.wheel(Number(x), Number(y))
  }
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

const renderImage: BrowserCommand<[Chart, 'png' | 'webp']> = async (context, chart, format) => {
  const file = pathToFileURL(path.join(Package.library, 'dist/image.js')).href
  const library: ImageLibrary = Package.isSource
    ? ((await context.project.vite.ssrLoadModule('@wevm/sanguine/image')) as ImageLibrary)
    : await import(file)
  return [...library.image(chart, { format })]
}

const reset: BrowserCommand<[]> = async ({ page }) => {
  if (!reported.has(page)) {
    const problems: string[] = []
    reported.set(page, problems)
    page.on('pageerror', (error) => problems.push(error.message))
    page.on('console', (message) => {
      // The test server adds a script with a socket of its own to each page. No chart uses it.
      const isServer = message.location().url.includes('/@vite/client')
      if (message.type() === 'error' && !isServer) problems.push(message.text())
    })
  }
  await page.mouse.move(1, 1)
  await page.emulateMedia({ colorScheme: null, reducedMotion: null })
}

const setMedia: BrowserCommand<[Media]> = ({ page }, options) => page.emulateMedia(options)

export const commands = {
  clickAt,
  mouse,
  point,
  problems,
  renderChart,
  renderImage,
  reset,
  setMedia,
  tap,
}
