/** @module Funnels in chart files. */
import type * as Chart from '../../Chart.js'
import * as Funnel from '../../Funnel.js'
import * as Label from '../../Label.js'
import { commonOf, labelOf, rowsOf } from './disc.js'
import type { Kind } from './disc.js'
import * as Reader from './reader.js'

/** Reads the funnels of a file. */
export const funnel: Kind = {
  keys: 'direction end gap value width',
  read(own, context) {
    return Funnel.create({
      ...commonOf(own, context),
      ...rowsOf(own, context, []),
      gap: Reader.number(own, 'gap', 0, 4096),
      isPointed: Reader.choice(own, 'end', { flat: false, point: true }),
      isRising: Reader.choice(own, 'direction', { down: false, up: true }),
      label: labelsOf(own, context.rows(own)),
      width: Reader.number(own, 'width', 0.05, 1),
    })
  },
}

function labelsOf(
  own: Reader.Reader,
  rows: readonly Chart.Row[],
): Funnel.Label | undefined {
  const label = labelOf(own, rows, true)
  if (!label) return undefined
  const { position, spot, ...options } = label
  if (spot)
    return Label.funnelInside({
      ...options,
      anchor: spot.anchor,
      position: spot.at,
    })
  switch (position) {
    case undefined:
    case 'end':
    case 'inside_end':
    case 'inside_start':
    case 'outside':
      return Label.funnel(options)
    case 'inside':
      return Label.funnelInside(options)
    default:
      return Label.funnelInside({ ...options, position })
  }
}
