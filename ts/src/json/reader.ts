/** @module Reads the values of a file, and names the place of each mistake. */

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
  constructor(path: string, reason: string) {
    super(path ? `${path}: ${reason}` : reason)
    this.path = path
  }
}

/** Opens an object. An unknown key is an error, so a mistake never passes unseen. */
export function open(value: unknown, path: string, known: string): Reader {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new FileError(path, 'expected an object')
  const place = (key: string) => (path ? `${path}.${key}` : key)
  for (const [key, item] of Object.entries(value))
    if (item !== undefined && !known.split(' ').includes(key))
      throw new FileError(place(key), `unknown key, expected one of: ${known}`)
  return { path, place, value: value as Json }
}

/** Returns one of the named values. */
export function choice<value>(
  { place, value }: Reader, key: string, options: Readonly<Record<string, value>>,
): value | undefined {
  const name = value[key]
  if (name === undefined) return undefined
  if (typeof name === 'string' && Object.hasOwn(options, name)) return options[name]
  throw new FileError(place(key), `expected one of: ${Object.keys(options).join(', ')}`)
}

/** Returns one of the names, as it is. */
export const name = <const name extends string>(
  own: Reader, key: string, names: readonly name[],
): name | undefined =>
  choice(own, key, Object.fromEntries(names.map((name) => [name, name])) as Record<string, name>)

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
  throw new FileError(place(key), `expected a number from ${least} to ${most}`)
}

/** Reads two numbers. */
export function pair(
  { place, value }: Reader, key: string, least: number, most: number,
): readonly [number, number] {
  const own = value[key] as readonly unknown[]
  const isPair = Array.isArray(own) && own.length === 2 &&
    own.every((item) => typeof item === 'number' && item >= least && item <= most)
  if (!isPair)
    throw new FileError(place(key), `expected two numbers from ${least} to ${most}`)
  return own as unknown as readonly [number, number]
}

export function text({ place, value }: Reader, key: string): string | undefined {
  const item = value[key]
  if (item === undefined || typeof item === 'string') return item
  throw new FileError(place(key), 'expected text')
}
