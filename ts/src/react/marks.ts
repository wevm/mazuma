/** @module The marks as components, for the children of `<Chart>`. */
import * as Arc_ from '../Arc.js'
import * as Area_ from '../Area.js'
import * as Bar_ from '../Bar.js'
import * as Cell_ from '../Cell.js'
import * as Dot_ from '../Dot.js'
import * as Flow_ from '../Flow.js'
import * as Funnel_ from '../Funnel.js'
import * as Line_ from '../Line.js'
import * as Middle_ from '../Middle.js'
import * as Needle_ from '../Needle.js'
import * as PolarArea_ from '../PolarArea.js'
import * as PolarBar_ from '../PolarBar.js'
import * as PolarLine_ from '../PolarLine.js'
import * as Rule_ from '../Rule.js'
import * as Sunburst_ from '../Sunburst.js'
import * as Treemap_ from '../Treemap.js'
import * as Words_ from '../Words.js'
import { asMark } from './children.js'

export declare namespace Middle {
  type Props = Middle_.create.Options & {
    /** The words in the middle of the circle. */
    readonly text: string
  }
}

export const Arc = /*#__PURE__*/ asMark(Arc_.create)
export const Area = /*#__PURE__*/ asMark(Area_.create)
export const Bar = /*#__PURE__*/ asMark(Bar_.create)
export const Cell = /*#__PURE__*/ asMark(Cell_.create)
export const Dot = /*#__PURE__*/ asMark(Dot_.create)
export const Flow = /*#__PURE__*/ asMark(Flow_.create)
export const Funnel = /*#__PURE__*/ asMark(Funnel_.create)
export const Line = /*#__PURE__*/ asMark(Line_.create)
export const Middle = /*#__PURE__*/ asMark(
  ({ text, ...options }: Middle.Props) => Middle_.create(text, options),
)
export const Needle = /*#__PURE__*/ asMark(Needle_.create)
export const PolarArea = /*#__PURE__*/ asMark(PolarArea_.create)
export const PolarBar = /*#__PURE__*/ asMark(PolarBar_.create)
export const PolarLine = /*#__PURE__*/ asMark(PolarLine_.create)
export const Rule = /*#__PURE__*/ asMark(Rule_.create)
export const Sunburst = /*#__PURE__*/ asMark(Sunburst_.create)
export const Words = /*#__PURE__*/ asMark(Words_.create)
export const Treemap = /*#__PURE__*/ asMark(Treemap_.create)
