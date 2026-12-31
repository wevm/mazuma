// Compiles the package. Run `bun run --cwd ts build`. `dist/typescript` holds the result.

import * as fs from 'node:fs'
import * as path from 'node:path'

const folder = path.join(import.meta.dir, '..')
const root = path.join(folder, '..')
const output = path.join(root, 'dist/typescript')

type Entry = string | { readonly [condition: string]: Entry }

/** Points an entry at the compiled code. The repository itself runs from the source. */
function compile(entry: Entry): Entry {
  if (typeof entry === 'object')
    return Object.fromEntries(Object.entries(entry).map(([name, own]) => [name, compile(own)]))
  const file = entry.replace('./src/', './dist/')
  if (file.endsWith('.wasm')) return file
  return { types: file.replace(/tsx?$/, 'd.ts'), default: file.replace(/tsx?$/, 'js') }
}

const { scripts: _, ...manifest } = JSON.parse(
  fs.readFileSync(path.join(folder, 'package.json'), 'utf8'),
)
for (const key of ['exports', 'imports']) {
  const entries = Object.entries<Entry>(manifest[key])
  manifest[key] = Object.fromEntries(entries.map(([name, entry]) => [name, compile(entry)]))
}
manifest.main = './dist/index.js'

fs.rmSync(output, { force: true, recursive: true })
const compiler = path.join(root, 'node_modules/.bin/tsc')
const command = [compiler, '--noEmit', 'false', '--outDir', path.join(output, 'dist')]
const result = Bun.spawnSync(command, { cwd: folder, stderr: 'inherit', stdout: 'inherit' })
if (result.exitCode !== 0) throw new Error('The compiler failed.')
// The build of the core makes this library.
fs.copyFileSync(
  path.join(root, 'bindings/ts/src/internal/image.wasm'), path.join(output, 'dist/image.wasm'),
)
for (const name of ['LICENSE', 'README.md'])
  fs.copyFileSync(path.join(name === 'LICENSE' ? root : folder, name), path.join(output, name))
fs.writeFileSync(path.join(output, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
