/** @module Reads marks and parts from the children of a chart. */
import * as React from 'react'
import type * as Chart from '../Chart.js'
import type * as Mark from '../Mark.js'

type Props = { readonly [key: string]: unknown }

/**
 * A component that stands for a part of a chart. It draws nothing by itself.
 */
export type Stand<props> = ((props: props) => null) & {
  /** Draws elements that the part needs on top of the chart. */
  readonly layer?: React.ComponentType | undefined
  readonly mark?: ((props: props) => Mark.Mark) | undefined
  readonly part?: ((props: props) => Chart.Part) | undefined
}

/** A part of the children, before the chart starts it. */
export type Found = {
  readonly make: (props: Props) => Chart.Part
  readonly props: Props
}

/** What the children of a chart hold. */
export type Children = {
  readonly layers: readonly React.ReactNode[]
  readonly marks: readonly React.ReactElement<Props>[]
  readonly parts: readonly Found[]
}

/**
 * Makes a component from the function of a mark, such as `asMark(Bar.create)`.
 */
export function asMark<props>(
  mark: (props: props) => Mark.Mark,
  layer?: React.ComponentType,
): Stand<props> {
  return Object.assign(() => null, { layer, mark })
}

/**
 * Makes a component from the function of a part, such as
 * `asPart(Tooltip.create)`.
 */
export function asPart<props>(
  part: (props: props) => Chart.Part,
): Stand<props> {
  return Object.assign(() => null, { part })
}

/**
 * Sorts children into marks, parts, and elements on top. It opens fragments.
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

/** Returns the marks that children stand for. */
export function marksOf(marks: Children['marks']): readonly Mark.Mark[] {
  return marks.map(({ props, type }) =>
    (type as unknown as Stand<Props>).mark!(props),
  )
}

function isPlain(value: unknown): value is Props {
  return Object.getPrototypeOf(value ?? '') === Object.prototype
}

/**
 * Returns whether two values are alike. An app writes new elements and new
 * lists in each render. Two functions are alike when they are one, or always
 * with `isLive`.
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
 */
export function areSame(a: readonly Found[], b: readonly Found[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      ({ make, props }, i) =>
        make === b[i]!.make && isSame(props, b[i]!.props, true),
    )
  )
}

/**
 * Returns a value whose functions call the ones of the last render. A part
 * starts once, and an app writes new functions in each render.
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
