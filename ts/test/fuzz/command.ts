// Makes strange input for the command line, and runs the built command with it.

import * as childProcess from 'node:child_process'
import * as Command from '../command.js'
import * as Themes from '../themes.js'
import * as Charts from './charts.js'
import type { Random } from './random.js'

export type Input = { readonly args: readonly string[]; readonly text: string }

export type Answer = {
  readonly code: number | null
  readonly error: string
  readonly out: string
  readonly signal: NodeJS.Signals | null
}

const flags: readonly string[] = [
  '--area',
  '--bar',
  '--dot',
  '--fill',
  '--label',
  '--line',
  '--number',
  '--percent',
  '--radius',
  '--stack',
  '--subtitle',
  '--summary',
  '--theme',
  '--title',
  '--width',
  '--height',
  '--x',
  '--y',
]

const seeds = Charts.readSeeds()

export function make(random: Random): Input {
  const seed = random.pick(seeds)
  if (!seed.name.endsWith('.csv'))
    return { args: [], text: Charts.make(random, seed, seeds) }
  const args: string[] = []
  for (let count = random.below(4); count > 0; count -= 1) {
    args.push(random.pick(flags))
    const names = seed.text.split('\n')[0]?.split(',') ?? []
    const words = random.below(4) === 0 ? [Themes.file] : names
    const value =
      random.below(2) === 0
        ? random.pick(words)
        : String(random.pick(Charts.strange))
    // The operating system allows no zero byte in an argument.
    if (random.below(4) > 0) args.push(value.replaceAll('\u0000', ''))
  }
  return {
    args,
    text:
      random.below(3) === 0 ? seed.text : Charts.scramble(random, seed.text),
  }
}

/**
 * Runs the command. The signal is `SIGKILL` when it does not answer in time.
 */
export function run(input: Input, timeout: number): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const child = childProcess.spawn(
      Command.binary,
      ['draw', '-', ...input.args],
      {
        killSignal: 'SIGKILL',
        timeout,
      },
    )
    const out: Buffer[] = []
    const error: Buffer[] = []
    child.stdout.on('data', (part: Buffer) => out.push(part))
    child.stderr.on('data', (part: Buffer) => error.push(part))
    child.on('error', reject)
    child.on('close', (code, signal) => {
      const [text, problem] = [out, error].map((parts) =>
        Buffer.concat(parts).toString(),
      )
      resolve({
        code,
        error: problem!.trim().slice(0, 300),
        out: text!,
        signal,
      })
    })
    // The command can refuse its options before it reads the input.
    child.stdin.on('error', () => {})
    child.stdin.end(input.text)
  })
}

/** Removes parts of a failing chart for as long as it still fails. */
export async function shrink(
  input: Input,
  check: (input: Input) => Promise<string | null>,
): Promise<Input> {
  let smallest = input
  let chart: Charts.Json
  try {
    chart = JSON.parse(input.text)
  } catch {
    return input
  }
  for (let hasChanged = true; hasChanged;) {
    hasChanged = false
    const count = Charts.containers(chart).length
    for (let i = count - 1; i >= 0; i -= 1)
      for (const key of Object.keys(
        Charts.containers(chart)[i] ?? {},
      ).reverse()) {
        const trial = structuredClone(chart)
        const target = Charts.containers(trial)[i] as {
          [key: string]: Charts.Json
        }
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
