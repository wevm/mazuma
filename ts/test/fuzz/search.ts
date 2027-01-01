// Checks many random inputs. The seed and the number of a run give the same
// input again.

import * as fs from 'node:fs'
import * as path from 'node:path'
import { output } from '../package.js'
import * as Random from './random.js'

/** Reads a whole number from the environment. */
function readCount(name: string, preset: number): number {
  const count = Number(process.env[name] ?? preset)
  if (!Number.isSafeInteger(count) || count < 0)
    throw new Error(`${name} takes a whole number.`)
  return count
}

/**
 * Returns the number of random inputs of a test. A computer and CI check the
 * same ones, so a pass on one is a pass on the other. `FUZZ_RUNS=100000`
 * searches longer.
 */
export const countOf = (preset: number) => readCount('FUZZ_RUNS', preset)
/** The start of the random inputs. `FUZZ_SEED=7` makes other ones. */
export const seed = readCount('FUZZ_SEED', 1)

// The first failures show the defect, and each of them takes time to shrink.
const failuresMax = 10

export declare namespace search {
  type Options<input> = {
    /** Returns what is wrong with the answer to an input, or `null`. */
    readonly check: (input: input) => Promise<string | null>
    readonly make: (random: Random.Random) => input
    /** The start of the name of each file in `test/dist/fuzz`. */
    readonly name: string
    /** The number of inputs, from `countOf`. */
    readonly runs: number
    /** Returns a smaller input that still fails. */
    readonly shrink?: ((input: input) => Promise<input>) | undefined
    /** The number of checks at the same time. */
    readonly workers: number
  }
}

/** Returns a report for each failure. `test/dist/fuzz` then holds its input. */
export async function search<input>(
  options: search.Options<input>,
): Promise<readonly string[]> {
  const { check, make, name, runs, shrink } = options
  const reports: string[] = []
  let next = 0
  const work = async () => {
    while (next < runs && reports.length < failuresMax) {
      const run = next++
      const input = make(Random.create(seed * 1_000_003 + run))
      const problem = await check(input)
      if (!problem) continue
      const smallest = shrink ? await shrink(input) : input
      const file = path.join(
        output,
        'fuzz',
        `${name}-seed-${seed}-run-${run}.json`,
      )
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, `${JSON.stringify(smallest)}\n`)
      const text = JSON.stringify(smallest).slice(0, 600)
      reports.push(`FUZZ_SEED=${seed}, run ${run}: ${problem}\n${text}`)
    }
  }
  await Promise.all(Array.from({ length: options.workers }, work))
  return reports
}

/** Reads the inputs that once failed, from the folder beside a test. */
export function readCases<input>(folder: string) {
  const files = fs.existsSync(folder) ? fs.readdirSync(folder).sort() : []
  return files.map((file) => {
    const input: input = JSON.parse(
      fs.readFileSync(path.join(folder, file), 'utf8'),
    )
    return { input, name: path.basename(file, '.json') }
  })
}
