// Reads the theme files, and the elements of a drawing.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Theme } from '@wevm/sanguine'
import * as Command from './command.js'
import { root } from './package.js'

const folder = path.join(root, 'themes')

export const names = fs
  .readdirSync(folder)
  .filter((file) => file.endsWith('.json'))
  .map((file) => path.basename(file, '.json'))

export const fileOf = (name: string) => path.join(folder, `${name}.json`)

export const read = <type = Theme>(name: string): type =>
  JSON.parse(fs.readFileSync(fileOf(name), 'utf8'))

/** Draws a chart with a theme file. The result leaves out the definitions, such as patterns. */
export function draw(chart: object, theme: string, appearance: string): string {
  const args = ['-', '--theme', fileOf(theme), '--appearance', appearance]
  return Command.draw(args, chart).replace(/<defs>.*<\/defs>/, '')
}

/** The attributes of one element. */
export type Shape = Readonly<Record<string, string>>

/** Returns the elements with a name, in their order. */
export function find(svg: string, name: string): readonly Shape[] {
  return [...svg.matchAll(new RegExp(`<${name}((?: [a-z-]+="[^"]*")*)`, 'gi'))].map((found) => {
    const pairs = [...(found[1] ?? '').matchAll(/ ([a-zA-Z-]+)="([^"]*)"/g)]
    return Object.fromEntries(pairs.map(([, key = '', value = '']) => [key, value]))
  })
}
