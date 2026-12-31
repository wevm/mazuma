/** @module The keys that lines and areas share in chart files. */
import * as Curves from '../curve.js'
import { basis, basisClosed, basisOpen } from '../curves/basis.js'
import { bumpX, bumpY } from '../curves/bump.js'
import { cardinal } from '../curves/cardinal.js'
import { straightClosed } from '../curves/closed.js'
import { natural } from '../curves/natural.js'
import type { Options } from '../internal/lines.js'
import { labelOf } from './labels.js'
import * as Marks from './marks.js'
import * as Reader from './reader.js'
import type { Context, Found } from './registry.js'
import * as Stacks from './stacks.js'

export const keys = `${Marks.shaped} connect curve label points stack`

const curves: Readonly<Record<string, Curves.Curve>> = {
  basis,
  basis_closed: basisClosed,
  basis_open: basisOpen,
  bump_x: bumpX,
  bump_y: bumpY,
  cardinal: cardinal(),
  linear: Curves.straight,
  linear_closed: straightClosed,
  monotone: Curves.monotone,
  natural,
  step: Curves.step,
  step_after: Curves.stepAfter,
  step_before: Curves.stepBefore,
}

/** Reads the name of a curve, or an object with the tension of a cardinal one. */
export function curveOf(own: Reader.Reader): Curves.Curve | undefined {
  const { curve } = own.value
  if (typeof curve !== 'object' || curve === null || Array.isArray(curve)) {
    const reason = `'${curve}' is not a curve, use linear, monotone, or step`
    return Reader.choice(own, 'curve', curves, reason)
  }
  const inside = Reader.open(curve, own.place('curve'), 'tension type')
  if (Reader.text(inside, 'type') !== 'cardinal')
    throw new Reader.FileError(
      inside.place('type'),
      'only cardinal has a tension',
    )
  return cardinal(Reader.number(inside, 'tension', 0, 1))
}

export function optionsOf(found: Found, context: Context): Options {
  return {
    ...Marks.seriesOf(found, context),
    connect: Reader.flag(found.own, 'connect'),
    curve: curveOf(found.own),
    label: labelOf(found.own, found.data),
    points: Reader.flag(found.own, 'points'),
    stack: Stacks.read(found.own),
  }
}
