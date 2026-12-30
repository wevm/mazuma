// Measures what a page downloads. A budget fails the build when a file grows past it.
//
// Run `bun tests/web/size.ts` after `bun run build` in `bindings/ts`.
// A target is a goal. A budget is the size of today with a small margin.

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as zlib from 'node:zlib'
import { build } from 'vite'
import { app, install, root } from './install.js'

type Entry = {
  /** The largest size in bytes, gzip level 9. */
  readonly budget: number
  readonly code: string
  readonly name: string
  readonly target: number
  /** Whether the reader also downloads the core. */
  readonly withCore: boolean
}

const entries: readonly Entry[] = [
  {
    budget: 5_300,
    code: "import { hydrate } from '@wevm/sanguine/client'\nhydrate(document.body)",
    name: 'client for a chart from a server',
    target: 4_096,
    withCore: false,
  },
  {
    budget: 160_000,
    code: `import { bar, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [bar({ x: 'month', y: 'revenue' })] })`,
    name: 'bar chart that the browser draws',
    target: 25_600,
    withCore: true,
  },
]

const target = install()
const core = fs.readFileSync(path.join(target, 'dist/internal/sanguine.wasm'))
const compress = (data: Uint8Array | string) => zlib.gzipSync(data, { level: 9 }).length
let failures = 0

/** Bundles one entry with Vite, and returns the code that loads at once. */
async function bundle(entry: Entry): Promise<string> {
  const file = path.join(app, 'entry.js')
  fs.writeFileSync(file, entry.code)
  const result = await build({
    build: { rollupOptions: { input: file }, target: 'es2022', write: false },
    configFile: false,
    logLevel: 'silent',
    root: app,
  })
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((part) =>
    'output' in part ? part.output : [],
  )
  // Vite writes the modules of a dynamic import apart. A page loads them only for new data.
  const chunks = outputs.flatMap((part) => (part.type === 'chunk' ? [part] : []))
  const first = chunks.find((chunk) => chunk.isEntry)
  if (!first) throw new Error('Vite wrote no entry.')
  const shared = chunks.filter((chunk) => first.imports.includes(chunk.fileName))
  return [first, ...shared].map((chunk) => chunk.code).join('\n')
}

console.log(`core: ${core.length} bytes, ${compress(core)} with gzip, ${
  zlib.brotliCompressSync(core).length
} with brotli. The target is 15360 with gzip.`)
for (const entry of entries) {
  const code = await bundle(entry)
  const size = compress(code) + (entry.withCore ? compress(core) : 0)
  const isOver = size > entry.budget
  if (isOver) failures += 1
  const goal = size > entry.target ? `misses the target of ${entry.target}` : 'meets its target'
  console.log(
    `${isOver ? 'FAIL' : 'ok'} ${entry.name}: ${size} bytes with gzip, ${goal}. ` +
      `The budget is ${entry.budget}. Code: ${code.length} bytes.`,
  )
}

// A browser never downloads this file.
const serverBudget = 205_000
const server = compress(fs.readFileSync(path.join(target, 'dist/internal/server.wasm')))
if (server > serverBudget) failures += 1
const verdict = server > serverBudget ? 'FAIL' : 'ok'
console.log(`${verdict} server: ${server} bytes with gzip. The budget is ${serverBudget}.`)
process.exit(failures > 0 ? 1 : 0)
