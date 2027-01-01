// Gives each test in browser mode an empty page, and fails a test whose page
// reports an error.

import { afterEach, beforeEach } from 'vite-plus/test'
import { commands } from 'vite-plus/test/browser'
import * as Reader from './reader.js'

const style = document.createElement('style')
style.textContent = `:root{color-scheme:light dark}
body{margin:0;padding:24px;background:light-dark(#f2f2f7,#000)}`
document.head.append(style)

beforeEach(async () => {
  document.body.replaceChildren()
  await commands.reset()
})

afterEach(async () => {
  Reader.close()
  const problems = await commands.problems()
  if (problems.length > 0)
    throw new Error(`The page reports: ${problems.join(', ')}`)
})
