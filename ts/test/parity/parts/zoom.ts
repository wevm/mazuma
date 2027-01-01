// Charts of every other part that show a range of one axis or of both.

import type { Random } from '../../fuzz/random.js'
import { type Generator, isRare, type Json, type Part } from '../values.js'
import { make as makeAreas } from './areas.js'
import { make as makeAxes } from './axes.js'
import { make as makeBars } from './bars.js'
import { make as makeCells } from './cells.js'
import { make as makeCurves } from './curves.js'
import { make as makeDots } from './dots.js'
import { make as makeGradients } from './gradients.js'
import { make as makeLabels } from './labels.js'
import { make as makeLines } from './lines.js'
import { make as makeLook } from './look.js'
import { make as makeRules } from './rules.js'
import { make as makeScales } from './scales.js'
import { make as makeStacks } from './stacks.js'
import { make as makeTexts } from './texts.js'
import { make as makeTheme } from './theme.js'
import { make as makeTimes } from './times.js'

const others = [
  makeAreas,
  makeAxes,
  makeBars,
  makeBars,
  makeCells,
  makeCurves,
  makeDots,
  makeGradients,
  makeLabels,
  makeLines,
  makeLines,
  makeLook,
  makeRules,
  makeScales,
  makeStacks,
  makeTexts,
  makeTheme,
  makeTimes,
]

/** Returns an end on an axis that holds these cells. */
function toEdge(
  random: Random,
  cells: readonly unknown[],
  isNamed: boolean,
): unknown {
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

const isDate = (cell: unknown) =>
  typeof cell === 'string' && /^\d{4}-\d\d-\d\d/.test(cell)
const isNumber = (cell: unknown) => cell === null || typeof cell === 'number'

/** Adds a range to a chart. */
export function toZoom(chart: Json, random: Random): Json {
  const {
    axes = {},
    data,
    marks,
  } = chart as {
    axes?: Readonly<Record<string, Json>> | undefined
    data: readonly Json[]
    marks: readonly Json[]
  }
  const isSeries = ({ type }: Json) =>
    ['area', 'bar', 'line'].includes(type as string)
  const first = marks.find(({ type }) => type !== 'rule' && type !== 'text')
  const main = marks.find(isSeries) ?? first ?? marks[0]!
  const [base, along] =
    main['along'] === 'x' || main['y'] === 'name'
      ? (['y', 'x'] as const)
      : (['x', 'y'] as const)
  /** Returns the cells that the marks read on an axis. */
  const cellsOf = (way: 'x' | 'y'): readonly unknown[] => {
    const cells = marks.flatMap((mark) => {
      const fields = [way, `${way}1`, `${way}2`].flatMap((name) => mark[name])
      const rows = (mark['data'] ?? data) as readonly Json[]
      const known = fields.filter((field) => typeof field === 'string')
      return rows.flatMap((row) => known.map((field) => row[field] ?? null))
    })
    return cells.length > 0 ? cells : [null]
  }
  /** Returns whether an axis has names. Bars name each number. */
  const isNamed = (way: 'x' | 'y') => {
    const cells = cellsOf(way)
    const { type } = axes[way] ?? {}
    if (type !== undefined) return type === 'category'
    if (!cells.every(isNumber))
      return !cells.every((cell) => cell === null || isDate(cell))
    return way === base && marks.some(({ type }) => type === 'bar')
  }
  const pair = (way: 'x' | 'y') => {
    const cells = cellsOf(way)
    return [0, 1].map(() => toEdge(random, cells, isNamed(way)))
  }
  const hasBase = first && isSeries(first)
  const isAuto = isRare(random, 2)
  const axis = isAuto ? undefined : random.pick([base, along, 'xy'] as const)
  // Without an axis, cells and dots zoom the axes that their data decides.
  const hasRange = hasBase || !isAuto
  const ways = axis === 'xy' ? (['x', 'y'] as const) : [axis ?? base]
  const ranges = Object.fromEntries(ways.map((way) => [way, pair(way)]))
  const range = axis === 'xy' || isRare(random, 4) ? ranges : ranges[ways[0]!]
  return {
    ...chart,
    zoom: isRare(random, 12) || {
      ...(axis && { axis }),
      ...(hasRange &&
        ways.includes('x') &&
        isRare(random, 2) && { brush: true }),
      ...(hasRange && !isRare(random, 8) && { range }),
      ...(isRare(random, 4) && { refit: random.pick([true, false]) }),
      ...(isRare(random, 3) && { snap: random.pick([true, false]) }),
    },
  }
}

export const make: Generator = (random) =>
  toZoom(random.pick(others)(random), random)

export const part: Part = {
  cases: ['zoom-bars', 'zoom-line', 'zoom-scatter'],
  make,
}
