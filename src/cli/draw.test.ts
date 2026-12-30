import { describe, expect } from 'vitest'
import * as Browsers from '../../test/browsers.js'
import * as Charts from '../../test/charts.js'
import * as Command from '../../test/command.js'
import * as Fonts from '../../test/fonts.js'

const { test } = Browsers
const base = 'body{margin:0}svg{display:block}'
const plain = `${Fonts.rules()}${base}svg,text{font-family:Test}`
const themed = `${Fonts.all()}${base}`

describe.concurrent.each(Charts.cases)('$name', (item) => {
  test.for(['light', 'dark'])('the picture has its approved look in %s', async (look, { open }) => {
    const svg = Command.draw([...item.args, '--appearance', look])
    const page = await open('chromium', {
      deviceScaleFactor: 2,
      viewport: { height: 900, width: 900 },
    })
    const style = item.args.includes('--theme') ? themed : plain
    await page.setContent(`<style>${style}</style>${Fonts.pin(svg)}`)
    await Fonts.load(page)
    const image = await page.locator('body>svg').screenshot({ omitBackground: true })
    expect(image).toMatchImage(`${item.name}-${look}`)
  })
})
