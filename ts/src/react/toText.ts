/**
 * Writes React elements as SVG for a server. React has no renderer that works
 * inside another one.
 * @module
 */
import type * as React from 'react'

// These names keep their capitals in SVG. The others have hyphens, such as
// `stroke-width`.
const kept = new Set(
  [
    'clipPathUnits gradientTransform gradientUnits lengthAdjust markerHeight markerUnits',
    'markerWidth pathLength patternContentUnits patternTransform patternUnits',
    'preserveAspectRatio refX refY startOffset textLength viewBox',
  ].flatMap((names) => names.split(' ')),
)

/** Writes the letters of a text that have a meaning in SVG in another way. */
function escape(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('"', '&quot;')
}

/** Writes the name of a property in CSS. An own property keeps its letters. */
function hyphenate(name: string): string {
  return name.startsWith('--')
    ? name
    : name.replaceAll(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

/** Returns the name that an attribute of React has in SVG. */
function nameOf(name: string): string {
  if (name === 'className') return 'class'
  return kept.has(name) ? name : hyphenate(name)
}

type Props = { readonly [name: string]: unknown }

function writeProps(props: Props): string {
  const parts = Object.entries(props).map(([name, value]) => {
    if (/^(children|dangerouslySetInnerHTML|key|ref)$/.test(name)) return ''
    if (value === undefined || value === null || value === false) return ''
    if (typeof value === 'function') return ''
    if (name === 'style') {
      const rules = Object.entries(value as object).filter(
        ([, rule]) => rule != null,
      )
      const text = rules
        .map(([key, rule]) => `${hyphenate(key)}:${rule}`)
        .join(';')
      return ` style="${escape(text)}"`
    }
    return ` ${nameOf(name)}="${value === true ? '' : escape(String(value))}"`
  })
  return parts.join('')
}

/**
 * Returns what a component renders. It runs inside the render of the chart, so
 * hooks work.
 */
function open(type: unknown, props: Props): React.ReactNode {
  // `memo` holds a component, and `forwardRef` holds a function with a second
  // argument.
  let inner = type as { readonly render?: unknown; readonly type?: unknown }
  while (typeof inner === 'object' && inner.type)
    inner = inner.type as typeof inner
  if (typeof inner === 'function')
    return (inner as (props: Props) => React.ReactNode)(props)
  if (typeof inner === 'object' && typeof inner.render === 'function')
    return inner.render(props, null)
  return props['children'] as React.ReactNode
}

/**
 * Writes a node and everything inside it.
 *
 * @internal
 */
export function toText(node: React.ReactNode): string {
  const parts: string[] = []
  // The next node is the last one. A function in the list writes text without
  // an escape.
  const rest: (React.ReactNode | (() => string))[] = [node]
  while (rest.length > 0) {
    const next = rest.pop()
    if (typeof next === 'function') parts.push(next())
    else if (typeof next === 'string' || typeof next === 'number')
      parts.push(escape(String(next)))
    else if (typeof next !== 'object' || next === null) continue
    else if (Symbol.iterator in next) rest.push(...[...next].reverse())
    else {
      const { props, type } = next as React.ReactElement<Props>
      if (typeof type !== 'string') {
        rest.push(open(type, props))
        continue
      }
      parts.push(`<${type}${writeProps(props)}>`)
      const inner = props['dangerouslySetInnerHTML'] as
        | { readonly __html: string }
        | undefined
      const content = inner
        ? () => inner.__html
        : (props['children'] as React.ReactNode)
      rest.push(() => `</${type}>`, content)
    }
  }
  return parts.join('')
}
