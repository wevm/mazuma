// Charts of every other part that show a range of one axis or of both.

import type { Random } from '../../fuzz/random.js'
import { type Generator, isRare, type Json, type Part } from '../values.js'
import { make as makeAreas } from './areas.js'
import { make as makeAxes } from './axes.js'
import { make as makeBars } from './bars.js'
import { make as makeLines } from './lines.js'
import { make as makeLook } from './look.js'
import { make as makeRules } from './rules.js'
import { make as makeStacks } from './stacks.js'
import { make as makeTheme } from './theme.js'

const others = [
  makeAreas, makeAxes, makeBars, makeBars, makeLines, makeLines, makeLook, makeRules, makeStacks,
  makeTheme,
]

/** Returns an end on an axis that holds these cells. */
function toEdge(random: Random, cells: readonly unknown[], isNamed: boolean): unknown {
  const share = random.below(1001) / 1000
  const cell = cells[random.below(cells.length)]
  const known = cells.filter((cell) => typeof cell === 'number')
  const [least, most] = [Math.min(...known), Math.max(...known)]
  const place = random.pick([
    () => Number((share * (cells.length - 1)).toPrecision(12)),
    () => random.below(cells.length),
    () => random.pick([-3, 1e9, 0.5]),
  ])()
  if (isRare(random, 8)) return null
  if (isNamed) return isRare(random, 3) ? place : `${cell ?? ''}`
  if (typeof cell === 'string') return cell
  if (known.length === 0) return null
  if (isRare(random, 2)) return cell ?? null
  return Number((least + (most - least) * share).toPrecision(12))
}

/** Adds a range to a chart. */
export function toZoom(chart: Json, random: Random): Json {
  const { axes = {}, data, marks } = chart as {
    axes?: Readonly<Record<string, Json>>
    data: readonly Json[]
    marks: readonly Json[]
  }
  const main = marks.find((mark) => mark['type'] !== 'rule')!
  const [base, along] = main['y'] === 'name' ? (['y', 'x'] as const) : (['x', 'y'] as const)
  const names = data.map((row) => row['name'])
  const values = data.flatMap((row) => ['v', 'w'].map((field) => row[field] ?? null))
  const isText = names.some((name) => typeof name === 'string' && !/^\d{4}-\d\d-\d\d/.test(name))
  // Bars name each number, and a file can turn dates into names.
  const isNumber = names.every((name) => name == null || typeof name === 'number')
  const isNamed = isText || axes[base]?.['type'] === 'category' ||
    (isNumber && marks.some((mark) => mark['type'] === 'bar'))
  const pair = (cells: readonly unknown[], isNamed: boolean) =>
    [0, 1].map(() => toEdge(random, cells, isNamed))
  const axis = isRare(random, 2) ? undefined : random.pick([base, along, 'xy'])
  const ways = axis === 'xy' ? ['x', 'y'] : [axis ?? base]
  const ranges = Object.fromEntries(
    ways.map((way) => [way, way === base ? pair(names, isNamed) : pair(values, false)]),
  )
  const range = axis === 'xy' || isRare(random, 4) ? ranges : ranges[ways[0]!]
  return {
    ...chart,
    zoom: isRare(random, 12) || {
      ...(axis && { axis }),
      ...(ways.includes('x') && isRare(random, 2) && { brush: true }),
      ...(!isRare(random, 8) && { range }),
      ...(isRare(random, 4) && { refit: random.pick([true, false]) }),
      ...(isRare(random, 3) && { snap: random.pick([true, false]) }),
    },
  }
}

export const make: Generator = (random) => toZoom(random.pick(others)(random), random)

export const part: Part = { cases: ['zoom-bars', 'zoom-line'], make }
