// Reads the theme of the tests, and the elements of a drawing.

import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Theme } from '@wevm/sanguine'
import { root } from './package.js'

/** A theme that sets each key. Only the tests have it. */
export const file = path.join(root, 'test/theme.json')
export const own: Theme = JSON.parse(fs.readFileSync(file, 'utf8'))

/** The attributes of one element. */
export type Shape = Readonly<Record<string, string>>

/** Returns the elements with a name, in their order. */
export function find(svg: string, name: string): readonly Shape[] {
  return [...svg.matchAll(new RegExp(`<${name}((?: [a-z-]+="[^"]*")*)`, 'gi'))].map((found) => {
    const pairs = [...(found[1] ?? '').matchAll(/ ([a-zA-Z-]+)="([^"]*)"/g)]
    return Object.fromEntries(pairs.map(([, key = '', value = '']) => [key, value]))
  })
}
