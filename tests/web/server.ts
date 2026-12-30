// Serves pages with the packed library: charts from the server, and charts from the browser.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Chart } from '@wevm/sanguine'

type Library = typeof import('@wevm/sanguine')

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

/** Starts a server for an application folder. `pages` holds the page of each path. */
export function start(app: string, pages: Readonly<Record<string, Page>>) {
  return Bun.serve({
    fetch(request) {
      const { pathname } = new URL(request.url)
      const page = pages[pathname]
      if (page) return new Response(toHtml(page), { headers: { 'content-type': 'text/html' } })
      const file = path.join(app, path.normalize(pathname))
      if (!fs.existsSync(file) || !fs.statSync(file).isFile())
        return new Response('Not found', { status: 404 })
      const type = types[path.extname(file)] ?? 'text/plain'
      return new Response(Bun.file(file), { headers: { 'content-type': type } })
    },
    port: 0,
  })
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
export function fromServer(library: Library, chart: Chart, options = '{}'): Page {
  return {
    body: `<main id="chart">${library.render(chart, { as: 'html' })}</main>`,
    script: `import { hydrate } from '@wevm/sanguine/client'
globalThis.events = []
globalThis.chart = hydrate(document.querySelector('#chart'), {
  onClick: (active, event) => events.push(['click', active.title, event.type]),
  onHover: (active) => events.push(['hover', active?.title ?? null]),
  ...${options},
})`,
  }
}

/** A page with one chart in the theme ink, and one in soft. */
export function fromThemes(chart: Chart): Page {
  return {
    body: '<main id="ink"></main><main id="soft"></main>',
    script: `import { mount } from '@wevm/sanguine'
const chart = ${JSON.stringify(chart)}
globalThis.charts = ['ink', 'soft'].map((theme) =>
  mount(document.getElementById(theme), { ...chart, theme }))
await Promise.all(globalThis.charts.map((chart) => chart.ready))`,
  }
}

/** A page with functions for the marks of a chart. */
export function fromFunctions(): Page {
  return {
    body: '<main id="chart"></main>',
    script: `import { mount } from '@wevm/sanguine'
const data = [{ month: 'Jan', sales: 4 }, { month: 'Feb', sales: 9 }, { month: 'Mar', sales: 6 }]
const make = (limit) => ({ data, marks: [{
  shape: (bar) => bar.value > limit
    ? '<path class="own" d="M' + bar.x + ' ' + bar.y + 'h9v' + bar.height + 'h-9z"/>'
    : null,
  style: (bar) => ({ fill: bar.value > limit ? ['#ff0000', '#00ff00'] : '#0000ff' }),
  type: 'bar', x: 'month', y: 'sales' }] })
globalThis.make = make
globalThis.chart = mount(document.querySelector('#chart'), make(8))
await globalThis.chart.ready`,
  }
}

/** A page with a chart that the browser draws. */
export function fromBrowser(chart: Chart): Page {
  const data = JSON.stringify(chart).replaceAll('<', '\\u003c')
  return {
    body: '<main id="chart"></main>',
    script: `import { mount } from '@wevm/sanguine'
globalThis.events = []
globalThis.chart = mount(document.querySelector('#chart'), ${data}, {
  onClick: (active, event) => events.push(['click', active.title, event.type]),
  onHover: (active) => events.push(['hover', active?.title ?? null]),
})
await chart.ready`,
  }
}
