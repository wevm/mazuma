/** @module How lines and round charts move when their rows change. */
import type * as Scene from './Scene.js'
import type { Form, Key } from './internal/identity.js'
import { join, ride } from './internal/morph.js'
import { find, open } from './internal/turn.js'
import type { Found, Joined, Side, Way } from './internal/ways.js'

/** Moves lines whose rows change. */
export type Lines = {
  /**
   * Joins two lines. It returns nothing for rows in another order, because they
   * tangle a line.
   */
  readonly join: (
    form: Form,
    old: Form,
    next: Side,
    last: Side,
  ) => Joined | undefined
  /** Moves a point to its line. */
  readonly ride: (way: Way, line: Way, isLevel?: boolean) => void
}

/**
 * Moves charts without straight axes. The function `Morph.round` has another
 * way for each shape.
 */
export type Round = {
  /** Returns the ways of all shapes, and the old shapes without a new one. */
  readonly find: (
    forms: readonly Form[],
    scene: Scene.Scene,
    olds: readonly Form[],
    last?: Scene.Scene,
  ) => Found
  /** Reads the shapes of a scene, with a name for each of them. */
  readonly open: (
    scene: Scene.Scene,
    picture?: Element,
    key?: Key,
  ) => readonly Form[]
}

/**
 * Moves a line whose rows arrive or leave, in
 * `Motion.create({ morph: Morph.lines })`. Without it, such a line fades into
 * the new one.
 */
export const lines: Lines = { join, ride }

/**
 * Moves the slices, the loops, the trees, the funnels, and the flows of a chart
 * without straight axes, in `Motion.create({ turn: Morph.round })`. Without it,
 * such a chart stands still.
 */
export const round: Round = { find, open }
