/** @module Slices and needles in chart files. */
import * as Arc from '../../Arc.js'
import type * as Chart from '../../Chart.js'
import * as Label from '../../Label.js'
import * as Look from '../../Look.js'
import * as Needle from '../../Needle.js'
import { checkRim, circleOf, commonOf, labelOf, rowsOf } from './disc.js'
import type { Kind } from './disc.js'
import { fillOf } from './paints.js'
import * as Reader from './reader.js'

/** Reads the slices of a file. */
export const arc: Kind = {
  keys: 'center end gap inner outer radius sort start value weight',
  read(own, context) {
    const { outer } = own.value
    const isField = typeof outer === 'string'
    if (outer !== undefined && !isField && typeof outer !== 'number')
      throw new Reader.FileError({
        path: own.place('outer'),
        reason: 'expected a share of the radius, or a field',
      })
    const rows = rowsOf(own, context, ['weight', ...(isField ? ['outer'] : [])])
    if (isField && context.rows(own).some((row) => Number(row[outer]) > 2))
      throw new Reader.FileError({
        path: own.place('outer'),
        reason: 'a share of the radius is 2 or less',
      })
    const circle = circleOf(own)
    if (!isField) checkRim(own, circle)
    return Arc.create({
      ...circle,
      ...commonOf(own, context),
      ...rows,
      corners: Look.corners(Reader.number(own, 'radius', 0, 4096)),
      gap: Reader.number(own, 'gap', 0, 90),
      label: labelsOf(own, context.rows(own)),
      outer: isField ? outer : circle.outer,
      sort: Reader.flag(own, 'sort'),
      weight: Reader.text(own, 'weight'),
    })
  },
}

/** Reads the needles of a file. */
export const needle: Kind = {
  keys: 'center domain end inner outer start value',
  read(own, context) {
    const { theme } = context
    const value = Reader.number(own, 'value', -1e100, 1e100)
    if (value === undefined)
      throw new Reader.FileError({
        path: own.place('value'),
        reason: 'a needle needs a number',
      })
    const fill = fillOf(own, theme)
    const reason = 'expected two numbers, the smaller one first'
    const domain = Reader.pair(own, 'domain', -1e100, 1e100, reason)
    if (domain && domain[0] >= domain[1])
      throw new Reader.FileError({ path: own.place('domain'), reason })
    commonOf(own, context)
    labelOf(own)
    const mark = Needle.create({
      ...circleOf(own),
      domain,
      fill: typeof fill === 'string' ? undefined : fill,
      value,
    })
    return (scene) => {
      const draw = mark(scene)
      return () => {
        const { disc } = scene
        // Any mark with parts gives the needle a scale.
        if (disc)
          disc.total ||=
            disc.whole?.[2].reduce((sum, { value }) => sum + value, 0) ?? 0
        if (!domain && !disc?.total)
          throw new Reader.FileError({
            path: own.place('domain'),
            reason: 'a needle needs two ends, or a pie with values',
          })
        draw?.()
      }
    }
  },
}

function labelsOf(
  own: Reader.Reader,
  rows: readonly Chart.Row[],
): Arc.Label | undefined {
  const label = labelOf(own, rows)
  if (!label) return undefined
  const { offset, position, spot: _, ...options } = label
  if (position === undefined || position === 'outside')
    return Label.arc({
      ...options,
      isFixed: own.value['label'] !== undefined,
      offset,
    })
  return Label.arcInside({ ...options, isCentered: position === 'center' })
}
