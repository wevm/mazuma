/** @module The parts for a reader as components, for the children of `<Chart>`. */
import { ruleCursor } from '../cursor.js'
import { keys } from '../keys.js'
import { tooltip } from '../tooltip.js'
import { asPart } from './children.js'

export const Keys = /* @__PURE__ */ asPart<object>(keys)
export const RuleCursor = /* @__PURE__ */ asPart<object>(ruleCursor)
export const Tooltip = /* @__PURE__ */ asPart<object>(tooltip)
