/** @module The keys that lines and areas share in chart files. */
import * as Curves from '../curve.js'
import type { Options } from '../internal/lines.js'
import { labelOf } from './labels.js'
import * as Marks from './marks.js'
import * as Reader from './reader.js'
import type { Context, Found } from './registry.js'
import * as Stacks from './stacks.js'

export const keys = 'connect curve label offset points stack'

const curves: Readonly<Record<string, Curves.Curve>> = {
  linear: Curves.straight,
  monotone: Curves.monotone,
  step: Curves.step,
  step_after: Curves.stepAfter,
  step_before: Curves.stepBefore,
}

export const optionsOf = (found: Found, context: Context): Options => ({
  ...Marks.seriesOf(found, context),
  connect: Reader.flag(found.own, 'connect'),
  curve: Reader.choice(found.own, 'curve', curves),
  label: labelOf(found.own),
  points: Reader.flag(found.own, 'points'),
  stack: Stacks.read(found.own),
})
