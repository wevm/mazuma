/** @module Slices and needles in chart files. */
import { corners } from '../corners.js'
import { arc as mark, type ArcLabel } from '../marks/arc.js'
import { arcInside } from '../marks/arc_inside.js'
import { arcLabel } from '../marks/arc_label.js'
import { needle as pointer } from '../marks/needle.js'
import { fillOf } from './paints.js'
import * as Reader from './reader.js'
import { circleOf, commonOf, type Kind, labelOf, rowsOf } from './disc.js'

export const arc: Kind = {
  keys: 'center end gap inner outer radius sort start value weight',
  read(own, context) {
    const { outer } = own.value
    const isField = typeof outer === 'string'
    const rows = rowsOf(own, context, ['weight', ...(isField ? ['outer'] : [])])
    const circle = circleOf(own)
    return mark({
      ...circle,
      ...commonOf(own, context),
      ...rows,
      corners: corners(Reader.number(own, 'radius', 0, 4096)),
      gap: Reader.number(own, 'gap', 0, 90),
      label: labelsOf(own),
      outer: isField ? outer : circle.outer,
      sort: Reader.flag(own, 'sort'),
      weight: Reader.text(own, 'weight'),
    })
  },
}

function labelsOf(own: Reader.Reader): ArcLabel | undefined {
  const label = labelOf(own)
  if (!label) return undefined
  const { offset, position, spot, ...options } = label
  if (spot) throw new Reader.FileError(own.place('label.position'), 'a pie takes no pixels')
  if (position === undefined || position === 'outside')
    return arcLabel({ ...options, isFixed: own.value['label'] !== undefined, offset })
  return arcInside({ ...options, isCentered: position === 'center' })
}

export const needle: Kind = {
  keys: 'center domain end inner outer start value',
  read(own, { theme }) {
    const value = Reader.number(own, 'value', -1e100, 1e100)
    if (value === undefined) throw new Reader.FileError(own.place('value'), 'expected a number')
    const fill = fillOf(own, theme)
    const { domain } = own.value
    return pointer({
      ...circleOf(own),
      domain: domain === undefined ? undefined : Reader.pair(own, 'domain', -1e100, 1e100),
      fill: typeof fill === 'string' ? undefined : fill,
      value,
    })
  },
}
