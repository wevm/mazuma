/** @module The marks as components, for the children of `<Chart>`. */
import { area } from '../marks/area.js'
import { bar } from '../marks/bar.js'
import { cell } from '../marks/cell.js'
import { dot } from '../marks/dot.js'
import { line } from '../marks/line.js'
import { rule } from '../marks/rule.js'
import { text } from '../marks/text.js'
import { asMark } from './children.js'

export const Area = /* @__PURE__ */ asMark(area)
export const Bar = /* @__PURE__ */ asMark(bar)
export const Cell = /* @__PURE__ */ asMark(cell)
export const Dot = /* @__PURE__ */ asMark(dot)
export const Line = /* @__PURE__ */ asMark(line)
export const Rule = /* @__PURE__ */ asMark(rule)
export const Text = /* @__PURE__ */ asMark(text)
