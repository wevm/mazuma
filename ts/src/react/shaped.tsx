/** @module Elements of an app in place of the shapes of a mark. */
import * as React from 'react'
import * as Dom from 'react-dom'
import type { Mark } from '../chart.js'
import { type Drawn, each } from '../internal/drawn.js'
import type { Scene } from '../internal/types.js'
import { asMark, marksOf, read } from './children.js'
import { useChart, useDrawing } from './context.js'

/** The elements of an app by their place in the picture. An empty group holds each place. */
type Slots = Map<number, React.ReactNode>

/** Returns the elements of a scene. */
export const slotsOf = (scene: Scene & { slots?: Slots }): Slots => (scene.slots ??= new Map())

export declare namespace Shaped {
  type Props = {
    /** Returns an element of SVG in place of a shape. The shape stays without a result. */
    readonly by: (drawn: Drawn) => React.ReactNode
    /** The marks that change. */
    readonly children: React.ReactNode
  }
}

/** Fills the groups of the picture. */
function Fill(): React.ReactNode {
  const { scene, stage } = useChart()
  const picture = stage?.root.lastElementChild
  const [ready, setReady] = React.useState<Element>()
  const slots = [...slotsOf(scene)]
  const groupOf = (place: number) => picture!.children[place + 1]!
  useDrawing(() => {
    if (!picture) return
    // The elements of a server make space for the ones that respond.
    for (const [place] of slots) groupOf(place).replaceChildren()
    setReady(picture)
  }, [picture])
  if (!picture || picture !== ready) return null
  return slots.map(([place, node]) => Dom.createPortal(node, groupOf(place), `${place}`))
}

/** Draws elements of an app in place of the shapes of a mark. They can have state and events. */
export const Shaped = /* @__PURE__ */ asMark(({ by, children }: Shaped.Props): Mark => (scene) => {
  const drawings = marksOf(read(children).marks).map((mark) => {
    const own = each(mark, (drawn, _, place) => {
      const node = by(drawn)
      if (node === undefined || node === null || node === false) return undefined
      slotsOf(scene).set(place, node)
      return ['g', {}]
    })
    return own(scene)
  })
  return () => {
    for (const draw of drawings) draw()
  }
}, Fill)
