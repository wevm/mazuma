/** @module The parts for a reader as components, for the children of `<Chart>`. */
import { ruleCursor } from '../cursor.js'
import { type Control, explore } from '../explore.js'
import { keys } from '../keys.js'
import { tooltip } from '../tooltip.js'
import { asPart } from './children.js'

export declare namespace Explore {
  type Props = explore.Options & {
    /** What a reader can do, such as `[drag, pinch, wheel]`. */
    readonly controls?: readonly Control[] | undefined
  }
}

/** Lets a reader change the range of `zoom`. It comes after a tooltip, and before `<Keys>`. */
export const Explore = /* @__PURE__ */ asPart(({ controls = [], ...options }: Explore.Props) =>
  explore(controls, options),
)
export const Keys = /* @__PURE__ */ asPart<object>(keys)
export const RuleCursor = /* @__PURE__ */ asPart<object>(ruleCursor)
export const Tooltip = /* @__PURE__ */ asPart<object>(tooltip)
