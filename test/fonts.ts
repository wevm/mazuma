// Draws text with the same font files on every machine. System fonts differ between machines.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Page } from 'playwright'
import { root } from './package.js'

// A font file for each font that a theme names. The files have free licenses.
const files = {
  'New York': 'source-serif-4',
  'SF Mono': 'jetbrains-mono',
  'SF Pro Rounded': 'nunito',
  Test: 'inter',
} as const

/** Returns the CSS rules for font files. */
export function rules(families: readonly (keyof typeof files)[] = ['Test']): string {
  const rules = families.flatMap((family) =>
    [400, 600, 700].map((weight) => {
      const name = files[family]
      const file = `node_modules/@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2`
      const data = fs.readFileSync(path.join(root, file)).toString('base64')
      const source = `url(data:font/woff2;base64,${data})`
      return `@font-face{font-family:'${family}';font-weight:${weight};src:${source}}`
    }),
  )
  return rules.join('')
}

/** Returns the rules for all the font files. */
export const all = () => rules(Object.keys(files) as (keyof typeof files)[])

/** Puts the font of the tests in the place of the system fonts. */
export const pin = (text: string) =>
  text.replaceAll('-apple-system, BlinkMacSystemFont, system-ui', 'Test')

/** Waits for every font of a page. A picture before that moment has other widths. */
export async function load(page: Page): Promise<void> {
  await page.evaluate(() => Promise.all([...document.fonts].map((font) => font.load())))
}
