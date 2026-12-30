// Feeds broken and strange charts to the built command line.
//
// Each run starts from a chart that the image tests draw, and changes it at random. The command
// must then draw a well-formed SVG, or fail with a message. It must never crash, hang, or write a
// number that no reader can place.
//
// Run `bun tests/fuzz/fuzz.ts`. Options: `--runs 100000` for a longer search, `--seed 7` for
// another one. A failure lands in `dist/fuzz`. Move its smallest form to `tests/fuzz/cases`, and
// every later run replays it.

import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import * as Charts from './charts.js'
import * as Svg from './svg.js'

const root = path.join(import.meta.dir, '../..')
const binary = path.join(root, 'dist/sanguine')
const output = path.join(root, 'dist/fuzz')
// A chart of a normal size takes a few milliseconds.
const timeout = 5_000

type Input = { readonly args: readonly string[]; readonly text: string }

const flags: readonly string[] = [
  '--area', '--bar', '--dot', '--fill', '--label', '--line', '--number', '--percent', '--radius',
  '--stack', '--subtitle', '--summary', '--theme', '--title', '--width', '--height', '--x', '--y',
]

function makeInput(random: Charts.Random, seeds: readonly Charts.Seed[]): Input {
  const seed = random.pick(seeds)
  if (seed.name.endsWith('.csv')) {
    const args: string[] = []
    for (let count = random.below(4); count > 0; count -= 1) {
      args.push(random.pick(flags))
      const names = seed.text.split('\n')[0]?.split(',') ?? []
      const words = random.below(4) === 0 ? ['blueprint', 'ink', 'soft', 'system'] : names
      const value = random.below(2) === 0 ? random.pick(words) : String(random.pick(Charts.strange))
      // The operating system allows no zero byte in an argument.
      if (random.below(4) > 0) args.push(value.replaceAll('\u0000', ''))
    }
    return { args, text: random.below(3) === 0 ? seed.text : Charts.scramble(random, seed.text) }
  }
  return { args: [], text: Charts.make(random, seed, seeds) }
}

let drawn = 0
/** Returns what is wrong with the answer, or null. */
async function check(input: Input): Promise<string | null> {
  const process = Bun.spawn([binary, 'draw', '-', ...input.args], {
    killSignal: 'SIGKILL',
    stderr: 'pipe',
    stdin: Buffer.from(input.text),
    stdout: 'pipe',
    timeout,
  })
  const [out, error] = await Promise.all([
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
    process.exited,
  ])
  if (process.signalCode === 'SIGKILL') return `no answer within ${timeout} ms`
  if (process.signalCode) return `crashed with ${process.signalCode}: ${error.trim().slice(0, 300)}`
  if (process.exitCode === 1) return /message: ./.test(out) ? null : 'failed without a message'
  if (process.exitCode !== 0)
    return `left with code ${process.exitCode}: ${error.trim().slice(0, 300)}`
  drawn += 1
  return Svg.check(out)
}

/** Removes parts of a failing chart for as long as it still fails. */
async function shrink(input: Input): Promise<Input> {
  let smallest = input
  let chart: Charts.Json
  try {
    chart = JSON.parse(input.text)
  } catch {
    return input
  }
  for (let hasChanged = true; hasChanged; ) {
    hasChanged = false
    const count = Charts.containers(chart).length
    for (let i = count - 1; i >= 0; i -= 1)
      for (const key of Object.keys(Charts.containers(chart)[i] ?? {}).reverse()) {
        const trial = structuredClone(chart)
        const target = Charts.containers(trial)[i] as { [key: string]: Charts.Json }
        if (Array.isArray(target)) target.splice(Number(key), 1)
        else delete target[key]
        const next = { args: input.args, text: JSON.stringify(trial) }
        if ((await check(next)) === null) continue
        chart = trial
        smallest = next
        hasChanged = true
      }
  }
  return smallest
}

const runs = Charts.option('--runs', 5_000)
const seed = Charts.option('--seed', 1)
const seeds = Charts.readSeeds()

let failures = 0
async function report(name: string, input: Input, problem: string): Promise<void> {
  failures += 1
  const smallest = await shrink(input)
  fs.mkdirSync(output, { recursive: true })
  fs.writeFileSync(path.join(output, `${name}.json`), `${JSON.stringify(smallest)}\n`)
  console.error(`FAIL ${name}: ${problem}\n  ${JSON.stringify(smallest).slice(0, 600)}`)
}

const cases = path.join(import.meta.dir, 'cases')
for (const name of fs.existsSync(cases) ? fs.readdirSync(cases).sort() : []) {
  const input: Input = JSON.parse(fs.readFileSync(path.join(cases, name), 'utf8'))
  const problem = await check(input)
  if (problem) await report(path.basename(name, '.json'), input, problem)
}

let next = 0
async function work(): Promise<void> {
  while (next < runs && failures < 10) {
    const index = next
    next += 1
    const input = makeInput(new Charts.Random(seed * 1_000_003 + index), seeds)
    const problem = await check(input)
    if (problem) await report(`seed-${seed}-run-${index}`, input, problem)
  }
}
await Promise.all(Array.from({ length: os.availableParallelism() }, work))

console.log(`${next} inputs, ${drawn} charts drawn, ${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)
