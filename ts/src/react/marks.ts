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

/**
 * Draws a slice of a circle for each row, as a pie or a ring. The props are
 * the options of `Arc.create`.
 *
 * @example
 * ```tsx
 * import { Arc, Chart } from '@wevm/sanguine/react'
 *
 * export function Payments() {
 *   return (
 *     <Chart
 *       data={[
 *         { method: 'Card', share: 62 },
 *         { method: 'Bank', share: 25 },
 *         { method: 'Cash', share: 13 },
 *       ]}
 *     >
 *       <Arc inner={0.6} names="method" value="share" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Arc = /*#__PURE__*/ asMark(Arc_.create)

/**
 * Fills the space below a line. The props are the options of `Area.create`.
 *
 * @example
 * ```tsx
 * import { Area, Chart } from '@wevm/sanguine/react'
 *
 * export function Visits() {
 *   return (
 *     <Chart
 *       data={[
 *         { day: 'Mon', visits: 1204 },
 *         { day: 'Tue', visits: 1377 },
 *       ]}
 *     >
 *       <Area x="day" y="visits" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Area = /*#__PURE__*/ asMark(Area_.create)

/**
 * Draws a bar for each value. The props are the options of `Bar.create`.
 *
 * @example
 * ```tsx
 * import { Bar, Chart } from '@wevm/sanguine/react'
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
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Bar = /*#__PURE__*/ asMark(Bar_.create)

/**
 * Draws a cell for each row, as in a heatmap. The props are the options of
 * `Cell.create`.
 *
 * @example
 * ```tsx
 * import { Axes, Scale } from '@wevm/sanguine'
 * import { Cell, Chart } from '@wevm/sanguine/react'
 *
 * export function Calls() {
 *   return (
 *     <Chart
 *       axes={Axes.create()}
 *       data={[
 *         { calls: 4, day: 'Mon', hour: '9 am' },
 *         { calls: 9, day: 'Mon', hour: '10 am' },
 *         { calls: 7, day: 'Tue', hour: '9 am' },
 *       ]}
 *     >
 *       <Cell fill={Scale.color('calls')} x="hour" y="day" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Cell = /*#__PURE__*/ asMark(Cell_.create)

/**
 * Draws a dot for each row, as in a scatter chart. The props are the options
 * of `Dot.create`.
 *
 * @example
 * ```tsx
 * import { Axes, Scale } from '@wevm/sanguine'
 * import { Chart, Dot } from '@wevm/sanguine/react'
 *
 * export function Products() {
 *   return (
 *     <Chart
 *       axes={Axes.create({ x: { scale: Scale.linear } })}
 *       data={[
 *         { price: 45, weight: 84 },
 *         { price: 48, weight: 57 },
 *         { price: 78, weight: 94 },
 *       ]}
 *     >
 *       <Dot x="weight" y="price" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Dot = /*#__PURE__*/ asMark(Dot_.create)

/**
 * Draws amounts that move between nodes. The props are the options of
 * `Flow.create`.
 *
 * @example
 * ```tsx
 * import { Label } from '@wevm/sanguine'
 * import { Chart, Flow } from '@wevm/sanguine/react'
 *
 * export function Energy() {
 *   return (
 *     <Chart
 *       data={[
 *         { source: 'Solar', target: 'Homes', value: 34 },
 *         { source: 'Wind', target: 'Homes', value: 21 },
 *         { source: 'Wind', target: 'Trains', value: 12 },
 *       ]}
 *     >
 *       <Flow label={Label.flow()} />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Flow = /*#__PURE__*/ asMark(Flow_.create)

/**
 * Draws the stages of a process, each as wide as its value. The props are the
 * options of `Funnel.create`.
 *
 * @example
 * ```tsx
 * import { Label } from '@wevm/sanguine'
 * import { Chart, Funnel } from '@wevm/sanguine/react'
 *
 * export function Checkout() {
 *   return (
 *     <Chart
 *       data={[
 *         { people: 1204, stage: 'Visit' },
 *         { people: 412, stage: 'Cart' },
 *         { people: 230, stage: 'Order' },
 *       ]}
 *     >
 *       <Funnel label={Label.funnel()} names="stage" value="people" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Funnel = /*#__PURE__*/ asMark(Funnel_.create)

/**
 * Draws a line through the values. The props are the options of `Line.create`.
 *
 * @example
 * ```tsx
 * import { Chart, Line } from '@wevm/sanguine/react'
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
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Line = /*#__PURE__*/ asMark(Line_.create)

/**
 * Writes words in the middle of a ring. The props are `text` and the options
 * of `Middle.create`.
 *
 * @example
 * ```tsx
 * import { Arc, Chart, Middle } from '@wevm/sanguine/react'
 *
 * export function Payments() {
 *   return (
 *     <Chart
 *       data={[
 *         { method: 'Card', share: 62 },
 *         { method: 'Bank', share: 25 },
 *         { method: 'Cash', share: 13 },
 *       ]}
 *     >
 *       <Arc inner={0.6} names="method" value="share" />
 *       <Middle text="62% by card" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Middle = /*#__PURE__*/ asMark(
  ({ text, ...options }: Middle.Props) => Middle_.create(text, options),
)

/**
 * Draws the needle of a gauge. The props are the options of `Needle.create`.
 *
 * @example
 * ```tsx
 * import { Arc, Chart, Needle } from '@wevm/sanguine/react'
 *
 * export function Disk() {
 *   return (
 *     <Chart
 *       data={[
 *         { part: 'Free', size: 70 },
 *         { part: 'Low', size: 30 },
 *       ]}
 *     >
 *       <Arc end={0} inner={0.7} names="part" start={180} value="size" />
 *       <Needle end={0} start={180} value={64} />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Needle = /*#__PURE__*/ asMark(Needle_.create)

/**
 * Fills the space inside a loop, as in a radar. The props are the options of
 * `PolarArea.create`.
 *
 * @example
 * ```tsx
 * import { Axes } from '@wevm/sanguine'
 * import { Chart, PolarArea } from '@wevm/sanguine/react'
 *
 * export function Skills() {
 *   return (
 *     <Chart
 *       axes={Axes.polar()}
 *       data={[
 *         { score: 82, skill: 'Speed' },
 *         { score: 64, skill: 'Power' },
 *         { score: 91, skill: 'Range' },
 *       ]}
 *     >
 *       <PolarArea x="skill" y="score" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const PolarArea = /*#__PURE__*/ asMark(PolarArea_.create)

/**
 * Draws bars around a center, as in a rose. The props are the options of
 * `PolarBar.create`.
 *
 * @example
 * ```tsx
 * import { Axes } from '@wevm/sanguine'
 * import { Chart, PolarBar } from '@wevm/sanguine/react'
 *
 * export function Skills() {
 *   return (
 *     <Chart
 *       axes={Axes.polar()}
 *       data={[
 *         { score: 82, skill: 'Speed' },
 *         { score: 64, skill: 'Power' },
 *         { score: 91, skill: 'Range' },
 *       ]}
 *     >
 *       <PolarBar x="skill" y="score" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const PolarBar = /*#__PURE__*/ asMark(PolarBar_.create)

/**
 * Draws a loop through the values, as in a radar. The props are the options of
 * `PolarLine.create`.
 *
 * @example
 * ```tsx
 * import { Axes } from '@wevm/sanguine'
 * import { Chart, PolarLine } from '@wevm/sanguine/react'
 *
 * export function Skills() {
 *   return (
 *     <Chart
 *       axes={Axes.polar()}
 *       data={[
 *         { score: 82, skill: 'Speed' },
 *         { score: 64, skill: 'Power' },
 *         { score: 91, skill: 'Range' },
 *       ]}
 *     >
 *       <PolarLine x="skill" y="score" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const PolarLine = /*#__PURE__*/ asMark(PolarLine_.create)

/**
 * Draws a line at a value, such as a goal. The props are the options of
 * `Rule.create`.
 *
 * @example
 * ```tsx
 * import { Label } from '@wevm/sanguine'
 * import { Bar, Chart, Rule } from '@wevm/sanguine/react'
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
 *       <Rule label={Label.note('Goal')} y={40000} />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Rule = /*#__PURE__*/ asMark(Rule_.create)

/**
 * Draws a tree as rings around a center. The props are the options of
 * `Sunburst.create`.
 *
 * @example
 * ```tsx
 * import { Label } from '@wevm/sanguine'
 * import { Chart, Sunburst } from '@wevm/sanguine/react'
 *
 * export function Packages() {
 *   return (
 *     <Chart>
 *       <Sunburst
 *         data={{
 *           children: [
 *             { name: 'dom', value: 130 },
 *             { name: 'router', value: 60 },
 *           ],
 *           name: 'app',
 *         }}
 *         label={Label.sunburst()}
 *       />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Sunburst = /*#__PURE__*/ asMark(Sunburst_.create)

/**
 * Draws a tree as boxes inside each other. The props are the options of
 * `Treemap.create`.
 *
 * @example
 * ```tsx
 * import { Label } from '@wevm/sanguine'
 * import { Chart, Treemap } from '@wevm/sanguine/react'
 *
 * export function Packages() {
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
 *         label={Label.treemap()}
 *       />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Treemap = /*#__PURE__*/ asMark(Treemap_.create)

/**
 * Writes words at the places of the data. The props are the options of
 * `Words.create`.
 *
 * @example
 * ```tsx
 * import { Chart, Line, Words } from '@wevm/sanguine/react'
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
 *       <Words text={{ value: 'Launch' }} x={{ value: 'Tue' }} y="visits" />
 *     </Chart>
 *   )
 * }
 * ```
 */
export const Words = /*#__PURE__*/ asMark(Words_.create)
