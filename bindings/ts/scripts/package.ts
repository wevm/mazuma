// Compiles the package, and packs it as npm would publish it.
// Run `bun scripts/package.ts` in `bindings/ts`. `dist/npm/sanguine.tgz` holds the result.
// `--version 0.0.1-20261230044400` sets the version of a release.

import * as fs from 'node:fs'
import * as path from 'node:path'

const folder = path.join(import.meta.dir, '..')
const root = path.join(folder, '../..')
const output = path.join(root, 'dist/npm')
const stage = path.join(output, 'package')

function run(command: readonly string[], cwd: string): void {
  const result = Bun.spawnSync([...command], { cwd, stderr: 'inherit', stdout: 'ignore' })
  if (result.exitCode !== 0) throw new Error(`${command.join(' ')} failed.`)
}

/** Points an entry at the compiled code. The repository itself runs from the source. */
function compile(entry: string) {
  const file = entry.replace('./src/', './dist/')
  if (!entry.endsWith('.ts')) return file
  return { types: file.replace(/ts$/, 'd.ts'), default: file.replace(/ts$/, 'js') }
}

fs.rmSync(output, { force: true, recursive: true })
fs.mkdirSync(stage, { recursive: true })
const compiler = path.join(root, 'node_modules/.bin/tsc')
run([compiler, '--noEmit', 'false', '--outDir', path.join(stage, 'dist')], folder)
for (const name of ['round.wasm', 'sanguine.wasm', 'server.wasm'])
  fs.copyFileSync(
    path.join(folder, 'src/internal', name),
    path.join(stage, 'dist/internal', name),
  )
for (const name of fs.readdirSync(path.join(folder, 'src/themes')))
  if (name.endsWith('.json'))
    fs.copyFileSync(path.join(folder, 'src/themes', name), path.join(stage, 'dist/themes', name))
for (const name of ['LICENSE', 'README.md'])
  fs.copyFileSync(path.join(name === 'LICENSE' ? root : folder, name), path.join(stage, name))

const { devDependencies: _, scripts: __, ...manifest } = JSON.parse(
  fs.readFileSync(path.join(folder, 'package.json'), 'utf8'),
)
const entries = Object.entries<string>(manifest.exports)
manifest.exports = Object.fromEntries(entries.map(([name, entry]) => [name, compile(entry)]))
manifest.main = './dist/index.js'
const at = process.argv.indexOf('--version')
if (at >= 0) {
  const version = process.argv[at + 1] ?? ''
  if (!/^\d+\.\d+\.\d+(-\d+)?$/.test(version)) throw new Error(`Invalid version: ${version}`)
  manifest.version = version
}
fs.writeFileSync(path.join(stage, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
run(['bun', 'pm', 'pack', '--filename', path.join(output, 'sanguine.tgz')], stage)
