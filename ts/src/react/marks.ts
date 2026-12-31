/** @module The marks as components, for the children of `<Chart>`. */
import { area } from '../marks/area.js'
import { bar } from '../marks/bar.js'
import { line } from '../marks/line.js'
import { rule } from '../marks/rule.js'
import { asMark } from './children.js'

export const Area = /* @__PURE__ */ asMark(area)
export const Bar = /* @__PURE__ */ asMark(bar)
export const Line = /* @__PURE__ */ asMark(line)
export const Rule = /* @__PURE__ */ asMark(rule)
