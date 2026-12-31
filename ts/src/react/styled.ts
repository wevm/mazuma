/** @module The paint of single shapes, from a function of an app. */
import type * as React from 'react'
import type { Mark } from '../chart.js'
import type { Drawn } from '../internal/drawn.js'
import { styled } from '../styled.js'
import { asMark, marksOf, read } from './children.js'

export declare namespace Styled {
  type Props = {
    /** Returns the paint of a shape. A shape without a result keeps its own. */
    readonly by: (drawn: Drawn) => styled.Style | undefined
    /** The marks that change. */
    readonly children: React.ReactNode
  }
}

/** Paints each shape of the marks inside it with the result of a function. */
export const Styled = /* @__PURE__ */ asMark(
  ({ by, children }: Styled.Props): Mark =>
    (scene) => {
      const drawings = marksOf(read(children).marks).map((mark) =>
        styled(mark, by)(scene),
      )
      return () => {
        for (const draw of drawings) draw()
      }
    },
)
