/** @module Funnels in chart files. */
import type { Row } from '../internal/types.js'
import { funnel as mark, type FunnelLabel } from '../marks/funnel.js'
import { funnelInside } from '../marks/funnel_inside.js'
import { funnelLabel } from '../marks/funnel_label.js'
import { commonOf, type Kind, labelOf, rowsOf } from './disc.js'
import * as Reader from './reader.js'

export const funnel: Kind = {
  keys: 'direction end gap value width',
  read(own, context) {
    return mark({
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
  rows: readonly Row[],
): FunnelLabel | undefined {
  const label = labelOf(own, rows, true)
  if (!label) return undefined
  const { position, spot, ...options } = label
  if (spot)
    return funnelInside({ ...options, anchor: spot.anchor, position: spot.at })
  switch (position) {
    case undefined:
    case 'end':
    case 'inside_end':
    case 'inside_start':
    case 'outside':
      return funnelLabel(options)
    case 'inside':
      return funnelInside(options)
    default:
      return funnelInside({ ...options, position })
  }
}
