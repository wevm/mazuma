/** @module The parts for a reader as components, for the children of `<Chart>`. */
import { arrows } from '../arrows.js'
import { ruleCursor } from '../cursor.js'
import { events } from '../events.js'
import { type Control, explore } from '../explore.js'
import { keepColors } from '../keep_colors.js'
import { keys } from '../keys.js'
import { linked } from '../linked.js'
import { motion } from '../motion.js'
import { names } from '../names.js'
import { panel } from '../panel.js'
import { tooltip } from '../tooltip.js'
import type { Part } from '../chart.js'
import type { Drill as Open } from '../internal/types.js'
import { asPart } from './children.js'

export declare namespace Explore {
  type Props = explore.Options & {
    /** What a reader can do, such as `[drag, pinch, wheel]`. */
    readonly controls?: readonly Control[] | undefined
  }
}

export declare namespace Linked {
  type Props = linked.Options & {
    /** The name of the group. */
    readonly group: string
  }
}

export declare namespace Motion {
  type Props = Omit<motion.Options, 'key'> & {
    /** The option `key` of `motion`. React keeps the name `key` for itself. */
    readonly rowKey?: motion.Options['key']
  }
}

export const Arrows = /* @__PURE__ */ asPart<object>(arrows)
/**
 * Lets a reader open the branches of a tree. `by` is the object from `drill()` that the mark also
 * has. An app keeps it between two renders, such as with `useState(() => drill())`.
 */
export const Drill = /* @__PURE__ */ asPart(
  ({ by }: { readonly by: Open & Part }) => by,
)
export const Events = /* @__PURE__ */ asPart(events)
/** Lets a reader change the range of `zoom`. It comes after a tooltip, and before `<Keys>`. */
export const Explore = /* @__PURE__ */ asPart(
  ({ controls = [], ...options }: Explore.Props) => explore(controls, options),
)
export const KeepColors = /* @__PURE__ */ asPart<object>(keepColors)
export const Keys = /* @__PURE__ */ asPart<object>(keys)
/** Shares the position and the range with a group. It follows the other parts. */
export const Linked = /* @__PURE__ */ asPart(
  ({ group, ...options }: Linked.Props) => linked(group, options),
)
/** Moves the marks. It follows `<Explore>`. */
export const Motion = /* @__PURE__ */ asPart(
  ({ rowKey, ...options }: Motion.Props) => motion({ ...options, key: rowKey }),
)
export const Names = /* @__PURE__ */ asPart(names)
export const Panel = /* @__PURE__ */ asPart(panel)
export const RuleCursor = /* @__PURE__ */ asPart<object>(ruleCursor)
export const Tooltip = /* @__PURE__ */ asPart<object>(tooltip)
