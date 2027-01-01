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

/**
 * Lets every arrow key move a panel. It takes the place of `<Keys>`, and it
 * follows `<Panel>`.
 *
 * @example
 * ```tsx
 * import { Arrows, Chart, Line, Panel } from '@wevm/sanguine/react'
 *
 * export function Visits() {
 *   return (
 *     <Chart
 *       data={[
 *         { day: 'Mon', direct: 12, search: 30 },
 *         { day: 'Tue', direct: 48, search: 22 },
 *       ]}
 *     >
 *       <Line x="day" y={['direct', 'search']} />
 *       <Panel />
 *       <Arrows />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Arrows = /*#__PURE__*/ asPart<object>(Arrows_.create)

/**
 * Lets a reader open the branches of a tree. `by` is the object from
 * `Drill.create()` that the mark also has. An app keeps it between two
 * renders.
 *
 * @example
 * ```tsx
 * import { Drill as Drills } from '@wevm/sanguine'
 * import { Chart, Drill, Tooltip, Treemap } from '@wevm/sanguine/react'
 * import * as React from 'react'
 *
 * export function Packages() {
 *   const [drill] = React.useState(() => Drills.create())
 *   return (
 *     <Chart>
 *       <Treemap
 *         data={{
 *           children: [
 *             { name: 'dom', value: 130 },
 *             { name: 'router', value: 60 },
 *           ],
 *           name: 'app',
 *         }}
 *         drill={drill}
 *       />
 *       <Tooltip />
 *       <Drill by={drill} />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Drill = /*#__PURE__*/ asPart(
  ({ by }: { readonly by: Drill_.Drill & Chart.Part }) => by,
)

/**
 * Tells an app about the events of a chart. It follows `<Panel>`. The props
 * are the options of `Events.create`.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, Events, Panel } from '@wevm/sanguine/react'
 *
 * export function Revenue() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ]}
 *     >
 *       <Bar x="month" y="revenue" />
 *       <Panel />
 *       <Events
 *         onClick={({ title }) => location.assign(`/months/${title}`)}
 *       />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Events = /*#__PURE__*/ asPart(Events_.create)

/**
 * Lets a reader change the range of `Axes.zoom`. It comes after a tooltip, and
 * before `<Keys>`.
 *
 * @example
 * ```tsx
 * import { Axes, Control } from '@wevm/sanguine'
 * import { Chart, Explore, Line, Tooltip } from '@wevm/sanguine/react'
 *
 * export function Visits() {
 *   return (
 *     <Chart
 *       axes={Axes.zoom()}
 *       data={[
 *         { day: 'Mon', visits: 1204 },
 *         { day: 'Tue', visits: 1377 },
 *         { day: 'Wed', visits: 1291 },
 *       ]}
 *     >
 *       <Line x="day" y="visits" />
 *       <Tooltip />
 *       <Explore controls={[Control.drag, Control.pinch, Control.wheel]} />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Explore = /*#__PURE__*/ asPart(
  ({ controls = [], ...options }: Explore.Props) =>
    Explore_.create(controls, options),
)

/**
 * Keeps the color of each name while the data changes.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, KeepColors } from '@wevm/sanguine/react'
 *
 * export function Orders() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', orders: 412, store: 'Oslo' },
 *         { month: 'Jan', orders: 389, store: 'Rome' },
 *       ]}
 *     >
 *       <Bar fill="store" x="month" y="orders" />
 *       <KeepColors />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const KeepColors = /*#__PURE__*/ asPart<object>(KeepColors_.create)

/**
 * Moves the active position with the keyboard. It follows a tooltip.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, Keys, Tooltip } from '@wevm/sanguine/react'
 *
 * export function Revenue() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ]}
 *     >
 *       <Bar x="month" y="revenue" />
 *       <Tooltip />
 *       <Keys />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Keys = /*#__PURE__*/ asPart<object>(Keys_.create)

/**
 * Shares the position and the range with the charts of a group. It follows the
 * other parts. The props are `group` and the options of `Linked.create`.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, Linked, Tooltip } from '@wevm/sanguine/react'
 *
 * export function Revenue() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ]}
 *     >
 *       <Bar x="month" y="revenue" />
 *       <Tooltip />
 *       <Linked group="year" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Linked = /*#__PURE__*/ asPart(
  ({ group, ...options }: Linked.Props) => Linked_.create(group, options),
)

/**
 * Moves the marks to new data. It follows `<Explore>`. The props are `rowKey`
 * and the options of `Motion.create`.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, Motion } from '@wevm/sanguine/react'
 *
 * export function League() {
 *   return (
 *     <Chart
 *       data={[
 *         { id: 1, points: 61, team: 'Reds' },
 *         { id: 2, points: 58, team: 'Blues' },
 *       ]}
 *     >
 *       <Bar x="team" y="points" />
 *       <Motion rowKey="id" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Motion = /*#__PURE__*/ asPart(
  ({ rowKey, ...options }: Motion.Props) =>
    Motion_.create({ ...options, key: rowKey }),
)

/**
 * Lets a reader choose a series in the legend. The props are the options of
 * `Names.create`.
 *
 * @example
 * ```tsx
 * import { Legend } from '@wevm/sanguine'
 * import { Chart, Line, Names, Tooltip } from '@wevm/sanguine/react'
 *
 * export function Visits() {
 *   return (
 *     <Chart
 *       data={[
 *         { day: 'Mon', direct: 12, search: 30 },
 *         { day: 'Tue', direct: 48, search: 22 },
 *       ]}
 *       legend={Legend.create()}
 *     >
 *       <Line x="day" y={['direct', 'search']} />
 *       <Tooltip />
 *       <Names />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Names = /*#__PURE__*/ asPart(Names_.create)

/**
 * Shows the values at a position in a panel that glides. The props are the
 * options of `Panel.create`.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, Keys, Panel } from '@wevm/sanguine/react'
 *
 * export function Orders() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', online: 412, store: 230 },
 *         { month: 'Feb', online: 389, store: 251 },
 *       ]}
 *     >
 *       <Bar x="month" y={['online', 'store']} />
 *       <Panel />
 *       <Keys />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Panel = /*#__PURE__*/ asPart(Panel_.create)

/**
 * Marks the active position with a line. It follows `<Tooltip>`.
 *
 * @example
 * ```tsx
 * import { Chart, Line, RuleCursor, Tooltip } from '@wevm/sanguine/react'
 *
 * export function Visits() {
 *   return (
 *     <Chart
 *       data={[
 *         { day: 'Mon', visits: 1204 },
 *         { day: 'Tue', visits: 1377 },
 *       ]}
 *     >
 *       <Line x="day" y="visits" />
 *       <Tooltip />
 *       <RuleCursor />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const RuleCursor = /*#__PURE__*/ asPart<object>(RuleCursor_.create)

/**
 * Shows the values at the position that a reader points at.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, Tooltip } from '@wevm/sanguine/react'
 *
 * export function Revenue() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ]}
 *     >
 *       <Bar x="month" y="revenue" />
 *       <Tooltip />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Tooltip = /*#__PURE__*/ asPart<object>(Tooltip_.create)
