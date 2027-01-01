/** @module Reads marks and parts from the children of a chart. */
import * as React from 'react'
import type * as Chart from '../Chart.js'
import type * as Mark from '../Mark.js'

/** The props of any component. */
type Props = { readonly [key: string]: unknown }

/**
 * A component that stands for a part of a chart. It draws nothing by itself.
 */
export type Stand<props> = ((props: props) => null) & {
  /** Draws elements that the part needs on top of the chart. */
  readonly layer?: React.ComponentType | undefined
  /** Makes the mark that the component stands for. */
  readonly mark?: ((props: props) => Mark.Mark) | undefined
  /** Makes the part that the component stands for. */
  readonly part?: ((props: props) => Chart.Part) | undefined
}

/** A part of the children, before the chart starts it. */
export type Found = {
  /** Makes the part. */
  readonly make: (props: Props) => Chart.Part
  /** The options of the part. */
  readonly props: Props
}

/** What the children of a chart hold. */
export type Children = {
  /** The elements on top of the chart. */
  readonly layers: readonly React.ReactNode[]
  /** The components that stand for a mark. */
  readonly marks: readonly React.ReactElement<Props>[]
  /** The parts in their order. */
  readonly parts: readonly Found[]
}

/**
 * Makes a component from the function of a mark.
 *
 * @example
 * ```tsx
 * import { Bar, Look } from '@wevm/sanguine'
 * import { Chart, asMark } from '@wevm/sanguine/react'
 *
 * const RoundBar = asMark((props: { readonly field: string }) =>
 *   Bar.create({
 *     look: Look.create({ radius: 8 }),
 *     x: 'month',
 *     y: props.field,
 *   }),
 * )
 *
 * export function Revenue() {
 *   return (
 *     <Chart
 *       data={[
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ]}
 *     >
 *       <RoundBar field="revenue" />
 *     </Chart>
 *   )
 * }
 * ```
 *
 * @param mark - Makes the mark from the props.
 * @param layer - Draws the elements that the mark needs on top of the chart.
 * @returns A component for the children of `<Chart>`.
 */
export function asMark<props>(
  mark: (props: props) => Mark.Mark,
  layer?: React.ComponentType,
): Stand<props> {
  return Object.assign(() => null, { layer, mark })
}

/**
 * Makes a component from the function of a part.
 *
 * @example
 * ```tsx
 * import { Bar, Chart, asPart } from '@wevm/sanguine/react'
 *
 * const Framed = asPart((props: { readonly color: string }) => (stage) => {
 *   stage.root.style.outline = `1px solid ${props.color}`
 * })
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
 *       <Framed color="silver" />
 *     </Chart>
 *   )
 * }
 * ```
 *
 * @param part - Makes the part from the props. It runs once for each chart.
 * @returns A component for the children of `<Chart>`.
 */
export function asPart<props>(
  part: (props: props) => Chart.Part,
): Stand<props> {
  return Object.assign(() => null, { part })
}

/**
 * Sorts children into marks, parts, and elements on top. It opens fragments.
 *
 * @internal
 */
export function read(children: React.ReactNode): Children {
  const layers: React.ReactNode[] = []
  const marks: React.ReactElement<Props>[] = []
  const parts: Found[] = []
  const own = new Set<React.ComponentType>()
  const queue = React.Children.toArray(children)
  for (let child = queue.shift(); child !== undefined; child = queue.shift()) {
    const element = child as React.ReactElement<Props>
    const { props, type } = element
    const { layer, mark, part } = (type ?? {}) as Partial<Stand<Props>>
    if (layer) own.add(layer)
    if (type === React.Fragment)
      queue.unshift(
        ...React.Children.toArray(props['children'] as React.ReactNode),
      )
    else if (mark) marks.push(element)
    else if (part) parts.push({ make: part, props })
    else layers.push(child)
  }
  for (const layer of own)
    layers.push(React.createElement(layer, { key: 'layer' }))
  return { layers, marks, parts }
}

/**
 * Returns the marks that children stand for.
 *
 * @internal
 */
export function marksOf(marks: Children['marks']): readonly Mark.Mark[] {
  return marks.flatMap(
    ({ props, type }) => (type as unknown as Stand<Props>).mark?.(props) ?? [],
  )
}

/** Returns whether a value is an object of options, and no list or class. */
function isPlain(value: unknown): value is Props {
  return Object.getPrototypeOf(value ?? '') === Object.prototype
}

/**
 * Returns whether two values are alike. An app writes new elements and new
 * lists in each render. Two functions are alike when they are one, or always
 * with `isLive`.
 *
 * @internal
 */
export function isSame(a: unknown, b: unknown, isLive = false): boolean {
  const pairs: [unknown, unknown][] = [[a, b]]
  for (const [own, other] of pairs) {
    if (Object.is(own, other)) continue
    if (isLive && typeof own === 'function' && typeof other === 'function')
      continue
    // An element also names its owner, and the owner is no part of its look.
    if (React.isValidElement(own) && React.isValidElement(other)) {
      if (own.type !== other.type) return false
      pairs.push([own.props, other.props])
      continue
    }
    const isList = Array.isArray(own) && Array.isArray(other)
    if (!isList && !(isPlain(own) && isPlain(other))) return false
    const [values, others] = [own, other] as [Props, Props]
    const keys = Object.keys(values)
    if (keys.length !== Object.keys(others).length) return false
    for (const key of keys) pairs.push([values[key], others[key]])
  }
  return true
}

/**
 * Returns whether two lists hold the same parts. The functions in their options
 * can be new.
 *
 * @internal
 */
export function areSame(a: readonly Found[], b: readonly Found[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      ({ make, props }, i) =>
        make === b[i]?.make && isSame(props, b[i]?.props, true),
    )
  )
}

/**
 * Returns a value whose functions call the ones of the last render. A part
 * starts once, and an app writes new functions in each render.
 *
 * @internal
 */
export function live(get: () => unknown): unknown {
  const value = get()
  if (typeof value === 'function')
    return (...args: unknown[]) =>
      (get() as (...args: unknown[]) => unknown)(...args)
  if (!isPlain(value) || React.isValidElement(value)) return value
  const entries = Object.keys(value).map((key) => [
    key,
    live(() => (get() as Props)[key]),
  ])
  return Object.fromEntries(entries)
}
