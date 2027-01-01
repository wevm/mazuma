/** @module The paint of single shapes, from a function of an app. */
import type * as React from 'react'
import * as Mark from '../Mark.js'
import { asMark, marksOf, read } from './children.js'

export declare namespace Styled {
  type Props = {
    /** Returns the paint of a shape. A shape without a result keeps its own. */
    readonly by: (drawn: Mark.Drawn) => Mark.styled.Style | undefined
    /** The marks that change. */
    readonly children: React.ReactNode
  }
}

/** Paints each shape of the marks inside it with the result of a function. */
export const Styled = /*#__PURE__*/ asMark(
  ({ by, children }: Styled.Props): Mark.Mark =>
    (scene) => {
      const drawings = marksOf(read(children).marks).map((mark) =>
        Mark.styled(mark, by)(scene),
      )
      return () => {
        for (const draw of drawings) draw()
      }
    },
)
