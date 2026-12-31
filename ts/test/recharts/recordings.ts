// Reads the recorded charts of Recharts.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Chart } from './convert.js'
import type { Recorded } from './round_charts.js'

const folder = path.join(import.meta.dirname, 'golden')
const roundFolder = path.join(import.meta.dirname, 'round')

export type Recording = {
  readonly charts: readonly Chart[]
  readonly name: string
}

const list = (folder: string) =>
  fs
    .readdirSync(folder)
    .map((file) => path.basename(file, '.json'))
    .sort()

export const names = list(folder)
/** The charts without straight axes. */
export const roundNames = list(roundFolder)

export const read = (name: string): Recording =>
  JSON.parse(fs.readFileSync(path.join(folder, `${name}.json`), 'utf8'))

export const readRound = (name: string): readonly Recorded[] =>
  JSON.parse(fs.readFileSync(path.join(roundFolder, `${name}.json`), 'utf8'))
    .charts
