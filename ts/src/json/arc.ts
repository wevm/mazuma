/** @module Slices and needles in chart files. */
import { corners } from '../corners.js'
import type { Row } from '../internal/types.js'
import { arc as mark, type ArcLabel } from '../marks/arc.js'
import { arcInside } from '../marks/arc_inside.js'
import { arcLabel } from '../marks/arc_label.js'
import { needle as pointer } from '../marks/needle.js'
import { fillOf } from './paints.js'
import * as Reader from './reader.js'
import {
  checkRim,
  circleOf,
  commonOf,
  type Kind,
  labelOf,
  rowsOf,
} from './disc.js'

export const arc: Kind = {
  keys: 'center end gap inner outer radius sort start value weight',
  read(own, context) {
    const { outer } = own.value
    const isField = typeof outer === 'string'
    if (outer !== undefined && !isField && typeof outer !== 'number')
      throw new Reader.FileError(
        own.place('outer'),
        'expected a share of the radius, or a field',
      )
    const rows = rowsOf(own, context, ['weight', ...(isField ? ['outer'] : [])])
    if (isField && context.rows(own).some((row) => Number(row[outer]) > 2))
      throw new Reader.FileError(
        own.place('outer'),
        'a share of the radius is 2 or less',
      )
    const circle = circleOf(own)
    if (!isField) checkRim(own, circle)
    return mark({
      ...circle,
      ...commonOf(own, context),
      ...rows,
      corners: corners(Reader.number(own, 'radius', 0, 4096)),
      gap: Reader.number(own, 'gap', 0, 90),
      label: labelsOf(own, context.rows(own)),
      outer: isField ? outer : circle.outer,
      sort: Reader.flag(own, 'sort'),
      weight: Reader.text(own, 'weight'),
    })
  },
}

function labelsOf(
  own: Reader.Reader,
  rows: readonly Row[],
): ArcLabel | undefined {
  const label = labelOf(own, rows)
  if (!label) return undefined
  const { offset, position, spot: _, ...options } = label
  if (position === undefined || position === 'outside')
    return arcLabel({
      ...options,
      isFixed: own.value['label'] !== undefined,
      offset,
    })
  return arcInside({ ...options, isCentered: position === 'center' })
}

export const needle: Kind = {
  keys: 'center domain end inner outer start value',
  read(own, context) {
    const { theme } = context
    const value = Reader.number(own, 'value', -1e100, 1e100)
    if (value === undefined)
      throw new Reader.FileError(own.place('value'), 'a needle needs a number')
    const fill = fillOf(own, theme)
    const reason = 'expected two numbers, the smaller one first'
    const domain = Reader.pair(own, 'domain', -1e100, 1e100, reason)
    if (domain && domain[0] >= domain[1])
      throw new Reader.FileError(own.place('domain'), reason)
    commonOf(own, context)
    labelOf(own)
    const mark = pointer({
      ...circleOf(own),
      domain,
      fill: typeof fill === 'string' ? undefined : fill,
      value,
    })
    return (scene) => {
      const draw = mark(scene)
      return () => {
        const disc = scene.disc!
        // Any mark with parts gives the needle a scale.
        disc.total ||=
          disc.whole?.[2].reduce((sum, { value }) => sum + value, 0) ?? 0
        if (!domain && !disc.total)
          throw new Reader.FileError(
            own.place('domain'),
            'a needle needs two ends, or a pie with values',
          )
        draw?.()
      }
    }
  },
}
