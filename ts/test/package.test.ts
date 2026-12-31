import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { expect, test } from 'vite-plus/test'
import * as Bytes from './bytes.js'
import * as Package from './package.js'
import * as Sizes from './sizes.js'

const list = (folder: string) =>
  fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(folder, path.join(entry.parentPath, entry.name)),
    )

test('the package holds each module with its source, and nothing from the tests', () => {
  const sources = list(path.join(Package.folder, 'src')).filter(
    (file) => /\.tsx?$/.test(file) && !file.includes('.test.'),
  )
  expect(sources).toContain('react/picture.browser.ts')
  const ends = ['.d.ts', '.d.ts.map', '.js', '.js.map']
  const compiled = sources.flatMap((file) =>
    ends.map((end) => `dist/${file.replace(/\.tsx?$/, end)}`),
  )
  const others = ['LICENSE', 'README.md', 'dist/image.wasm', 'package.json']
  expect(list(Package.library).sort()).toEqual(
    [...others, ...compiled, ...sources.map((file) => `src/${file}`)].sort(),
  )
  const manifest = fs.readFileSync(
    path.join(Package.library, 'package.json'),
    'utf8',
  )
  expect(manifest, 'a tool for the tests').not.toContain('evDependencies')
})

test(
  'an application finds each entry and its types',
  { timeout: 120_000 },
  () => {
    const run = (tool: string, args: readonly string[]) => {
      const file = path.join(Package.folder, 'node_modules/.bin', tool)
      const options = { cwd: Package.library, encoding: 'utf8' } as const
      const { status, stdout } = childProcess.spawnSync(file, args, options)
      expect(status, stdout).toBe(0)
    }
    run('publint', ['--strict'])
    // A file of WebAssembly has no types.
    run('attw', [
      '--pack',
      '--profile',
      'esm-only',
      '--exclude-entrypoints',
      './image.wasm',
    ])
  },
)

test.for(Sizes.cases)(
  '$name fits its budget, and has only the parts that it imports',
  (item) => {
    const { gzip, modules } = Bytes.measure(item.code)
    const without = item.modules
      .filter((name) => name.startsWith('-'))
      .map((name) => name.slice(1))
    const base = Sizes.base.filter((name) => !without.includes(name))
    const more = item.modules.filter((name) => !name.startsWith('-'))
    expect(modules).toEqual([...base, ...more].sort())
    expect(gzip).toBeLessThanOrEqual(item.budget)
  },
)

test('a picture as text has no code for a page', () => {
  const { gzip, modules } =
    Bytes.measure(`import { bar, render } from '@wevm/sanguine'
    const marks = [bar({ x: 'month', y: 'revenue' })]
    globalThis.picture = render({ data: [{ month: 'Jan', revenue: 41200 }], marks })`)
  const text = Sizes.base.filter(
    (name) => name !== 'internal/dom' && name !== 'mount',
  )
  expect(modules).toEqual([...text, 'internal/svg', 'render'].sort())
  expect(gzip).toBeLessThanOrEqual(4_740)
})

test('an import without a use adds no code', () => {
  const { code } = Bytes.measure(
    "import * as Sanguine from '@wevm/sanguine'\nimport '@wevm/sanguine/json'",
  )
  expect(code).toBe('')
})

test('the component for React adds no picture of the server to a browser', () => {
  const chart = `import { bar } from '@wevm/sanguine'
    import { Chart } from '@wevm/sanguine/react'
    globalThis.app = [Chart, bar]`
  const { gzip, modules } = Bytes.measure(chart, [
    'react',
    'react-dom',
    'react/jsx-runtime',
  ])
  expect(modules).not.toContain('internal/svg')
  expect(gzip).toBeLessThanOrEqual(5_800)
})
