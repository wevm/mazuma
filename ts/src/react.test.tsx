import { renderToString } from 'react-dom/server'
import { expect, test } from 'vitest'
import { bar } from '../../test/typescript.js'
import { Chart } from '../../test/typescript_react.js'

test('a server draws a picture that follows the width of its element', () => {
  const data = [{ month: 'Jan', sales: 4 }]
  const chart = { data, marks: [bar({ x: 'month', y: 'sales' })], title: 'Sales' }
  const html = renderToString(<Chart chart={chart} className="sales" />)
  expect(html).toMatch(/^<div class="sales"><svg [^>]*style="display:block;width:100%"/)
  expect(html).toContain('viewBox="0 0 640 384"')
  expect(html).not.toContain('width="640" height="384" viewBox')
  expect(html).toContain('>Jan</text>')
})
