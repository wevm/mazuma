/** @module Charts that share their position and their range. */
import type { Part, Stage } from './chart.js'
import { nearest as nearestOf } from './internal/pointer.js'
import { entriesOf } from './internal/scene.js'
import type { Scene, Track, Zoomed } from './internal/types.js'

/** The active position of a chart, for the others of its group. */
export type Position = {
  /** The place of the row in the data, from 0. */
  readonly row: number
  /** The name of the position, such as a month. */
  readonly title: string
  /** The position on the base axis. A name can be a date or a number, and it has its value. */
  readonly value: number
}

/** One end of a range: its value, its share of the axis, and its name on an axis with names. */
export type Edge = {
  readonly name?: string | undefined
  readonly share: number
  readonly value: number
}

/** Decides which position and which range of a chart belong to the ones of another chart. */
export type Match = {
  /** Returns the value of an end, or `undefined` for an end that the axis does not know. */
  readonly edge: (
    edge: Edge,
    axis: Pick<Zoomed, 'full' | 'track'>,
  ) => number | undefined
  /** Returns the place of a position in `stage.positions`, or -1. */
  readonly find: (position: Position, stage: Stage) => number
}

/** Returns a name as a number. It can be a date. */
function toNumber(text: string) {
  const number = Number(text)
  return text.trim() && Number.isFinite(number) ? number : Date.parse(text)
}

function namesOf(track: Track): readonly string[] | undefined {
  const { names, scale } = track
  return scale.isBand ? [...names.keys()] : undefined
}

/** Returns the base axis with its names. */
function baseOf(scene: Scene) {
  const {
    sources: [source],
  } = scene
  const [base] = source!
  return { base, names: namesOf(base) }
}

/** Returns the rows at a position. */
function rowsOf(stage: Stage, index: number): readonly number[] {
  const { positions, scene, stops } = stage
  return (
    stops?.[index]?.read().readings.map(({ row }) => row) ??
    entriesOf(scene)
      .filter(({ at }) => at === positions[index])
      .map(({ row }) => scene.data.indexOf(row))
  )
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
 * Takes the nearest position. `most` is the largest distance, in units of the axis. A date counts
 * in milliseconds.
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

type Message = {
  readonly from: Stage
  readonly group: string
  readonly isMoving?: boolean
  readonly position?: Position | undefined
  readonly range?: Partial<Record<string, readonly Edge[]>>
}

/** The name of the event on the document. */
const event = 'sanguine:linked'

/**
 * Moves the charts of a group together. A chart sends its position and its range to the document,
 * and the others follow. It needs a tooltip, and it follows the other parts in `parts`.
 */
export function linked(group: string, options: linked.Options = {}): Part {
  const { match = byRow } = options
  return (stage) => {
    const { destroy, select, zoomed } = stage
    // A chart that follows sends nothing, so no loop can start.
    let isFollowing = false
    let last = -1

    const send = (message: Omit<Message, 'from' | 'group'>) => {
      if (isFollowing) return
      const detail: Message = { ...message, from: stage, group }
      document.dispatchEvent(new CustomEvent(event, { detail }))
    }
    const move = (index: number) => {
      if (index === last) return
      last = index
      const at = stage.positions[index]
      if (at === undefined) return send({ position: undefined })
      const { base, names } = baseOf(stage.scene)
      const title = base.scale.name(base, at)
      const row = stage.active?.()?.item.row ?? rowsOf(stage, index)[0]!
      send({ position: { row, title, value: names ? toNumber(title) : at } })
    }
    stage.select = (...target) => {
      const words = select!(...target)
      move(target[0])
      return words
    }
    stage.zoomed = (visible) => {
      zoomed?.(visible)
      const range = Object.fromEntries(
        (stage.scene.zoom?.axes ?? []).map((axis) => {
          const {
            full: [first, last],
            name,
            track,
          } = axis
          const names = namesOf(track)
          const edges = visible[name[0] as 'x' | 'y']?.map((value): Edge => ({
            name: names?.[Math.round(value)],
            share: (value - first) / (last - first || 1),
            value,
          }))
          return [name[0], edges]
        }),
      )
      send({ isMoving: visible.isMoving, range })
    }

    const receive = (event: Event) => {
      const { detail } = event as CustomEvent<Message>
      const { from, group: other, isMoving = false, range } = detail
      if (from === stage || other !== group) return
      isFollowing = true
      if ('position' in detail) {
        const { position } = detail
        stage.select!(position ? match.find(position, stage) : -1)
      }
      if (range) {
        const ends = (stage.scene.zoom?.axes ?? []).flatMap((axis) => {
          const found = range[axis.name[0]!]?.map(
            (edge) => match.edge(edge, axis) ?? NaN,
          )
          // An end that this chart does not know leaves its range alone.
          return found && !found.some(Number.isNaN)
            ? [[axis.name[0], found]]
            : []
        })
        if (ends[0]) stage.zoom?.(Object.fromEntries(ends), isMoving)
      }
      isFollowing = false
    }
    document.addEventListener(event, receive)
    stage.destroy = () => {
      stage.select!(-1)
      document.removeEventListener(event, receive)
      destroy()
    }
  }
}

export declare namespace linked {
  type Options = {
    /** `byRow`, `byPosition`, or `nearest()`. @default byRow */
    readonly match?: Match | undefined
  }
}
