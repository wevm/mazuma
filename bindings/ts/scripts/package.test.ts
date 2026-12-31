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

test('the package holds the compiled modules, five cores, and nothing else', () => {
  const sources = list(path.join(Package.root, 'bindings/ts/src'))
  const modules = sources.filter((file) => /^[^.]+\.tsx?$/.test(file))
  expect(modules).toContain('react/chart.tsx')
  const compiled = modules.map((file) => file.replace(/\.tsx?$/, ''))
  expect(list(Package.library).sort()).toEqual(
    [
      'LICENSE',
      'README.md',
      'package.json',
      ...[
        'internal/image.wasm',
        'internal/round.wasm',
        'internal/sanguine.wasm',
        'internal/server.wasm',
        'internal/small.wasm',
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
    budget: 12_550,
    code: "import { hydrate } from '@wevm/sanguine/client'\nhydrate(document.body)",
    core: undefined,
    // A chart with zoom or with a link loads these modules after its picture.
    later: ['explore', 'zoom'],
    name: 'client with zoom',
    target: 8_192,
  },
  {
    budget: 6_850,
    code: "import { hydrate } from '@wevm/sanguine/client'\nhydrate(document.body)",
    core: undefined,
    // Only a chart whose legend responds loads these modules.
    later: ['explore', 'legend'],
    name: 'client with a legend',
    target: 8_192,
  },
  {
    budget: 7_100,
    code: "import { hydrate } from '@wevm/sanguine/client'\nhydrate(document.body)",
    core: undefined,
    // Only a chart with functions for events loads these modules.
    later: ['explore', 'events'],
    name: 'client with events',
    target: 8_192,
  },
  {
    budget: 103_500,
    code: `import { bar, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [bar({ x: 'month', y: 'revenue' })] })`,
    core: 'small',
    name: 'mount',
    target: 25_600,
  },
  {
    budget: 116_000,
    code: `import { bar, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [bar({ x: 'month', y: 'revenue' })] })`,
    core: 'small',
    // The first chart that enters or that moves loads this module.
    later: ['animation'],
    name: 'mount with motion',
    target: 25_600,
  },
  {
    budget: 163_000,
    code: `import { bar, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [bar({ x: 'month', y: 'revenue' })], theme: {} })`,
    // A theme is one of the rare options that need the whole core.
    core: 'sanguine',
    name: 'mount with a theme',
    target: 25_600,
  },
  {
    budget: 180_000,
    code: `import { arc, mount } from '@wevm/sanguine'
mount(document.body, { data: [], marks: [arc({ value: 'revenue' })] })`,
    core: 'round',
    // A page with a pie loads one more module before its first drawing.
    later: ['round'],
    name: 'mount with a pie',
    target: 25_600,
  },
  {
    budget: 193_000,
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

test('the core of the server has 357,000 bytes with gzip or fewer', async ({ annotate }) => {
  const size = compress(read('server.wasm'))
  await annotate(`server.wasm: ${size} bytes with gzip.`)
  expect(size).toBeLessThanOrEqual(357_000)
})

test.for(['image', 'round', 'sanguine', 'small'])('the core %s reports its size', async (name, { annotate }) => {
  const core = read(`${name}.wasm`)
  const brotli = zlib.brotliCompressSync(core).length
  const sizes = `${compress(core)} with gzip, ${brotli} with brotli`
  await annotate(`${name}.wasm: ${core.length} bytes, ${sizes}. The target is 15360 with gzip.`)
  expect(core.length).toBeGreaterThan(0)
})
