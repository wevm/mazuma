/** @module Charts that share their position and their range. */
import type * as Chart from './Chart.js'
import * as Match from './Match.js'
import { baseOf, namesOf, rowsOf, toNumber } from './internal/match.js'

type Message = {
  readonly from: Chart.Stage
  readonly group: string
  readonly isMoving?: boolean | undefined
  readonly position?: Match.Position | undefined
  readonly range?: Partial<Record<string, readonly Match.Edge[]>> | undefined
}

/** The name of the event on the document. */
const event = 'sanguine:linked'

/**
 * Moves the charts of a group together. A chart sends its position and its
 * range to the document, and the others follow. It needs a tooltip, and it
 * follows the other parts in `parts`.
 */
export function create(
  group: string,
  options: create.Options = {},
): Chart.Part {
  const { match = Match.byRow } = options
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
          const edges = visible[name[0] as 'x' | 'y']?.map(
            (value): Match.Edge => ({
              name: names?.[Math.round(value)],
              share: (value - first) / (last - first || 1),
              value,
            }),
          )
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

export declare namespace create {
  type Options = {
    /**
     * `Match.byRow`, `Match.byPosition`, or `Match.nearest()`.
     * @default Match.byRow
     */
    readonly match?: Match.Match | undefined
  }
}
