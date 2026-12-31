// Builds the WebAssembly libraries, and puts them beside the code that loads them.
// Run `bun scripts/wasm.ts` in `bindings/ts`.

import * as fs from 'node:fs'
import * as path from 'node:path'

const root = path.join(import.meta.dir, '../../..')
const folder = path.join(import.meta.dir, '../src/internal')
/** A copy of the source for the small core. */
const stage = path.join(root, 'dist/small')

// A browser downloads one of the first three for a chart: the small core for a common chart, the
// next one for a rare one, and the third one for a chart without straight axes. It downloads the
// fourth one for a picture alone. The rules of the server are only in the last one.
const libraries = [
  { cwd: stage, file: 'small.wasm', name: 'sanguine.abi' },
  { file: 'sanguine.wasm', name: 'sanguine.abi' },
  { file: 'round.wasm', name: 'sanguine.round.abi' },
  { file: 'image.wasm', name: 'sanguine.image.abi' },
  { file: 'server.wasm', name: 'sanguine.server.abi' },
]

function run(command: readonly string[], cwd = root): void {
  const result = Bun.spawnSync([...command], { cwd, stderr: 'inherit', stdout: 'inherit' })
  if (result.exitCode !== 0) process.exit(result.exitCode)
}

/**
 * Copies the core to a workspace of its own, and sets the constant that makes it small. The
 * compiler then leaves out the code after each call of `sanguine.edition.leave`.
 */
function prepare(): void {
  const members = ['src', 'src/abi', 'src/page']
  fs.rmSync(stage, { force: true, recursive: true })
  for (const member of members) {
    fs.mkdirSync(path.join(stage, member), { recursive: true })
    for (const file of fs.readdirSync(path.join(root, member)))
      if (file.endsWith('.blood') && !file.endsWith('_tests.blood'))
        fs.copyFileSync(path.join(root, member, file), path.join(stage, member, file))
  }
  const edit = (file: string, from: RegExp, to: string) => {
    const text = fs.readFileSync(path.join(root, file), 'utf8')
    if (!from.test(text)) throw new Error(`${file} holds no ${from}.`)
    fs.writeFileSync(path.join(stage, file), text.replace(from, to))
  }
  edit('src/edition.blood', /(?<=IS_SMALL: bool = )false/, 'true')
  // The tests of the core are not in this workspace.
  edit('src/package.blood', /^ *test_deps:.*\n/m, '')
  edit('workspace.blood', /members: \[[^\]]*\]/, `members: ${JSON.stringify(members)}`)
}

run(['bun', 'scripts/generate_abi.ts', '--check'])
prepare()
for (const { cwd = root, file, name } of libraries) {
  const target = path.join(folder, file)
  const command = [
    // Without `--strip-blame`, each check that can stop the core carries its place in the source.
    ...['blood', 'build', name, '--release', '--opt', 'z', '--lto', 'full', '--strip-blame'],
    ...['--target', 'wasm32-unknown-unknown', '--emit', 'cdylib', '-o', target],
  ]
  run(command, cwd)
  const imports = WebAssembly.Module.imports(new WebAssembly.Module(fs.readFileSync(target)))
  if (imports.length > 0) throw new Error(`${file} imports ${JSON.stringify(imports)}.`)
}
