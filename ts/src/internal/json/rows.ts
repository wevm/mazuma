/**
 * @module Checks the rows of a chart file, and what the marks read from them.
 */
import type * as Chart from '../../Chart.js'
import type * as Mark from '../../Mark.js'
import * as Scale from '../../Scale.js'
import * as Dates from '../dates.js'
import { text } from '../numbers.js'
import * as Reader from './reader.js'
import type { Found } from './registry.js'

/** The limits of a table. Sums of all rows then stay finite. */
const rowsMax = 100_000
const columnsMax = 256
const numberMax = 1e100

/** Checks that data is a list of objects with one value in each cell. */
export function open(data: unknown): readonly Chart.Row[] {
  if (!Array.isArray(data)) throw refuse('data must be a list of objects')
  if (data.length > rowsMax) throw refuse(`data has more than ${rowsMax} rows`)
  const wrong = data.findIndex(
    (row) => typeof row !== 'object' || !row || Array.isArray(row),
  )
  if (wrong >= 0) throw refuse(`row ${wrong + 1} is not an object`)
  const names = columnsOf(data)
  if (names.length > columnsMax)
    throw refuse(`data has more than ${columnsMax} columns`)
  for (const name of names) Reader.checkLength('data', name)
  let hasDate = false
  for (const [i, row] of data.entries())
    for (const [name, cell] of Object.entries(row)) {
      if (cell instanceof Date) hasDate = true
      else if (typeof cell === 'object' && cell)
        throw refuse(
          `column '${name}' holds a list or an object, and a cell holds one value`,
        )
      if (typeof cell === 'number' && !(Math.abs(cell) <= numberMax))
        throw refuse(`row ${i + 1} holds a number outside -1e100 to 1e100`)
    }
  if (!hasDate) return data
  return data.map((row) =>
    Object.fromEntries(
      Object.entries<Chart.Value>(row).map(([name, cell]) => [
        name,
        toText(cell),
      ]),
    ),
  )
}

/**
 * The rows of a chart without data. Its options report their mistakes before
 * the data does.
 */
export const absent: readonly Chart.Row[] = []

/** Checks that a chart without data reads no field. */
export function checkAbsent(marks: readonly Reader.Json[]): void {
  const reads = (mark: Reader.Json) =>
    [mark['x'], mark['y'], mark['x1'], mark['y1']]
      .flat()
      .some((field) => typeof field === 'string')
  if (marks.some((mark) => mark && !mark['data'] && reads(mark)))
    throw refuse('a chart needs data')
}

/** Checks that the rows have a column. */
export function find(
  rows: readonly Chart.Row[],
  name: unknown,
  path: string,
): void {
  if (typeof name !== 'string' || rows === absent) return
  if (rows.some((row) => Object.hasOwn(row, name))) return
  const names = columnsOf(rows).join(', ')
  throw new Reader.FileError({
    path,
    reason: `no column '${name}', the data has: ${names}`,
  })
}

/**
 * Lets a mark name only the categories of the data, and only the values that an
 * axis reads.
 */
export function known(found: Found, mark: Mark.Mark): Mark.Mark {
  const { axis, own, x, y } = found
  return (scene) => {
    for (const [name, channels] of [
      [axis.x, x],
      [axis.y, y],
    ] as const)
      for (const channel of channels) {
        if (typeof channel === 'string') continue
        const word = typeof channel === 'object' ? channel.value : channel
        const { names, scale = scene.axes?.[name]?.scale } =
          scene.tracks[name] ?? {}
        if (scale?.isBand ? names?.has(text(word)) : typeof word === 'number')
          continue
        if (scale?.unit && Dates.parse(word as string) !== undefined) continue
        const reason = scale?.isBand
          ? `no category '${text(word)}'`
          : `'${word}' is not a number`
        throw new Reader.FileError({ path: own.path, reason })
      }
    return mark(scene)
  }
}

/** Checks that a column holds numbers, or dates too. */
export function checkCells(
  rows: readonly Chart.Row[],
  field: string,
  path: string,
  hasDates = false,
): void {
  const at = rows.findIndex((row) => {
    const cell = row[field]
    if (cell == null || typeof cell === 'number') return false
    return !(
      hasDates &&
      typeof cell === 'string' &&
      Dates.parse(cell) !== undefined
    )
  })
  if (at < 0) return
  const where = `row ${at + 1} has '${text(rows[at]![field])}'`
  const kind = hasDates ? 'dates' : 'numbers'
  throw new Reader.FileError({
    path,
    reason: `column '${field}' needs ${kind}, ${where}`,
  })
}

const ways = ['x', 'y'] as const

/** Checks the cells that a mark reads from each axis. */
export function check(
  found: Found,
  scaleOf: (axis: string) => Scale.Scale,
): void {
  const { axis, data, isUpright, kind, own, x, y } = found
  if (!kind.isSeries) {
    checkSpot(own)
    for (const [name, channels] of [
      [axis.x, x],
      [axis.y, y],
    ] as const)
      for (const channel of channels)
        if (typeof channel === 'string' && scaleOf(name) !== Scale.band)
          checkCells(data, channel, own.path, scaleOf(name) === Scale.time)
    return
  }
  const [bases, values] = isUpright ? [x, y] : [y, x]
  const [base, scale] = [axis.x, axis.y].map(scaleOf) as [
    Scale.Scale,
    Scale.Scale,
  ]
  const [across, up] = isUpright ? [base, scale] : [scale, base]
  if (up === Scale.band)
    throw new Reader.FileError({
      path: own.path,
      reason: `${own.value['type']} needs numbers on one axis`,
    })
  checkSeries(own, isUpright)
  const isRange = own.value[isUpright ? 'y1' : 'x1'] !== undefined
  for (const value of values)
    if (typeof value === 'string')
      checkCells(data, value, own.path, isRange && up === Scale.time)
    else if (
      typeof value === 'object' &&
      (up !== Scale.time || Dates.parse(value.value) === undefined)
    )
      throw new Reader.FileError({
        path: own.path,
        reason: `'${value.value}' is not a number`,
      })
  if (across !== Scale.band)
    checkCells(data, bases[0] as string, own.path, across === Scale.time)
}

function refuse(reason: string) {
  return new Reader.FileError({ path: 'data', reason })
}

/** Writes the dates of a chart from code as a file holds them. */
function toText(cell: Chart.Value): Chart.Value {
  return cell instanceof Date ? cell.toJSON() : cell
}

/** Returns the names of the columns in the order of their first use. */
function columnsOf(rows: readonly Chart.Row[]): readonly string[] {
  return [...new Set(rows.flatMap((row) => Object.keys(row)))]
}

/**
 * Checks that a mark with one value at each position has one base, and values
 * or a range.
 */
function checkSeries(reader: Reader.Reader, isUpright: boolean): void {
  const { path, place, value } = reader
  const [base, way] = isUpright ? ['x', 'y'] : ['y', 'x']
  const [bases, values, from, to] = [base!, way!, `${way}1`, `${way}2`].map(
    (key) => value[key],
  )
  const fail = (at: string, reason: string) =>
    new Reader.FileError({ path: at, reason })
  if (bases === undefined)
    throw fail(place(base!), `${value['type']} needs ${base}`)
  if (Array.isArray(bases) && bases.length > 1)
    throw fail(place(base!), 'this axis takes one field')
  if ((from === undefined) !== (to === undefined))
    throw fail(path, `a range needs ${way}1 and ${way}2`)
  if (from !== undefined && values !== undefined)
    throw fail(path, `use ${way}, or ${way}1 with ${way}2`)
  if (from === undefined && values === undefined)
    throw fail(place(way!), `${value['type']} needs ${way}`)
  for (const key of [base!, way!])
    if (
      value[key] !== undefined &&
      !Array.isArray(value[key]) &&
      typeof value[key] !== 'string'
    )
      throw fail(place(key), 'expected a field, use a rule for a constant')
}

/** Checks the places of a mark that stands alone, as a dot does. */
function checkSpot(reader: Reader.Reader): void {
  const { path, place, value } = reader
  const { fill, type } = value
  const fail = (reason: string) => new Reader.FileError({ path, reason })
  if ((type === 'rule' || type === 'text') && typeof fill === 'string')
    throw new Reader.FileError({
      path: place('fill'),
      reason: `a ${type} takes a color or a series, and no field`,
    })
  const has = (key: string) => value[key] !== undefined
  for (const way of ways)
    if (has(`${way}1`) !== has(`${way}2`))
      throw fail(`${way}1 and ${way}2 belong together`)
  for (const way of ways)
    if (has(way) && has(`${way}1`))
      throw fail(`use ${way}, or ${way}1 with ${way}2`)
  const count = ways.filter((way) => has(way) || has(`${way}1`)).length
  if (count < 2 && (type === 'dot' || type === 'text'))
    throw fail(`${type} needs x and y`)
  if (!count) throw fail(`${type} needs x or y`)
  if (type === 'rule' && has('x') && has('y'))
    throw fail(
      'a rule needs a direction: x, y, x with y1 and y2, or y with x1 and x2',
    )
}
