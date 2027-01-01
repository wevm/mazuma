/** @module Charts that share their position and their range. */
import type * as Chart from './Chart.js'
import * as Match from './Match.js'
import type * as Scene from './Scene.js'
import { baseOf, namesOf, rowsOf, toNumber } from './internal/match.js'

/** What a chart tells the others of its group. */
type Message = {
  readonly from: Chart.Stage
  readonly group: string
  readonly isMoving?: boolean | undefined
  readonly position?: Match.Position | undefined
  readonly range?: Edges | undefined
}

/** The ends of a range on each axis that it moves. */
type Edges = { readonly [way in 'x' | 'y']?: readonly Match.Edge[] | undefined }

/** The name of the event on the document. */
const event = 'sanguine:linked'

/**
 * Moves the charts of a group together. A chart sends its position and its
 * range to the document, and the others follow. It needs a tooltip, and it
 * follows the other parts in `parts`.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Line, Linked, Tooltip } from '@wevm/sanguine'
 *
 * const data = [
 *   { orders: 412, refunds: 9, week: 'W1' },
 *   { orders: 389, refunds: 14, week: 'W2' },
 * ]
 * for (const mark of [
 *   Bar.create({ x: 'week', y: 'orders' }),
 *   Line.create({ x: 'week', y: 'refunds' }),
 * ])
 *   Chart.mount(document.body.appendChild(document.createElement('div')), {
 *     data,
 *     marks: [mark],
 *     parts: [Tooltip.create(), Linked.create('sales')],
 *   })
 * // A pointer on 'W2' of one chart shows 'W2' in both.
 * ```
 *
 * @param group - The name that the charts share.
 * @param options - How the charts find the same position.
 * @returns A part for `parts` of a chart, after the other parts.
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
      const { base, names } = baseOf(stage.scene)
      if (!base || at === undefined) return send({ position: undefined })
      const title = base.scale.name(base, at)
      const [first = -1] = rowsOf(stage, index)
      const row = stage.active?.()?.item.row ?? first
      send({ position: { row, title, value: names ? toNumber(title) : at } })
    }
    stage.select = (...target) => {
      const words = select?.(...target) ?? ''
      move(target[0])
      return words
    }
    stage.zoomed = (visible) => {
      zoomed?.(visible)
      const { isMoving } = visible
      send({ isMoving, range: edgesOf(stage.scene, visible) })
    }

    const receive = (event: Event) => {
      const { detail } = event as CustomEvent<Message>
      const { from, group: other, isMoving = false, range } = detail
      if (from === stage || other !== group) return
      isFollowing = true
      if ('position' in detail) {
        const { position } = detail
        stage.select?.(position ? match.find(position, stage) : -1)
      }
      const ends = mapAxes(stage.scene, (way, axis) => {
        const own = range?.[way]?.map((edge) => match.edge(edge, axis) ?? NaN)
        return own?.some(Number.isNaN) ? undefined : own
      })
      // A message holds both ends of each range.
      if (Object.keys(ends)[0]) stage.zoom?.(ends as Chart.Range, isMoving)
      isFollowing = false
    }
    document.addEventListener(event, receive)
    stage.destroy = () => {
      stage.select?.(-1)
      document.removeEventListener(event, receive)
      destroy()
    }
  }
}

export declare namespace create {
  type Options = {
    /**
     * Finds the position of another chart in this one, such as
     * `Match.byPosition` or `Match.nearest()`.
     * @default Match.byRow
     */
    readonly match?: Match.Match | undefined
  }
}

/**
 * Finds the ends of a range on each axis that zooms. An axis without a result
 * keeps its range.
 */
function mapAxes<end>(
  scene: Scene.Scene,
  endsOf: (way: 'x' | 'y', axis: Scene.Zoomed) => readonly end[] | undefined,
): { readonly [way in 'x' | 'y']?: readonly end[] | undefined } {
  const all = (scene.zoom?.axes ?? []).flatMap((axis) => {
    const way = axis.name.startsWith('y') ? 'y' : 'x'
    const ends = endsOf(way, axis)
    return ends ? [[way, ends]] : []
  })
  return Object.fromEntries(all)
}

/** Describes the range of a chart for charts with other data. */
function edgesOf(scene: Scene.Scene, visible: Chart.Visible): Edges {
  return mapAxes(scene, (way, axis) => {
    const {
      full: [first, last],
      track,
    } = axis
    const names = namesOf(track)
    return visible[way]?.map((value) => ({
      name: names?.[Math.round(value)],
      share: (value - first) / (last - first || 1),
      value,
    }))
  })
}
