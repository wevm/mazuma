/** @module Reads the values of a file, and names the place of each mistake. */
import * as Flow from '../../Flow.js'
import * as Scale from '../../Scale.js'
import * as Numbers from '../numbers.js'

/** An object of a file, before a check of its values. */
export type Json = Readonly<Record<string, unknown>>

/** An object of a file, with its place. */
export type Reader = {
  /** The place of the object, such as `marks[0]`. The file itself has none. */
  readonly path: string
  /** Returns the place of a key. */
  readonly place: (key: string) => string
  /** The object, with known keys alone. */
  readonly value: Json
}

/**
 * A chart file with a mistake, or with an option that this version does not
 * draw.
 *
 * @example
 * ```ts
 * import { ChartFile } from '@wevm/sanguine'
 *
 * try {
 *   ChartFile.parse({
 *     data: [{ month: 'Jan', revenue: 41200 }],
 *     marks: [{ type: 'bar', x: 'month', y: 'sales' }],
 *   })
 * } catch (error) {
 *   if (error instanceof ChartFile.FileError) console.log(error.message)
 *   // "marks[0].y: no column 'sales', the data has: month, revenue"
 * }
 * ```
 */
export class FileError extends Error {
  override readonly name = 'ChartFile.FileError'
  /** The place of the mistake, such as `marks[0].fill`. */
  readonly path: string
  /** The mistake without its place. */
  readonly reason: string
  constructor(options: FileError.Options) {
    const { path, reason } = options
    super(path ? `${path}: ${reason}` : reason)
    this.path = path
    this.reason = reason
  }
}

export declare namespace FileError {
  type Options = {
    /** The place of the mistake, or an empty text for the whole file. */
    readonly path: string
    /** What the file expects at this place. */
    readonly reason: string
  }
}

/** Gives the place in the file to a mistake that only the data shows. */
export function placed<input extends readonly unknown[], output>(
  path: string,
  run: (...input: input) => output,
): (...input: input) => output {
  return (...input) => {
    try {
      return run(...input)
    } catch (error) {
      throw error instanceof Scale.LogRangeError ||
        error instanceof Flow.CycleError
        ? new FileError({ path, reason: error.message })
        : error
    }
  }
}

/**
 * Opens an object. An unknown key is an error, so a mistake never passes
 * unseen.
 */
export function open(value: unknown, path: string, known: string): Reader {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new FileError({ path, reason: 'expected an object' })
  const place = (key: string) => (path ? `${path}.${key}` : key)
  const keys = [...new Set(known.trim().split(' '))].sort()
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined && !keys.includes(key))
      throw new FileError({
        path: place(key),
        reason: `unknown key, expected one of: ${keys.join(', ')}`,
      })
    if (typeof item === 'string') checkLength(place(key), item)
  }
  return { path, place, value: value as Json }
}

/** Returns the name of the kind of a mark, or an empty one. */
export function kindOf(mark: unknown): string {
  const type = (mark as Json | null | undefined)?.['type']
  return typeof type === 'string' ? type : ''
}

/**
 * A label repeats its text for each row, so a long one would make a large
 * picture.
 */
export function checkLength(path: string, item: string): void {
  // A letter takes three bytes or fewer, so a short text needs no count.
  if (item.length > 333 && new TextEncoder().encode(item).length > 1000)
    throw new FileError({ path, reason: 'a text holds 1000 bytes or fewer' })
}

/**
 * Returns one of the named values. `reason` describes them in other words than
 * a list.
 */
export function choice<value>(
  own: Reader,
  key: string,
  options: Readonly<Record<string, value>>,
  reason?: string,
): value | undefined {
  const name = text(own, key)
  if (name === undefined) return undefined
  if (Object.hasOwn(options, name)) return options[name]
  const list = Object.keys(options).sort().join(', ')
  throw new FileError({
    path: own.place(key),
    reason: reason ?? `expected one of: ${list}`,
  })
}

/** Returns one of the names, as it is. */
export function name<const name extends string>(
  own: Reader,
  key: string,
  names: readonly name[],
  reason?: string,
): name | undefined {
  const options = Object.fromEntries(
    names.map((name) => [name, name]),
  ) as Record<string, name>
  return choice(own, key, options, reason)
}

/** Reads `true` or `false`. */
export function flag(reader: Reader, key: string): boolean | undefined {
  const { place, value } = reader
  const item = value[key]
  if (item === undefined || typeof item === 'boolean') return item
  throw new FileError({ path: place(key), reason: 'expected true or false' })
}

/** Reads a number between two limits. */
export function number(
  reader: Reader,
  key: string,
  least: number,
  most: number,
): number | undefined {
  const { place, value } = reader
  const item = value[key]
  if (
    item === undefined ||
    (typeof item === 'number' && item >= least && item <= most)
  )
    return item
  if (typeof item !== 'number')
    throw new FileError({ path: place(key), reason: 'expected a number' })
  const [from, to] = [least, most].map((end) => Numbers.plain(end))
  throw new FileError({
    path: place(key),
    reason: `expected a number from ${from} to ${to}`,
  })
}

/** Returns the items of a list. */
export function list(
  reader: Reader,
  key: string,
): readonly unknown[] | undefined {
  const { place, value } = reader
  const item = value[key]
  if (item === undefined || Array.isArray(item)) return item
  throw new FileError({ path: place(key), reason: 'expected a list' })
}

/** Reads two numbers between two limits. The reason tells what they are. */
export function pair(
  own: Reader,
  key: string,
  least: number,
  most: number,
  reason: string,
): readonly [number, number] | undefined {
  const items = list(own, key)
  if (!items) return undefined
  if (items.length !== 2 || items.some((item) => typeof item !== 'number'))
    throw new FileError({
      path: own.place(key),
      reason: 'expected two numbers',
    })
  const [from, to] = items as readonly [number, number]
  if (from >= least && to >= least && from <= most && to <= most)
    return [from, to]
  throw new FileError({ path: own.place(key), reason })
}

/** Reads a text. */
export function text(reader: Reader, key: string): string | undefined {
  const { place, value } = reader
  const item = value[key]
  if (item === undefined || typeof item === 'string') return item
  throw new FileError({ path: place(key), reason: 'expected text' })
}
