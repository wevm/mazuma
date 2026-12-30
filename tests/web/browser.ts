// Opens the packed library in Chromium, Firefox, and WebKit, and uses it as a reader does.
//
// Run `bun tests/web/browser.ts` after `bun run build` in `bindings/ts`. Name a browser to run
// it alone, such as `bun tests/web/browser.ts firefox`. `--only tap` runs the titles with a word.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { type Browser, chromium, firefox, webkit } from 'playwright'
import type { Chart } from '@wevm/sanguine'
import { type Behavior, behaviors, people, revenue, type Site, visits } from './behaviors.js'
import { app, install, root } from './install.js'
import * as Server from './server.js'

const engines = { chromium, firefox, webkit }
const library: typeof import('@wevm/sanguine') = await import(
  path.join(install(), 'dist/index.js')
)

/** Builds the React application with Vite, as an application does. */
function buildReact() {
  for (const name of fs.readdirSync(path.join(import.meta.dir, 'react')))
    fs.copyFileSync(path.join(import.meta.dir, 'react', name), path.join(app, name))
  fs.writeFileSync(
    path.join(app, 'index.html'),
    '<div id="root"></div><script type="module" src="/client.tsx"></script>',
  )
  const run = (command: readonly string[]) => {
    const result = Bun.spawnSync([...command], { cwd: app })
    if (result.exitCode !== 0) throw new Error(result.stderr.toString())
    return result.stdout.toString()
  }
  run([path.join(root, 'node_modules/.bin/vite'), 'build', '--outDir', '.'])
  const built = fs.readFileSync(path.join(app, 'index.html'), 'utf8')
  const script = /src="([^"]+)"/.exec(built)?.[1]
  if (!script) throw new Error('Vite wrote no script.')
  return {
    custom: run(['bun', 'server.tsx', 'custom']),
    html: run(['bun', 'server.tsx']),
    script: `import ${JSON.stringify(script)}`,
  }
}

const react = buildReact()
const wide = `{ chart: ${JSON.stringify(revenue)} }`
const pages: Readonly<Record<string, Server.Page>> = {
  '/browser': Server.fromBrowser(revenue),
  '/custom': Server.fromFunctions(),
  '/dots': Server.fromServer(library, people),
  '/lines': Server.fromServer(library, visits),
  '/react/browser': { body: '<div id="root"></div>', script: react.script },
  '/react/custom/browser': {
    body: '<div id="root" data-page="custom"></div>',
    script: react.script,
  },
  '/react/custom/server': {
    body: `<div id="root" data-page="custom">${react.custom}</div>`,
    script: react.script,
  },
  '/react/server': { body: `<div id="root">${react.html}</div>`, script: react.script },
  '/server': Server.fromServer(library, revenue),
  '/themes': Server.fromThemes(revenue),
  '/wide': Server.fromServer(library, revenue, wide),
}
const server = Server.start(app, pages)

async function check(browser: Browser, behavior: Behavior): Promise<void> {
  const viewport = { height: 800, width: 688 }
  const context = await browser.newContext({ viewport, ...behavior.context })
  const page = await context.newPage()
  page.setDefaultTimeout(5_000)
  const problems: string[] = []
  const requests: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.on('request', (request) => requests.push(new URL(request.url()).pathname))
  const render = (chart: Chart) => library.render(chart)
  const site: Site = { render, requests, url: server.url.href }
  try {
    await page.goto(new URL(behavior.path, server.url).href, { waitUntil: 'networkidle' })
    await behavior.run(page, site)
    if (problems.length > 0) throw new Error(`The page reports: ${problems.join('; ')}`)
  } finally {
    await context.close()
  }
}

const word = process.argv[process.argv.indexOf('--only') + 1] ?? ''
const isLimited = process.argv.includes('--only')
const named = Object.keys(engines).filter((name) => process.argv.includes(name))
let failures = 0

for (const [name, engine] of Object.entries(engines)) {
  if (named.length > 0 && !named.includes(name)) continue
  const browser = await engine.launch()
  for (const behavior of behaviors) {
    if (isLimited && !behavior.title.includes(word)) continue
    try {
      await check(browser, behavior)
      console.log(`ok ${name}: ${behavior.title}`)
    } catch (error) {
      failures += 1
      console.error(`FAIL ${name}: ${behavior.title}\n  ${error}`)
    }
  }
  await browser.close()
}

await server.stop()
console.log(`${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)
