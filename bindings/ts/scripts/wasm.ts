// Builds the WebAssembly core, and puts it beside the code that loads it.
// Run `bun scripts/wasm.ts` in `bindings/ts`.

import * as fs from 'node:fs'
import * as path from 'node:path'

const root = path.join(import.meta.dir, '../../..')
const target = path.join(import.meta.dir, '../src/internal/sanguine.wasm')

function run(command: readonly string[]): void {
  const result = Bun.spawnSync([...command], { cwd: root, stderr: 'inherit', stdout: 'inherit' })
  if (result.exitCode !== 0) process.exit(result.exitCode)
}

run(['bun', 'scripts/generate_abi.ts', '--check'])
run([
  ...['blood', 'build', 'sanguine.abi', '--release', '--opt', 'z', '--lto', 'full'],
  ...['--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', target],
])

const module = new WebAssembly.Module(fs.readFileSync(target))
const imports = WebAssembly.Module.imports(module)
if (imports.length > 0) throw new Error(`The core imports ${JSON.stringify(imports)}.`)
