import * as fs from 'node:fs'
import * as path from 'node:path'
import * as zlib from 'node:zlib'
import { expect, test } from 'vitest'
import * as Bundle from '../../../test/bundle.js'
import * as Package from '../../../test/package.js'

const compress = (data: Uint8Array | string) => zlib.gzipSync(data, { level: 9 }).length
const read = (file: string) => fs.readFileSync(path.join(Package.library, 'dist/internal', file))

const list = (folder: string) =>
  fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)))

test('the package holds the compiled modules, three cores, the themes, and nothing else', () => {
  const sources = list(path.join(Package.root, 'bindings/ts/src'))
  const modules = sources.filter((file) => /^[^.]+\.tsx?$/.test(file))
  expect(modules).toContain('react/chart.tsx')
  const compiled = modules.map((file) => file.replace(/\.tsx?$/, ''))
  const themes = sources.filter((file) => /^themes\/[^.]+\.json$/.test(file))
  expect(list(Package.library).sort()).toEqual(
    [
      'LICENSE',
      'README.md',
      'package.json',
      ...[
        'internal/round.wasm',
        'internal/sanguine.wasm',
        'internal/server.wasm',
        ...themes,
        ...compiled.flatMap((name) => [`${name}.d.ts`, `${name}.js`]),
      ].map((file) => `dist/${file}`),
    ].sort(),
  )
})

// A target is a goal. A budget is the size of today with a small margin. Both are bytes with gzip,
// level 9. The first entry is for a chart from a server, and the core stays on the server.
test.for([
  {
    budget: 5_500,
    code: "import { hydrate } from '@wevm/sanguine/client'\nhydrate(document.body)",
    core: undefined,
    name: 'client',
    target: 4_096,
  },
  {
    budget: 13_500,
    code: "import { hydrate } from '@wevm/sanguine/client'\nhydrate(document.body)",
    core: undefined,
    // A chart with zoom or with a link loads these modules after its picture.
    later: ['explore', 'zoom'],
    name: 'client with zoom',
    target: 8_192,
  },
  {
    budget: 191_500,
    code: `import { bar, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [bar({ x: 'month', y: 'revenue' })] })`,
    core: 'sanguine',
    name: 'mount',
    target: 25_600,
  },
  {
    budget: 203_000,
    code: `import { bar, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [bar({ x: 'month', y: 'revenue' })] })`,
    core: 'sanguine',
    // The first chart that enters or that moves loads this module.
    later: ['animation'],
    name: 'mount with motion',
    target: 25_600,
  },
  {
    budget: 215_000,
    code: `import { arc, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [arc({ value: 'revenue' })] })`,
    core: 'round',
    // A page with a pie loads one more module before its first drawing.
    later: ['round'],
    name: 'mount with a pie',
    target: 25_600,
  },
  {
    budget: 227_500,
    code: `import { arc, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [arc({ value: 'revenue' })] })`,
    core: 'round',
    later: ['round', 'animation', 'wheel'],
    name: 'mount with a pie and motion',
    target: 25_600,
  },
])('a page that uses $name downloads $budget bytes or fewer', async (entry, { annotate }) => {
  const name = `size-${entry.name.replaceAll(' ', '-')}`
  const { later = [] } = entry
  const { code } = await Bundle.bundle({ code: entry.code, later, name })
  const size = compress(code) + (entry.core ? compress(read(`${entry.core}.wasm`)) : 0)
  await annotate(`${entry.name}: ${size} bytes with gzip. The target is ${entry.target}.`)
  expect(size).toBeLessThanOrEqual(entry.budget)
})

test('the core of the server has 284,000 bytes with gzip or fewer', async ({ annotate }) => {
  const size = compress(read('server.wasm'))
  await annotate(`server.wasm: ${size} bytes with gzip.`)
  expect(size).toBeLessThanOrEqual(284_000)
})

test.for(['round', 'sanguine'])('the core %s reports its size', async (name, { annotate }) => {
  const core = read(`${name}.wasm`)
  const brotli = zlib.brotliCompressSync(core).length
  const sizes = `${compress(core)} with gzip, ${brotli} with brotli`
  await annotate(`${name}.wasm: ${core.length} bytes, ${sizes}. The target is 15360 with gzip.`)
  expect(core.length).toBeGreaterThan(0)
})
