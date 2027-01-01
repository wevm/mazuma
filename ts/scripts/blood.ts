// Builds what the package and its tests need from the core in Blood. Run
// `bun run build:blood` after a change to a `.blood` file.

import * as fs from 'node:fs'
import * as path from 'node:path'

const folder = path.join(import.meta.dirname, '..')
const root = path.join(folder, '..')

function build(name: string, output: string, options: readonly string[]): void {
  fs.mkdirSync(path.dirname(output), { recursive: true })
  const command = [
    'blood',
    'build',
    name,
    '--release',
    ...options,
    '-o',
    output,
  ]
  const result = Bun.spawnSync(command, {
    cwd: root,
    stderr: 'inherit',
    stdout: 'inherit',
  })
  if (result.exitCode !== 0) process.exit(result.exitCode)
}

/**
 * Builds a library that needs nothing from its host, so it starts at once in a
 * browser.
 */
function buildLibrary(name: string, output: string): void {
  // Without `--strip-blame`, each check that can stop the core carries its
  // place in the source.
  const options = [
    '--opt',
    'z',
    '--lto',
    'full',
    '--strip-blame',
    '--emit',
    'cdylib',
  ]
  build(name, output, [...options, '--target', 'wasm32-unknown-unknown'])
  const imports = WebAssembly.Module.imports(
    new WebAssembly.Module(fs.readFileSync(output)),
  )
  if (imports.length > 0)
    throw new Error(`${name} imports ${JSON.stringify(imports)}.`)
}

// The command line. The tests compare its pictures and its server with the
// package.
build('sanguine.cli.main', path.join(root, 'dist/sanguine'), [])
// The core for a comparison in Node and in a page. Only the tests load it.
buildLibrary('sanguine.abi', path.join(folder, 'test/dist/oracle.wasm'))
// The pixels and the letters of pictures. The entry `/image` loads it, and npm
// holds it.
buildLibrary('sanguine.image.abi', path.join(folder, 'src/image.wasm'))
