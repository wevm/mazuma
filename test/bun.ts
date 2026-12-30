// Draws charts with the packed library in Bun.

import * as childProcess from 'node:child_process'
import type { Chart } from '@wevm/sanguine'
import { app } from './package.js'

const code = `import { render } from '@wevm/sanguine'
const charts = await Bun.stdin.json()
process.stdout.write(JSON.stringify(charts.map((chart) => render(chart))))`

export function render(charts: readonly Chart[]): readonly string[] {
  const output = childProcess.execFileSync('bun', ['--eval', code], {
    cwd: app,
    encoding: 'utf8',
    input: JSON.stringify(charts),
    maxBuffer: 1 << 28,
  })
  return JSON.parse(output)
}
