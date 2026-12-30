// The charts of the image tests, as objects for the TypeScript library.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Chart, Mark, Row, ThemeName } from '@wevm/sanguine'

const folder = path.join(import.meta.dir, '../images')

type Case = { readonly args: readonly string[]; readonly name: string }

export const cases: readonly Case[] = JSON.parse(
  fs.readFileSync(path.join(folder, 'cases.json'), 'utf8'),
)

/** Reads a table. The quotes of the test data hold no comma. */
function readTable(text: string): { readonly data: readonly Row[]; readonly names: string[] } {
  const [head = '', ...lines] = text.trim().split('\n')
  const names = head.replaceAll('"', '').split(',')
  const data = lines.map((line) => {
    const cells = line.split(',').map((text) => {
      const cell = text.replaceAll('"', '')
      if (cell === '') return null
      return Number.isNaN(Number(cell)) ? cell : Number(cell)
    })
    return Object.fromEntries(names.map((name, i) => [name, cells[i]]))
  })
  return { data, names }
}

/** Returns the chart that the command line makes from its options. */
export function read(item: Case): Chart {
  const [file = '', ...args] = item.args
  const text = fs.readFileSync(path.join(folder, 'charts', file), 'utf8')
  const option = (name: string) => {
    const at = args.indexOf(`--${name}`)
    return at < 0 ? undefined : args[at + 1]
  }
  const theme = option('theme') as ThemeName | undefined
  if (file.endsWith('.json')) return { ...JSON.parse(text), ...(theme ? { theme } : {}) }

  // JavaScript moves a name such as `2026` to the front of an object, so the header decides.
  const { data, names } = readTable(text)
  const base = option('y') ?? names[0] ?? ''
  const isValue = (name: string) =>
    name !== base && data.every((row) => row[name] === null || typeof row[name] === 'number')
  const bar = option('bar')
  const values = bar ? [bar] : names.filter(isValue)
  const isTime = /^\d{4}-\d\d-\d\d/.test(String(data[0]?.[base])) && !bar && !option('y')
  const [across, along] = option('y') ? (['y', 'x'] as const) : (['x', 'y'] as const)
  const number = option('number')
  const radius = option('radius')
  const width = option('width')
  return {
    axes: number ? { [along]: { format: number } } : {},
    data,
    marks: [
      {
        [across]: base,
        [along]: values,
        fill: option('fill'),
        label: args.includes('--label') || undefined,
        type: isTime ? 'line' : 'bar',
      } as Mark,
    ],
    radius: radius ? Number(radius) : undefined,
    subtitle: option('subtitle'),
    summary: option('summary') as Chart['summary'],
    theme,
    title: option('title'),
    width: width ? Number(width) : undefined,
  }
}
