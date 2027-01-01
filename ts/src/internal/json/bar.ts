/** @module Bars in chart files. */
import * as Bar from '../../Bar.js'
import { keepNear } from './axes.js'
import { labelOf } from './labels.js'
import * as Marks from './marks.js'
import { lookOf } from './paints.js'
import * as Reader from './reader.js'
import type { Registration } from './registry.js'
import * as Stacks from './stacks.js'

/** Reads the bars of a file. */
export const bar: Registration = {
  // A later mark can change the stack of a bar with a label, and only this
  // frame measures again.
  needsFrame: (_, found) =>
    found.some(
      ({ own: { value } }) =>
        value['type'] === 'bar' && value['label'] !== undefined,
    ) &&
    found.length > 1 &&
    found.some(({ own }) => own.value['stack'] || own.value['offset']),
  marks: {
    bar: {
      isNamed: true,
      isSeries: true,
      keys: `${Marks.shaped} background gap group label min_length radius size stack width`,
      read(found, context) {
        const { axis, data, isUpright, own } = found
        const form = {
          background: Reader.flag(own, 'background') || undefined,
          gap: Reader.number(own, 'gap', 0, 4096),
          minLength: Reader.number(own, 'min_length', 0, 4096) || undefined,
          radius: Reader.number(own, 'radius', 0, 4096),
          size: Reader.number(own, 'size', 0.1, 4096),
          width: Reader.number(own, 'width', 0.01, 1),
        }
        return keepNear(
          Bar.create({
            ...Marks.seriesOf(found, context),
            label: labelOf(own, data),
            look: lookOf(own, context.theme, form, isUpright ? axis.y : axis.x),
            stack: Stacks.read(own, Reader.text(own, 'group')),
          }),
        )
      },
    },
  },
}
