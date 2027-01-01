// Compares the pictures of two builds, for a change that must keep each of
// them. First keep a build: `bun test/compare.ts keep /tmp/before`. Then change
// the code, and run `bun test/compare.ts /tmp/before`. It draws 20,000 random
// charts, every shared chart, and every wrong chart file with both builds.
// `FUZZ_RUNS` and `FUZZ_SEED` choose other random charts.

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as Charts from './charts.js'
import * as Random from './fuzz/random.js'
import * as Package from './package.js'
import type { Part } from './parity/values.js'

/** Draws a chart file, or returns the message of its error. */
type Draw = (file: unknown, turn: number) => string

/** Reads the compiled modules of a build. */
async function read(folder: string): Promise<Draw> {
  const load = (file: string) => import(path.resolve(folder, 'dist', file))
  const library = await load('index.js')
  // TEMPORARY: a build from before the namespaces.
  const isOld = 'render' in library
  const parse = isOld
    ? (await load('json.js')).fromJson
    : library.ChartFile.parse
  const toSvg = isOld ? library.render : library.Chart.toSvg
  const toHtml = isOld ? library.renderHtml : library.Chart.toHtml
  return (file, turn) => {
    try {
      const chart = parse(file)
      if (turn % 4 === 3) return toHtml(chart)
      const appearance = ['auto', 'light', 'dark'][turn % 4]
      return toSvg(chart, { appearance })
    } catch (error) {
      return String(error)
    }
  }
}

function* inputs(): Generator<readonly [name: string, file: unknown]> {
  for (const item of Charts.cases) yield [item.name, Charts.read(item)]
  const mistakes = path.join(import.meta.dirname, 'mistakes.json')
  for (const [i, file] of JSON.parse(
    fs.readFileSync(mistakes, 'utf8'),
  ).entries())
    yield [`mistake ${i}`, file]
  const files = fs.readdirSync(path.join(import.meta.dirname, 'parity/parts'))
  const parts: readonly Part[] = files
    .sort()
    .map((file) => require(`./parity/parts/${file}`).part)
  const runs = Number(process.env['FUZZ_RUNS'] ?? 20_000)
  const seed = Number(process.env['FUZZ_SEED'] ?? 1)
  for (let run = 0; run < runs; run++) {
    const at = run % parts.length
    const random = Random.create(seed * 1_000_003 + run)
    yield [`${files[at]} ${run}`, parts[at]!.make(random)]
  }
}

const [folder = '', target] = process.argv.slice(2)
if (folder === 'keep' && target) {
  Package.install()
  fs.rmSync(target, { force: true, recursive: true })
  fs.cpSync(Package.library, target, { recursive: true })
  process.exit()
}
if (!process.env['KEEP_BUILD']) Package.install()
const [before, after] = [await read(folder), await read(Package.library)]
let [count, refused, differences, turn] = [0, 0, 0, 0]
for (const [name, file] of inputs()) {
  // The number of the chart decides how it is drawn, so each kind has every
  // way.
  for (const way of name.startsWith('mistake') ? [0] : [turn, turn + 3]) {
    const [old, now] = [before(file, way), after(file, way)]
    count += 1
    if (/^\w*Error/.test(old)) refused += 1
    if (old === now) continue
    differences += 1
    if (differences > 3) continue
    const [a, b] = [old.split('\n'), now.split('\n')]
    const line = a.findIndex((text, i) => text !== b[i])
    console.error(`${name}, line ${line}\n  ${a[line]}\n  ${b[line]}`)
  }
  turn += 1
}
console.log(
  `${count} drawings, ${refused} of them refused, ${differences} differences`,
)
process.exit(differences ? 1 : 0)
