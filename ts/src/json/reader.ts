/** @module Reads the values of a file, and names the place of each mistake. */
import * as Numbers from '../internal/numbers.js'

export type Json = Readonly<Record<string, unknown>>

/** An object of a file, with its place. */
export type Reader = {
  readonly path: string
  /** Returns the place of a key. */
  readonly place: (key: string) => string
  readonly value: Json
}

/** A chart file with a mistake, or with an option that this version does not draw. */
export class FileError extends Error {
  override readonly name = 'FileError'
  /** The place of the mistake, such as `marks[0].fill`. */
  readonly path: string
  /** The mistake without its place. */
  readonly reason: string
  constructor(path: string, reason: string) {
    super(path ? `${path}: ${reason}` : reason)
    this.path = path
    this.reason = reason
  }
}

/** Opens an object. An unknown key is an error, so a mistake never passes unseen. */
export function open(value: unknown, path: string, known: string): Reader {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new FileError(path, 'expected an object')
  const place = (key: string) => (path ? `${path}.${key}` : key)
  const keys = [...new Set(known.trim().split(' '))].sort()
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined && !keys.includes(key))
      throw new FileError(place(key), `unknown key, expected one of: ${keys.join(', ')}`)
    if (typeof item === 'string') checkLength(place(key), item)
  }
  return { path, place, value: value as Json }
}

/** A label repeats its text for each row, so a long one would make a large picture. */
export function checkLength(path: string, item: string): void {
  if (new TextEncoder().encode(item).length > 1000)
    throw new FileError(path, 'a text holds 1000 bytes or fewer')
}

/** Returns one of the named values. `reason` describes them in other words than a list. */
export function choice<value>(
  own: Reader, key: string, options: Readonly<Record<string, value>>, reason?: string,
): value | undefined {
  const name = text(own, key)
  if (name === undefined) return undefined
  if (Object.hasOwn(options, name)) return options[name]
  const list = Object.keys(options).sort().join(', ')
  throw new FileError(own.place(key), reason ?? `expected one of: ${list}`)
}

/** Returns one of the names, as it is. */
export const name = <const name extends string>(
  own: Reader, key: string, names: readonly name[], reason?: string,
): name | undefined => {
  const options = Object.fromEntries(names.map((name) => [name, name])) as Record<string, name>
  return choice(own, key, options, reason)
}

export function flag({ place, value }: Reader, key: string): boolean | undefined {
  const item = value[key]
  if (item === undefined || typeof item === 'boolean') return item
  throw new FileError(place(key), 'expected true or false')
}

export function number(
  { place, value }: Reader, key: string, least: number, most: number,
): number | undefined {
  const item = value[key]
  if (item === undefined || (typeof item === 'number' && item >= least && item <= most)) return item
  if (typeof item !== 'number') throw new FileError(place(key), 'expected a number')
  const [from, to] = [least, most].map((end) => Numbers.plain(end))
  throw new FileError(place(key), `expected a number from ${from} to ${to}`)
}

/** Reads two numbers. */
export function pair(
  { place, value }: Reader, key: string, least: number, most: number,
  reason = 'expected two numbers',
): readonly [number, number] {
  const own = value[key] as readonly unknown[]
  const isPair = Array.isArray(own) && own.length === 2 &&
    own.every((item) => typeof item === 'number' && item >= least && item <= most)
  if (!isPair) throw new FileError(place(key), reason)
  return own as unknown as readonly [number, number]
}

export function text({ place, value }: Reader, key: string): string | undefined {
  const item = value[key]
  if (item === undefined || typeof item === 'string') return item
  throw new FileError(place(key), 'expected text')
}
