// Runs the built command line.

import * as childProcess from 'node:child_process'
import * as path from 'node:path'
import * as Charts from './charts.js'
import { root } from './package.js'

export const binary = path.join(root, 'dist/sanguine')

/** Draws a file of the shared charts, or `input` when the first argument is `-`. */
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
