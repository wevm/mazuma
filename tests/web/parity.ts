// Draws every chart of the image tests with the packed library and with the command line.
// Both must write the same bytes.
//
// Run `bun tests/web/parity.ts` after `bun run build` in `bindings/ts`, and after
// `blood build sanguine.cli.main --release -o dist/sanguine`.

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as Charts from './charts.js'
import { install, root } from './install.js'

const library: typeof import('@wevm/sanguine') = await import(
  path.join(install(), 'dist/index.js')
)
let failures = 0

for (const item of Charts.cases)
  for (const appearance of ['auto', 'light', 'dark'] as const) {
    const result = Bun.spawnSync(
      [path.join(root, 'dist/sanguine'), 'draw', ...item.args, '--appearance', appearance],
      { cwd: path.join(root, 'tests/images/charts') },
    )
    const expected = result.stdout.toString()
    const chart = Charts.read(item)
    const actual = library.render(chart, { appearance })
    const html = library.render(chart, { appearance, as: 'html' })
    const problems = [
      result.exitCode === 0 ? '' : 'the command failed',
      expected === actual ? '' : 'the library writes other bytes',
      html.includes(actual) ? '' : 'the HTML holds another picture',
      library.layout(chart).items.length > 0 ? '' : 'the scene is empty',
    ].filter(Boolean)
    if (problems.length === 0) continue
    failures += 1
    console.error(`FAIL ${item.name} ${appearance}: ${problems.join(', ')}`)
  }

// A host without a file system passes a compiled core. The path of a mistake names its place.
const folder = path.join(root, 'dist/web/node_modules/@wevm/sanguine/dist/internal')
const module = new WebAssembly.Module(fs.readFileSync(path.join(folder, 'sanguine.wasm')))
const monthly = Charts.read(Charts.cases[0]!)
if (library.render(monthly, { module }) !== library.render(monthly)) {
  failures += 1
  console.error('FAIL a compiled core draws other bytes')
}
try {
  library.render({ ...monthly, marks: [library.bar({ x: 'month', y: 'profit' })] })
  failures += 1
  console.error('FAIL an unknown field draws a chart')
} catch (error) {
  if (!(error instanceof library.ChartError) || error.path !== 'marks[0].y') throw error
}

console.log(`${Charts.cases.length} charts in 3 appearances, ${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)
