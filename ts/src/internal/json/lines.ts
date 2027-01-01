/** @module The keys that lines and areas share in chart files. */
import * as Curve from '../../Curve.js'
import type { Options } from '../lines.js'
import { labelOf } from './labels.js'
import * as Marks from './marks.js'
import * as Reader from './reader.js'
import type { Context, Found } from './registry.js'
import * as Stacks from './stacks.js'

/** The keys of a line. An area has one more. */
export const keys = `${Marks.shaped} connect curve label points stack`

const curves: Readonly<Record<string, Curve.Curve>> = {
  basis: Curve.basis,
  basis_closed: Curve.basisClosed,
  basis_open: Curve.basisOpen,
  bump_x: Curve.bumpX,
  bump_y: Curve.bumpY,
  cardinal: Curve.cardinal(),
  linear: Curve.straight,
  linear_closed: Curve.straightClosed,
  monotone: Curve.monotone,
  natural: Curve.natural,
  step: Curve.step,
  step_after: Curve.stepAfter,
  step_before: Curve.stepBefore,
}

/**
 * Reads the name of a curve, or an object with the tension of a cardinal one.
 */
export function curveOf(own: Reader.Reader): Curve.Curve | undefined {
  const { curve } = own.value
  if (typeof curve !== 'object' || curve === null || Array.isArray(curve)) {
    const reason = `'${curve}' is not a curve, use linear, monotone, or step`
    return Reader.choice(own, 'curve', curves, reason)
  }
  const inside = Reader.open(curve, own.place('curve'), 'tension type')
  if (Reader.text(inside, 'type') !== 'cardinal')
    throw new Reader.FileError({
      path: inside.place('type'),
      reason: 'only cardinal has a tension',
    })
  return Curve.cardinal(Reader.number(inside, 'tension', 0, 1))
}

/** Reads the options that lines and areas share. */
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
