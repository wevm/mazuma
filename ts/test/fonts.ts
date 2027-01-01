// Draws text with the same font files on every machine. System fonts differ
// between machines.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Page } from 'playwright'
import { folder } from './package.js'

/**
 * Returns the CSS rules for the font files. `Test` is the font. Its license is
 * free.
 */
export function rules(): string {
  const rules = [400, 600, 700].map((weight) => {
    const file = `node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff2`
    const data = fs.readFileSync(path.join(folder, file)).toString('base64')
    const source = `url(data:font/woff2;base64,${data})`
    return `@font-face{font-family:'Test';font-weight:${weight};src:${source}}`
  })
  return rules.join('')
}

/**
 * Waits for every font of a page. A picture before that moment has other
 * widths.
 */
export async function load(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all([...document.fonts].map((font) => font.load())),
  )
}
