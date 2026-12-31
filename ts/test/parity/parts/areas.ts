// Areas below a line, on each other, and between two fields.

import type { Random } from '../../fuzz/random.js'
import { type Generator, isRare, type Json, type Part } from '../values.js'
import { toPaint } from './look.js'
import { make as makeMixed } from './mixed.js'

/** Turns the lines of a chart into areas. */
export function toAreas(chart: Json, random: Random): Json {
  const marks = (chart['marks'] as readonly Json[]).map((mark) => {
    // Two fields with numbers have no direction of their own.
    const along = mark['y'] === 'name' ? 'x' : 'y'
    if (mark['type'] !== 'line' && !isRare(random, 4)) return { ...mark, along }
    const { label: _, ...rest } = { ...mark, along } as Json
    const connect = isRare(random, 4) && { connect: true }
    if (mark['type'] === 'line' && isRare(random, 4))
      return { ...rest, ...connect }
    const edge = isRare(random, 4) && { line: random.pick([true, false]) }
    return { ...rest, ...connect, type: 'area', ...edge }
  })
  return { ...chart, marks }
}

export const make: Generator = (random) => {
  const chart = toAreas(makeMixed(random), random)
  const data = chart['data'] as readonly Json[]
  const marks = (chart['marks'] as readonly Json[]).map((mark) => {
    const paint = isRare(random, 4) ? toPaint(random) : {}
    const isLevel = mark['y'] === 'name'
    if (
      mark['type'] === 'line' ||
      !isRare(random, 4) ||
      data[0]?.['w'] === undefined
    )
      return { ...mark, ...paint }
    // Two fields hold the ends of each value.
    const way = isLevel ? 'x' : 'y'
    const { [way]: _, fill, stack, ...rest } = mark
    const isColor = typeof fill === 'object'
    const ends = { [`${way}1`]: 'v', [`${way}2`]: random.pick(['w', 0]) }
    return { ...rest, ...paint, ...(isColor && { fill }), ...ends }
  })
  return { ...chart, marks }
}

export const part: Part = { cases: ['band', 'time'], make }
