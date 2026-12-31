// Builds the WebAssembly libraries, and puts them beside the code that loads them.
// Run `bun scripts/wasm.ts` in `bindings/ts`.

import * as fs from 'node:fs'
import * as path from 'node:path'

const root = path.join(import.meta.dir, '../../..')
const folder = path.join(import.meta.dir, '../src/internal')

// A browser downloads the first two, and each of them only for a chart that needs it. It downloads
// the third one for a picture alone. The rules of the server are only in the last one.
const libraries = [
  { file: 'sanguine.wasm', name: 'sanguine.abi' },
  { file: 'round.wasm', name: 'sanguine.round.abi' },
  { file: 'image.wasm', name: 'sanguine.image.abi' },
  { file: 'server.wasm', name: 'sanguine.server.abi' },
]

function run(command: readonly string[]): void {
  const result = Bun.spawnSync([...command], { cwd: root, stderr: 'inherit', stdout: 'inherit' })
  if (result.exitCode !== 0) process.exit(result.exitCode)
}

run(['bun', 'scripts/generate_abi.ts', '--check'])
for (const { file, name } of libraries) {
  const target = path.join(folder, file)
  run([
    // Without `--strip-blame`, each check that can stop the core carries its place in the source.
    ...['blood', 'build', name, '--release', '--opt', 'z', '--lto', 'full', '--strip-blame'],
    ...['--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', target],
  ])
  const imports = WebAssembly.Module.imports(new WebAssembly.Module(fs.readFileSync(target)))
  if (imports.length > 0) throw new Error(`${file} imports ${JSON.stringify(imports)}.`)
}
