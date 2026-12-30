// Compares two images of a chart, and draws text with one font on every machine.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Page } from 'playwright'

const root = path.join(import.meta.dir, '../..')

// A pixel differs when one channel moves by more than this. Smaller moves come from antialiasing.
const channelLimit = 32
// The largest share of pixels that may differ.
export const shareLimit = 0.0005

// A font file for each font that a theme names. The files have free licenses.
const files = {
  'New York': 'source-serif-4',
  'SF Mono': 'jetbrains-mono',
  'SF Pro Rounded': 'nunito',
  Test: 'inter',
} as const

/** Returns the rules for the font files. System fonts differ between machines. */
export function fontStyle(families: readonly (keyof typeof files)[] = ['Test']): string {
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
export const themeFonts = () => fontStyle(Object.keys(files) as (keyof typeof files)[])

/** Puts the font of the tests in the place of the system fonts. */
export const pinFonts = (text: string) =>
  text.replaceAll('-apple-system, BlinkMacSystemFont, system-ui', 'Test')

/** Returns the share of pixels that differ, or 1 when the sizes differ. */
export async function compare(page: Page, images: { a: Buffer; b: Buffer }): Promise<number> {
  const sources = [images.a, images.b].map((image) => image.toString('base64'))
  return page.evaluate(
    async (options) => {
      const [a, b] = await Promise.all(
        options.sources.map(async (source) => {
          const image = new Image()
          image.src = `data:image/png;base64,${source}`
          await image.decode()
          const canvas = new OffscreenCanvas(image.width, image.height)
          const context = canvas.getContext('2d')
          if (!context) throw new Error('The browser has no canvas.')
          context.drawImage(image, 0, 0)
          return context.getImageData(0, 0, image.width, image.height)
        }),
      )
      if (!a || !b || a.width !== b.width || a.height !== b.height) return 1
      let count = 0
      for (let at = 0; at < a.data.length; at += 4) {
        const pixels = [a.data, b.data].map((data) => data.subarray(at, at + 4))
        const moves = [0, 1, 2, 3].map((i) => (pixels[0]?.[i] ?? 0) - (pixels[1]?.[i] ?? 0))
        if (moves.some((move) => Math.abs(move) > options.channelLimit)) count += 1
      }
      return count / (a.width * a.height)
    },
    { channelLimit, sources },
  )
}
