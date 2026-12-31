/** @module The marks as components, for the children of `<Chart>`. */
import { arc } from '../marks/arc.js'
import { area } from '../marks/area.js'
import { bar } from '../marks/bar.js'
import { cell } from '../marks/cell.js'
import { dot } from '../marks/dot.js'
import { flow } from '../marks/flow.js'
import { funnel } from '../marks/funnel.js'
import { line } from '../marks/line.js'
import { middle } from '../marks/middle.js'
import { needle } from '../marks/needle.js'
import { polarBar } from '../marks/polar_bar.js'
import { polarArea, polarLine } from '../marks/polar_line.js'
import { rule } from '../marks/rule.js'
import { sunburst } from '../marks/sunburst.js'
import { text } from '../marks/text.js'
import { treemap } from '../marks/treemap.js'
import { asMark } from './children.js'

export declare namespace Middle {
  type Props = middle.Options & {
    /** The words in the middle of the circle. */
    readonly text: string
  }
}

export const Arc = /* @__PURE__ */ asMark(arc)
export const Area = /* @__PURE__ */ asMark(area)
export const Bar = /* @__PURE__ */ asMark(bar)
export const Cell = /* @__PURE__ */ asMark(cell)
export const Dot = /* @__PURE__ */ asMark(dot)
export const Flow = /* @__PURE__ */ asMark(flow)
export const Funnel = /* @__PURE__ */ asMark(funnel)
export const Line = /* @__PURE__ */ asMark(line)
export const Middle = /* @__PURE__ */ asMark(
  ({ text, ...options }: Middle.Props) => middle(text, options),
)
export const Needle = /* @__PURE__ */ asMark(needle)
export const PolarArea = /* @__PURE__ */ asMark(polarArea)
export const PolarBar = /* @__PURE__ */ asMark(polarBar)
export const PolarLine = /* @__PURE__ */ asMark(polarLine)
export const Rule = /* @__PURE__ */ asMark(rule)
export const Sunburst = /* @__PURE__ */ asMark(sunburst)
export const Text = /* @__PURE__ */ asMark(text)
export const Treemap = /* @__PURE__ */ asMark(treemap)
