/** @module Which position of a chart belongs to the one of another chart. */
import type * as Chart from './Chart.js'
import type * as Scene from './Scene.js'
import { baseOf, namesOf, rowsOf, toNumber } from './internal/match.js'
import { nearest as nearestOf } from './internal/pointer.js'

/** The active position of a chart, for the others of its group. */
export type Position = {
  /** The place of the row in the data, from 0. */
  readonly row: number
  /** The name of the position, such as a month. */
  readonly title: string
  /**
   * The position on the base axis. A name can be a date or a number, and it has
   * its value.
   */
  readonly value: number
}

/**
 * One end of a range: its value, its share of the axis, and its name on an axis
 * with names.
 */
export type Edge = {
  readonly name?: string | undefined
  readonly share: number
  readonly value: number
}

/**
 * Decides which position and which range of a chart belong to the ones of
 * another chart.
 */
export type Match = {
  /**
   * Returns the value of an end, or `undefined` for an end that the axis does
   * not know.
   */
  readonly edge: (
    edge: Edge,
    axis: Pick<Scene.Zoomed, 'full' | 'track'>,
  ) => number | undefined
  /** Returns the place of a position in `stage.positions`, or -1. */
  readonly find: (position: Position, stage: Chart.Stage) => number
}

/** Compares the number of the row. A range shows the same share of the axis. */
export const byRow: Match = {
  edge({ name, share, value }, { full: [first, last], track }) {
    return name !== undefined && namesOf(track)
      ? value
      : first + share * (last - first)
  },
  find: ({ row }, stage) =>
    stage.positions.findIndex((_, i) => rowsOf(stage, i).includes(row)),
}

/** Compares the position itself, such as the name or the date. */
export const byPosition: Match = {
  edge: ({ name, value }, { track }) => {
    const names = namesOf(track)
    if (!names) return name === undefined ? value : toNumber(name)
    const place = names.indexOf(name ?? '')
    // A share of a name stays, so the charts move together between two names.
    return name === undefined || place < 0
      ? undefined
      : place + value - Math.round(value)
  },
  find({ title, value }, { positions, scene }) {
    const { names } = baseOf(scene)
    return positions.findIndex((at) =>
      names ? names[at] === title : at === value,
    )
  },
}

/**
 * Takes the nearest position. `most` is the largest distance, in units of the
 * axis. A date counts in milliseconds.
 */
export function nearest(most = Infinity): Match {
  return {
    edge(edge, axis) {
      const { name, value } = edge
      const own = byPosition.edge(edge, axis)
      const names = namesOf(axis.track)
      if (!names || own !== undefined) return own
      const at = name === undefined ? value : toNumber(name)
      return nearestOf(names, (other) => Math.abs(toNumber(other) - at))
    },
    find({ value }, { positions, scene }) {
      const { names } = baseOf(scene)
      const far = positions.map((at) =>
        Math.abs((names ? toNumber(names[at]!) : at) - value),
      )
      const at = nearestOf(far, (size) => size)
      return far[at]! <= most ? at : -1
    },
  }
}
