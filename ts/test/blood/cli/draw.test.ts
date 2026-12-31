import { describe, expect } from 'vite-plus/test'
import * as Browsers from '../../browsers.js'
import * as Charts from '../../charts.js'
import * as Command from '../../command.js'
import * as Fonts from '../../fonts.js'

const { test } = Browsers
const base = 'body{margin:0}svg{display:block}'
const style = `${Fonts.rules()}${base}svg,text{font-family:Test}`

describe.concurrent.each(Charts.cases)('$name', (item) => {
  test.for(['light', 'dark'])(
    'the picture has its approved look in %s',
    async (look, { open }) => {
      const svg = Command.draw([...item.args, '--appearance', look])
      const page = await open('chromium', {
        deviceScaleFactor: 2,
        viewport: { height: 900, width: 900 },
      })
      await page.setContent(`<style>${style}</style>${svg}`)
      await Fonts.load(page)
      const image = await page
        .locator('body>svg')
        .screenshot({ omitBackground: true })
      expect(image).toMatchImage(`${item.name}-${look}`)
    },
  )
})
