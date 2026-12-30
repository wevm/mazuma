// Does what a reader does with the chart of a whole page, from a test in Node.

import * as assert from 'node:assert/strict'
import type { Page } from 'playwright'

/** Moves the pointer to a share of the width and the height of the chart. */
export async function point(page: Page, x: number, y = 0.6): Promise<void> {
  const box = await page.locator('.sanguine').boundingBox()
  assert.ok(box)
  await page.mouse.move(box.x + box.width * x, box.y + box.height * y)
}

/** Waits until the tooltip shows a text. */
export async function reads(page: Page, text: string): Promise<void> {
  await page.locator('.sanguine.sg-on').waitFor({ state: 'attached' })
  await page.waitForFunction(
    (text) => document.querySelector('.sg-panel')?.textContent === text,
    text,
  )
}

/** Moves the pointer away from the chart, and waits until the tooltip is gone. */
export async function leave(page: Page, chart = '.sanguine'): Promise<void> {
  await page.mouse.move(1, 1)
  await page.locator(`${chart}:not(.sg-on)`).waitFor()
}

/** Waits until the tooltip stays in one place, and returns its left edge. */
export async function rests(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const element = document.querySelector('.sg-panel')
    let last = Number.NaN
    for (let same = 0; same < 5; ) {
      await new Promise(requestAnimationFrame)
      const left = element?.getBoundingClientRect().left ?? 0
      same = left === last ? same + 1 : 0
      last = left
    }
    return last
  })
}

/** Waits until the tooltip is there, and nothing on the page moves. */
export async function settles(page: Page): Promise<void> {
  await page.locator('.sanguine.sg-on').waitFor({ state: 'attached' })
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((animation) => animation.finished)),
  )
  await rests(page)
}

/** Returns the picture of a chart and the expected one, both as the page writes them. */
export async function pictures(page: Page, chart: string, expected: string) {
  const picture = page.locator(`${chart}>svg`).first()
  const drawn = await picture.evaluate((svg) => svg.outerHTML)
  const parsed = await page.evaluate((text) => {
    const template = document.createElement('template')
    template.innerHTML = text
    return template.content.firstElementChild?.outerHTML
  }, expected)
  return { drawn, expected: parsed }
}

/** Returns the files of the core among the paths that a page asked for. */
export const core = (requests: readonly string[]) =>
  requests.filter((path) => /wasm|core|redraw/.test(path))

/** Returns the WebAssembly files among the paths that a page asked for. */
export const wasm = (requests: readonly string[]) =>
  requests.filter((path) => path.endsWith('.wasm'))
