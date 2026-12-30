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

// One theme file gives one picture, from the command line and as an object of an application.
const themes = path.join(root, 'themes')
for (const file of fs.readdirSync(themes).sort())
  for (const item of Charts.cases.filter((item) => ['lines', 'patterns'].includes(item.name))) {
    const args = [...item.args, '--theme', path.join(themes, file)]
    const command = [path.join(root, 'dist/sanguine'), 'draw', ...args]
    const cwd = path.join(root, 'tests/images/charts')
    const expected = Bun.spawnSync(command, { cwd }).stdout.toString()
    const theme = JSON.parse(fs.readFileSync(path.join(themes, file), 'utf8'))
    const name = path.basename(file, '.json') as import('@wevm/sanguine').ThemeName
    const held = library.render({ ...Charts.read(item), theme })
    const named = library.render({ ...Charts.read(item), theme: name })
    if (expected.startsWith('<svg') && expected === held && expected === named) continue
    failures += 1
    console.error(`FAIL ${item.name} with ${file}: the hosts draw other bytes`)
  }

// A function that returns nothing changes nothing, so each mark meets its own line of the picture.
for (const item of Charts.cases)
  for (const as of ['html', 'svg'] as const) {
    const chart = Charts.read(item)
    const marks = chart.marks.map((mark) => {
      return mark.type === 'text' ? mark : { ...mark, shape: () => null, style: () => undefined }
    })
    const custom = library.render({ ...chart, marks } as typeof chart, { as })
    if (custom === library.render(chart, { as })) continue
    failures += 1
    console.error(`FAIL ${item.name}: a function without a result changes the ${as}`)
  }

// A style cannot add a second declaration, and a text has no function.
for (const [mark, message] of [
  [library.bar({ style: () => ({ fill: 'red;color:blue' }), x: 'a', y: 'b' }), 'is not a color'],
  [{ style: () => ({}), type: 'text', x: 'a', y: 'b' } as never, 'style holds code'],
] as const)
  try {
    library.render({ data: [{ a: 'x', b: 1 }], marks: [mark] })
    failures += 1
    console.error(`FAIL a chart draws, expected: ${message}`)
  } catch (error) {
    const isKnown = error instanceof library.ChartError && error.message.includes(message)
    if (!isKnown || error.path !== 'marks[0].style') throw error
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
