// Draws an SVG with the letters of the pictures, and decodes pictures. Chromium
// does both.

import { chromium } from 'playwright'
import * as Fonts from './fonts.js'
import * as Png from './png.js'

export type Studio = {
  readonly close: () => Promise<void>
  /** Decodes a file as a page shows it. */
  readonly decode: (bytes: Uint8Array, type: string) => Promise<Png.Image>
  /** Draws an SVG with `scale` pixels for each of its pixels. */
  readonly draw: (svg: string, scale: number) => Promise<Png.Image>
}

// Hints move each letter to whole pixels, and the size of a line then depends
// on the machine. The pictures have no hints, and no letters that depend on
// their neighbors.
const options = { args: ['--disable-lcd-text', '--font-render-hinting=none'] }
const letters = 'font-family:Test;font-variant-ligatures:no-contextual'
const style = `${Fonts.rules()}body{margin:0}svg{display:block}svg,text{${letters}}`

export async function open(): Promise<Studio> {
  const browser = await chromium.launch(options)
  const pages = new Map<number, ReturnType<typeof openPage>>()
  const openPage = async (deviceScaleFactor: number) => {
    const viewport = { height: 1_200, width: 1_300 }
    return (await browser.newContext({ deviceScaleFactor, viewport })).newPage()
  }
  const at = (scale: number) => {
    const page = pages.get(scale) ?? openPage(scale)
    pages.set(scale, page)
    return page
  }
  return {
    close: () => browser.close(),
    async decode(bytes, type) {
      const page = await at(1)
      const address = `data:${type};base64,${Buffer.from(bytes).toString('base64')}`
      const found = await page.evaluate(async (address) => {
        const blob = await (await fetch(address)).blob()
        const bitmap = await createImageBitmap(blob, {
          premultiplyAlpha: 'none',
        })
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
        const context = canvas.getContext('2d')!
        context.drawImage(bitmap, 0, 0)
        const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height)
        let text = ''
        for (let i = 0; i < data.length; i += 8_192)
          text += String.fromCharCode(...data.subarray(i, i + 8_192))
        return { height: bitmap.height, text: btoa(text), width: bitmap.width }
      }, address)
      const { height, text, width } = found
      return {
        data: new Uint8Array(Buffer.from(text, 'base64')),
        height,
        width,
      }
    },
    async draw(svg, scale) {
      const page = await at(scale)
      await page.setContent(`<style>${style}</style>${svg}`)
      await Fonts.load(page)
      return Png.read(
        await page.locator('body>svg').screenshot({ omitBackground: true }),
      )
    },
  }
}
