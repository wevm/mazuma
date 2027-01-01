// Runs the built command line.

import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import * as Charts from './charts.js'
import { root } from './package.js'

export const binary = path.join(root, 'dist/sanguine')

/**
 * Draws a file of the shared charts, or `input` when the first argument is `-`.
 */
export function draw(args: readonly string[], input: unknown = ''): string {
  const result = childProcess.spawnSync(binary, ['draw', ...args], {
    cwd: Charts.folder,
    encoding: 'utf8',
    input: typeof input === 'string' ? input : JSON.stringify(input),
    maxBuffer: 1 << 26,
  })
  if (result.status !== 0) throw new Error(`${result.stdout}${result.stderr}`)
  return result.stdout
}

/** Draws a shared chart as a file, and returns its bytes. */
export function picture(
  item: Charts.Case,
  format: 'png' | 'webp',
  args: readonly string[] = [],
): Buffer {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sanguine-'))
  const file = path.join(folder, `picture.${format}`)
  const options = ['draw', ...item.args, ...args, '--out', file]
  childProcess.execFileSync(binary, options, {
    cwd: Charts.folder,
    stdio: 'pipe',
  })
  const bytes = fs.readFileSync(file)
  fs.rmSync(folder, { recursive: true })
  return bytes
}
