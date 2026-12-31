/** @module Checks the rows of a chart file, and what the marks read from them. */
import type { Mark } from '../chart.js'
import * as Dates from '../internal/dates.js'
import { text } from '../internal/numbers.js'
import type { Row, Scale, Value } from '../internal/types.js'
import { band } from '../scales/band.js'
import { time } from '../scales/time.js'
import * as Reader from './reader.js'
import type { Found } from './registry.js'

/** The limits of a table. Sums of all rows then stay finite. */
const rowsMax = 100_000
const columnsMax = 256
const numberMax = 1e100

const refuse = (reason: string) => new Reader.FileError('data', reason)

/** Writes the dates of a chart from code as a file holds them. */
const toText = (cell: Value): Value => (cell instanceof Date ? cell.toJSON() : cell)

/** Checks that data is a list of objects with one value in each cell. */
export function open(data: unknown): readonly Row[] {
  if (!Array.isArray(data)) throw refuse('data must be a list of objects')
  if (data.length > rowsMax) throw refuse(`data has more than ${rowsMax} rows`)
  const wrong = data.findIndex((row) => typeof row !== 'object' || !row || Array.isArray(row))
  if (wrong >= 0) throw refuse(`row ${wrong + 1} is not an object`)
  const names = columnsOf(data)
  if (names.length > columnsMax) throw refuse(`data has more than ${columnsMax} columns`)
  for (const name of names) Reader.checkLength('data', name)
  let hasDate = false
  for (const [i, row] of data.entries())
    for (const [name, cell] of Object.entries(row)) {
      if (cell instanceof Date) hasDate = true
      else if (typeof cell === 'object' && cell)
        throw refuse(`column '${name}' holds a list or an object, and a cell holds one value`)
      if (typeof cell === 'number' && !(Math.abs(cell) <= numberMax))
        throw refuse(`row ${i + 1} holds a number outside -1e100 to 1e100`)
    }
  if (!hasDate) return data
  return data.map((row) =>
    Object.fromEntries(Object.entries<Value>(row).map(([name, cell]) => [name, toText(cell)])),
  )
}

/** Returns no rows for a chart that reads no field. */
export function missing(marks: readonly Reader.Json[]): readonly Row[] {
  const reads = (mark: Reader.Json) =>
    [mark['x'], mark['y'], mark['x1'], mark['y1']].flat().some((field) => typeof field === 'string')
  if (marks.some((mark) => mark && !mark['data'] && reads(mark))) throw refuse('a chart needs data')
  return []
}

/** Returns the names of the columns in the order of their first use. */
const columnsOf = (rows: readonly Row[]): readonly string[] => [
  ...new Set(rows.flatMap((row) => Object.keys(row))),
]

/** Checks that the rows have a column. */
export function find(rows: readonly Row[], name: unknown, path: string): void {
  if (typeof name !== 'string' || rows.some((row) => Object.hasOwn(row, name))) return
  const names = columnsOf(rows).join(', ')
  throw new Reader.FileError(path, `no column '${name}', the data has: ${names}`)
}

/**
 * Keeps the series of a mark with own rows apart from the ones of other marks. A name or a field in
 * `fill` joins them.
 */
export function alone({ own: { path, value: { data, fill, name } } }: Found, mark: Mark): Mark {
  if (data === undefined || name !== undefined || typeof fill === 'string') return mark
  return (scene) => {
    const { names } = scene
    const keyOf = (key: string) => `${key} ${path}`
    const own = {
      get: (key: string) => names.get(keyOf(key)),
      has: (key: string) => names.has(keyOf(key)),
      set: (key: string, place: number) => names.set(keyOf(key), place),
      get size() {
        return names.size
      },
    }
    // The mark reads its rows in this call.
    const draw = mark(Object.assign(scene, { names: own }))
    Object.assign(scene, { names })
    return draw
  }
}

/** Lets a mark name only the categories that the data has. */
export const known = ({ axis, own, x, y }: Found, mark: Mark): Mark => (scene) => {
  for (const [name, channels] of [[axis.x, x], [axis.y, y]] as const)
    for (const channel of channels) {
      const { names, scale } = scene.tracks[name] ?? {}
      const word = typeof channel === 'object' ? channel.value : channel
      if (typeof channel === 'string' || !scale?.isBand || names!.has(text(word))) continue
      throw new Reader.FileError(own.path, `no category '${word}'`)
    }
  return mark(scene)
}

/** Checks the cells that areas, bars, and lines read from each axis. */
export function check(
  { axis, data, isUpright, kind, own, x, y }: Found, scaleOf: (axis: string) => Scale,
): void {
  if (!kind.isSeries) return
  const [bases, values] = isUpright ? [x, y] : [y, x]
  const [base, scale] = [axis.x, axis.y].map(scaleOf) as [Scale, Scale]
  const [across, up] = isUpright ? [base, scale] : [scale, base]
  if (up === band)
    throw new Reader.FileError(own.path, `${own.value['type']} needs numbers on one axis`)
  const isRange = own.value[isUpright ? 'y1' : 'x1'] !== undefined
  const checkCells = (field: unknown, isDate: boolean) => {
    const wrong = data.findIndex((row) => {
      const cell = row[field as string]
      if (cell == null || typeof cell === 'number') return false
      return !(isDate && typeof cell === 'string' && Dates.parse(cell) !== undefined)
    })
    if (wrong < 0) return
    const where = `row ${wrong + 1} has '${text(data[wrong]![field as string])}'`
    const kind = isDate ? 'dates' : 'numbers'
    throw new Reader.FileError(own.path, `column '${field}' needs ${kind}, ${where}`)
  }
  for (const value of values)
    if (typeof value === 'string') checkCells(value, isRange && up === time)
    else if (typeof value === 'object' && (up !== time || Dates.parse(value.value) === undefined))
      throw new Reader.FileError(own.path, `'${value.value}' is not a number`)
  if (across !== band) checkCells(bases[0], across === time)
}
