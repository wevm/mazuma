/**
 * @module The parts for a reader as components, for the children of `<Chart>`.
 */
import * as Arrows_ from '../Arrows.js'
import type * as Chart from '../Chart.js'
import type * as Control from '../Control.js'
import type * as Drill_ from '../Drill.js'
import * as Events_ from '../Events.js'
import * as Explore_ from '../Explore.js'
import * as KeepColors_ from '../KeepColors.js'
import * as Keys_ from '../Keys.js'
import * as Linked_ from '../Linked.js'
import * as Motion_ from '../Motion.js'
import * as Names_ from '../Names.js'
import * as Panel_ from '../Panel.js'
import * as RuleCursor_ from '../RuleCursor.js'
import * as Tooltip_ from '../Tooltip.js'
import { asPart } from './children.js'

export declare namespace Explore {
  type Props = Explore_.create.Options & {
    /**
     * What a reader can do, such as
     * `[Control.drag, Control.pinch, Control.wheel]`.
     */
    readonly controls?: readonly Control.Control[] | undefined
  }
}

export declare namespace Linked {
  type Props = Linked_.create.Options & {
    /** The name of the group. */
    readonly group: string
  }
}

export declare namespace Motion {
  type Props = Omit<Motion_.create.Options, 'key'> & {
    /**
     * The option `key` of `Motion.create`. React keeps the name `key` for
     * itself.
     */
    readonly rowKey?: Motion_.create.Options['key'] | undefined
  }
}

export const Arrows = /*#__PURE__*/ asPart<object>(Arrows_.create)
/**
 * Lets a reader open the branches of a tree. `by` is the object from
 * `Drill.create()` that the mark also has. An app keeps it between two renders,
 * such as with `useState(() => Drill.create())`.
 */
export const Drill = /*#__PURE__*/ asPart(
  ({ by }: { readonly by: Drill_.Drill & Chart.Part }) => by,
)
export const Events = /*#__PURE__*/ asPart(Events_.create)
/**
 * Lets a reader change the range of `Axes.zoom`. It comes after a tooltip, and
 * before `<Keys>`.
 */
export const Explore = /*#__PURE__*/ asPart(
  ({ controls = [], ...options }: Explore.Props) =>
    Explore_.create(controls, options),
)
export const KeepColors = /*#__PURE__*/ asPart<object>(KeepColors_.create)
export const Keys = /*#__PURE__*/ asPart<object>(Keys_.create)
/**
 * Shares the position and the range with a group. It follows the other parts.
 */
export const Linked = /*#__PURE__*/ asPart(
  ({ group, ...options }: Linked.Props) => Linked_.create(group, options),
)
/** Moves the marks. It follows `<Explore>`. */
export const Motion = /*#__PURE__*/ asPart(
  ({ rowKey, ...options }: Motion.Props) =>
    Motion_.create({ ...options, key: rowKey }),
)
export const Names = /*#__PURE__*/ asPart(Names_.create)
export const Panel = /*#__PURE__*/ asPart(Panel_.create)
export const RuleCursor = /*#__PURE__*/ asPart<object>(RuleCursor_.create)
export const Tooltip = /*#__PURE__*/ asPart<object>(Tooltip_.create)
