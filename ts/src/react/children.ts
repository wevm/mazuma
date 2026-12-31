/** @module Reads marks and parts from the children of a chart. */
import * as React from 'react'
import type { Mark, Part } from '../chart.js'

type Props = { readonly [key: string]: unknown }

/** A component that stands for a part of a chart. It draws nothing by itself. */
export type Stand<props> = ((props: props) => null) & {
  /** Draws elements that the part needs on top of the chart. */
  readonly layer?: React.ComponentType | undefined
  readonly mark?: (props: props) => Mark
  readonly part?: (props: props) => Part
}

/** A part of the children, before the chart starts it. */
export type Found = { readonly make: (props: Props) => Part; readonly props: Props }

/** What the children of a chart hold. */
export type Children = {
  readonly layers: readonly React.ReactNode[]
  readonly marks: readonly React.ReactElement<Props>[]
  readonly parts: readonly Found[]
}

/** Makes a component from the function of a mark, such as `asMark(bar)`. */
export const asMark = <props,>(
  mark: (props: props) => Mark, layer?: React.ComponentType,
): Stand<props> => Object.assign(() => null, { layer, mark })

/** Makes a component from the function of a part, such as `asPart(tooltip)`. */
export const asPart = <props,>(part: (props: props) => Part): Stand<props> =>
  Object.assign(() => null, { part })

/** Sorts children into marks, parts, and elements on top. It opens fragments. */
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
      queue.unshift(...React.Children.toArray(props['children'] as React.ReactNode))
    else if (mark) marks.push(element)
    else if (part) parts.push({ make: part, props })
    else layers.push(child)
  }
  for (const layer of own) layers.push(React.createElement(layer, { key: 'layer' }))
  return { layers, marks, parts }
}

/** Returns the marks that children stand for. */
export const marksOf = (marks: Children['marks']): readonly Mark[] =>
  marks.map(({ props, type }) => (type as unknown as Stand<Props>).mark!(props))

const isPlain = (value: unknown): value is Props =>
  Object.getPrototypeOf(value ?? '') === Object.prototype

/**
 * Returns whether two values are alike. An app writes new elements and new lists in each render.
 * Two functions are alike when they are one, or always with `isLive`.
 */
export function isSame(a: unknown, b: unknown, isLive = false): boolean {
  if (Object.is(a, b)) return true
  if (typeof a === 'function' && typeof b === 'function') return isLive
  // An element also names its owner, and the owner is no part of its look.
  if (React.isValidElement(a) && React.isValidElement(b))
    return a.type === b.type && isSame(a.props, b.props, isLive)
  const isList = Array.isArray(a) && Array.isArray(b)
  if (!isList && !(isPlain(a) && isPlain(b))) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length &&
    keys.every((key) => isSame((a as Props)[key], (b as Props)[key], isLive))
}

/**
 * Returns a value whose functions call the ones of the last render. A part starts once, and an app
 * writes new functions in each render.
 */
export function live(get: () => unknown): unknown {
  const value = get()
  if (typeof value === 'function')
    return (...args: unknown[]) => (get() as (...args: unknown[]) => unknown)(...args)
  if (!isPlain(value) || React.isValidElement(value)) return value
  const entries = Object.keys(value).map((key) => [key, live(() => (get() as Props)[key])])
  return Object.fromEntries(entries)
}
