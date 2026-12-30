// Reads the recorded charts of Recharts.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Chart } from './convert.js'

const folder = path.join(import.meta.dirname, 'golden')

export type Recording = { readonly charts: readonly Chart[]; readonly name: string }

export const names = fs
  .readdirSync(folder)
  .map((file) => path.basename(file, '.json'))
  .sort()

export const read = (name: string): Recording =>
  JSON.parse(fs.readFileSync(path.join(folder, `${name}.json`), 'utf8'))
