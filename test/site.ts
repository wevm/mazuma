// Serves whole pages with the packed library: charts from the server, and charts from the browser.

import * as fs from 'node:fs'
import * as http from 'node:http'
import type { AddressInfo } from 'node:net'
import * as path from 'node:path'
import { type Chart, type Instance, render } from '@wevm/sanguine'
import { app } from './package.js'

declare global {
  var chart: Instance
  var charts: readonly Instance[]
}

const types: Readonly<Record<string, string>> = {
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
}

const imports = {
  imports: {
    '@wevm/sanguine': '/node_modules/@wevm/sanguine/dist/index.js',
    '@wevm/sanguine/client': '/node_modules/@wevm/sanguine/dist/client.js',
  },
}

export type Page = {
  /** HTML of the body. */
  readonly body: string
  /** JavaScript of the page, as a module. */
  readonly script?: string | undefined
  readonly style?: string | undefined
}

export type Site = {
  /** Adds a page, and returns its address. */
  readonly add: (page: Page) => string
  readonly stop: () => Promise<void>
}

/** Starts a server for pages and for the files of the application. */
export async function start(): Promise<Site> {
  const pages: string[] = []
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost')
    const page = pages[Number(pathname.slice('/pages/'.length))]
    if (page && pathname.startsWith('/pages/')) {
      response.writeHead(200, { 'content-type': 'text/html' }).end(page)
      return
    }
    const file = path.join(app, path.normalize(pathname))
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      response.writeHead(404).end('Not found')
      return
    }
    const type = types[path.extname(file)] ?? 'text/plain'
    response.writeHead(200, { 'content-type': type }).end(fs.readFileSync(file))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    add: (page) => `http://127.0.0.1:${port}/pages/${pages.push(toHtml(page)) - 1}`,
    async stop() {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
    },
  }
}

function toHtml(page: Page): string {
  const base = 'body{margin:0;padding:24px;background:light-dark(#f2f2f7,#000)}'
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Test</title>
<link rel="icon" href="data:,">
<style>:root{color-scheme:light dark}${base}${page.style ?? ''}</style>
<script type="importmap">${JSON.stringify(imports)}</script>
<body>${page.body}</body>
${page.script ? `<script type="module">${page.script}</script>` : ''}
</html>`
}

/** A page with a chart from the server. Its script loads the small client alone. */
export function fromServer(chart: Chart, options = '{}'): Page {
  return {
    body: `<main id="chart">${render(chart, { as: 'html' })}</main>`,
    script: `import { hydrate } from '@wevm/sanguine/client'
globalThis.chart = hydrate(document.querySelector('#chart'), ${options})`,
  }
}

/** A page with a chart that the browser draws. */
export function fromBrowser(chart: Chart): Page {
  return {
    body: '<main id="chart"></main>',
    script: `import { mount } from '@wevm/sanguine'
globalThis.chart = mount(document.querySelector('#chart'), ${toCode(chart)})
await chart.ready`,
  }
}

/** A page with the same chart in several themes. The id of each chart is its theme. */
export function fromThemes(chart: Chart, themes: readonly string[]): Page {
  return {
    body: themes.map((theme) => `<main id="${theme}"></main>`).join(''),
    script: `import { mount } from '@wevm/sanguine'
globalThis.charts = ${JSON.stringify(themes)}.map((theme) =>
  mount(document.getElementById(theme), { ...${toCode(chart)}, theme }))
await Promise.all(globalThis.charts.map((chart) => chart.ready))`,
  }
}

/** Writes a value for a script inside HTML. */
const toCode = (value: unknown) => JSON.stringify(value).replaceAll('<', '\\u003c')
