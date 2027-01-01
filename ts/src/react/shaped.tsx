/** @module Elements of an app in place of the shapes of a mark. */
import * as React from 'react'
import * as Dom from 'react-dom'
import type * as Mark from '../Mark.js'
import type * as Scene from '../Scene.js'
import { each } from '../internal/drawn.js'
import { asMark, marksOf, read } from './children.js'
import { useChart, useDrawing } from './context.js'

/**
 * The elements of an app by their place in the picture. An empty group holds
 * each place. A shape that leaves brings its group.
 */
type Slots = Map<
  number,
  { readonly group?: Element | undefined; readonly node: React.ReactNode }
>

/**
 * Returns the elements of a scene.
 *
 * @internal
 */
export function slotsOf(
  scene: Scene.Scene & { slots?: Slots | undefined },
): Slots {
  return (scene.slots ??= new Map())
}

export declare namespace Shaped {
  type Props = {
    /**
     * Returns an element of SVG in place of a shape. The shape stays without a
     * result.
     */
    readonly by: (drawn: Mark.Drawn) => React.ReactNode
    /** The marks that change. */
    readonly children: React.ReactNode
  }
}

/** Fills the groups of the picture. */
function Fill(): React.ReactNode {
  const { scene, stage } = useChart()
  const picture = stage?.root.lastElementChild
  const [ready, setReady] = React.useState<Element>()
  const slots = [...slotsOf(scene)].map(([place, { group, node }]) => ({
    group: group ?? picture?.children[place + 1],
    node,
    place,
  }))
  useDrawing(() => {
    if (!picture) return
    // The elements of a server make space for the ones that respond.
    for (const { group } of slots) group?.replaceChildren()
    setReady(picture)
  }, [picture])
  if (!picture || picture !== ready) return null
  return slots.map(
    ({ group, node, place }) =>
      group && Dom.createPortal(node, group, `${place}`),
  )
}

/**
 * Draws elements of an app in place of the shapes of a mark. They can have
 * state and events.
 *
 * @example
 * ```tsx
 * import { Chart, Line, Shaped } from '@wevm/sanguine/react'
 *
 * export function Visits() {
 *   return (
 *     <Chart
 *       data={[
 *         { day: 'Mon', visits: 1204 },
 *         { day: 'Tue', visits: 1377 },
 *       ]}
 *     >
 *       <Shaped
 *         by={({ datum, x, y }) =>
 *           datum && <circle cx={x} cy={y} fill="gold" r={7} />
 *         }
 *       >
 *         <Line points x="day" y="visits" />
 *       </Shaped>
 *     </Chart>
 *   )
 * }
 * // Each point is a gold circle, and the line stays as it is.
 * ```
 */
export const Shaped = /*#__PURE__*/ asMark(
  ({ by, children }: Shaped.Props): Mark.Mark =>
    (scene) => {
      const drawings = marksOf(read(children).marks).map((mark) => {
        const own = each(
          mark,
          (drawn, _, place, moment) => {
            const node = by(drawn)
            if (node === undefined || node === null || node === false)
              return undefined
            const { element, isGone } = moment ?? {}
            // A new shape can have the place of one that leaves.
            slotsOf(moment?.scene ?? scene).set(isGone ? -1 - place : place, {
              group: element,
              node,
            })
            return ['g', {}]
          },
          true,
        )
        return own(scene)
      })
      return () => {
        for (const draw of drawings) draw()
      }
    },
  Fill,
)
