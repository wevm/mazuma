/**
 * Replaces the paint or the shape of marks with the results of functions. The core draws the chart
 * first, so it never runs code of an application.
 * @module
 */
import type { Chart, Color, Drawn, Node, Row, Style } from '../chart.js'
import * as Errors from '../errors.js'
import type { Item } from '../scene.js'
import type * as Core from './core.js'

/** The functions of one mark. */
export type Painter = {
  readonly shape?: ((drawn: Drawn) => unknown) | undefined
  readonly style?: ((drawn: Drawn) => Style | undefined) | undefined
}

export type Painters = readonly (Painter | undefined)[]

/** A mark in the picture. `place` counts the elements of the picture. */
export type Slot = {
  readonly drawn: Drawn
  /** The element of the mark, when `place` does not lead to it. */
  readonly element?: Element | undefined
  readonly mark: number
  readonly place: number
}

/** One entry of the output `marks`. `src/abi/scene.blood` writes it. */
type Entry = {
  readonly color: readonly [light: string, dark: string]
  readonly item: Item
  readonly mark: number
  readonly name?: string
  readonly place: number
}

const isFunction = (value: unknown) => typeof value === 'function'

/**
 * Writes a chart for a host that runs no functions. The core then refuses each of them. A picture
 * does not move, so it needs no function for motion.
 */
export const encode = (chart: Chart) =>
  JSON.stringify(chart, (key, value) =>
    isFunction(value) ? (key === 'motion' ? undefined : true) : value,
  )

/** Separates the functions of a chart from its JSON. */
export function split(chart: Chart): { readonly json: string; readonly painters?: Painters } {
  const painters = chart.marks.map((mark) => {
    if (mark.type === 'text') return
    const { motion, shape, style } = mark
    return [motion, shape, style].some(isFunction) ? ({ shape, style } as Painter) : undefined
  })
  if (!painters.some(Boolean)) return { json: encode(chart) }
  const marks = chart.marks.map((mark, i) => {
    const { shape = undefined, style = undefined } = painters[i] ?? {}
    return { ...mark, ...(shape && { shape: undefined }), ...(style && { style: undefined }) }
  })
  return { json: encode({ ...chart, marks } as Chart), painters }
}

/** Returns the data in the order in which the core counts the items of one type. */
function listRows(data: NonNullable<Chart['data']>, type: string, item: string): readonly Row[] {
  if ('links' in data && 'nodes' in data)
    return (item === 'link' ? data.links : data.nodes) as readonly Row[]
  // Rows alone describe the links of a flow, and its nodes have none.
  if (type === 'flow' && item === 'node') return []
  if (type !== 'tree') return data as readonly Row[]
  // A list of nodes has a root without a name.
  const all: Node[] = []
  const rest = [Array.isArray(data) ? { children: data } : data] as Node[]
  for (let node = rest.pop(); node; node = rest.pop()) {
    all.push(node)
    rest.push(...[...(node.children ?? [])].reverse())
  }
  return all as unknown as readonly Row[]
}

/** Reads the marks that a function can replace. */
export function read(chart: Chart, painters: Painters, output: string): readonly Slot[] {
  const entries = (JSON.parse(output) as readonly Entry[]).filter((entry) => painters[entry.mark])
  return entries.map(({ color, item, mark, name, place }) => {
    const own = chart.marks[mark]
    const data = (own && 'data' in own && own.data) || chart.data || []
    const datum = 'row' in item ? listRows(data, own?.type ?? '', item.type)[item.row] : undefined
    return { drawn: { ...item, colors: color, datum, name } as Drawn, mark, place }
  })
}

/** The keys of a style with their names in CSS. */
const properties = {
  dash: 'stroke-dasharray',
  fill: 'fill',
  fill_opacity: 'fill-opacity',
  opacity: 'opacity',
  stroke: 'stroke',
  stroke_width: 'stroke-width',
} as const satisfies Record<keyof Style, string>

/** Writes a value for CSS. A character that ends a declaration would add another one. */
function toCss(value: Color | number | readonly number[], isDark: boolean, path: string): string {
  const isPair = Array.isArray(value) && typeof value[0] === 'string'
  const one = isPair ? value[isDark ? 1 : 0] : Array.isArray(value) ? value.join(' ') : value
  if (!/[;:{}<>\\]/.test(String(one))) return String(one)
  throw new Errors.ChartError({ message: `'${one}' is not a color or a number`, path })
}

/** Returns the attributes for a style. A pair of colors also adds a rule to `rules`. */
function toAttributes(options: {
  readonly appearance: string
  readonly path: string
  readonly rules: string[]
  readonly style: Style
}): string {
  const { appearance, path, rules, style } = options
  const names = (Object.keys(properties) as (keyof Style)[]).filter(
    (name) => style[name] !== undefined,
  )
  const write = (isDark: boolean, end = '') =>
    names.map((name) => `${properties[name]}:${toCss(style[name]!, isDark, path)}${end}`).join(';')
  const own = write(appearance === 'dark')
  const dark = write(true)
  const attributes = own ? ` style="${escape(own)}"` : ''
  if (appearance !== 'auto' || dark === own) return attributes
  // Charts share a page, so the name of a rule comes from its content.
  const name = hash(dark)
  rules.push(` [data-sg="${name}"] { ${write(true, ' !important')} }`)
  return `${attributes} data-sg="${name}"`
}

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;')

/** Returns the FNV-1a hash of a text. */
function hash(text: string): string {
  let total = 0x811c9dc5
  for (const byte of new TextEncoder().encode(text)) total = Math.imul(total ^ byte, 0x01000193)
  return (total >>> 0).toString(16)
}

export declare namespace apply {
  type Options = {
    readonly appearance: Core.draw.Options['appearance']
    readonly painters: Painters
    readonly slots: readonly Slot[]
    /** The picture, or the HTML with it. */
    readonly text: string
    /** Turns the result of `shape` into SVG. */
    readonly toText?: ((value: unknown, slot: Slot) => string) | undefined
  }
  type ErrorType = Errors.ChartError
}

/** Writes the results of the functions into a picture. The core writes one line for each shape. */
export function apply(options: apply.Options): string {
  const { appearance = 'auto', painters, slots, text, toText = readText } = options
  const lines = text.split('\n')
  const rules: string[] = []
  for (const slot of slots) {
    const { drawn, mark, place } = slot
    const painter = painters[mark]!
    const style = painter.style?.(drawn) ?? {}
    const value = painter.shape?.(drawn) ?? undefined
    const path = `marks[${mark}].style`
    if (value === undefined) {
      const attributes = toAttributes({ appearance, path, rules, style })
      const line = lines[place + 1] ?? ''
      lines[place + 1] = line.replace(/<(circle|line|path|rect)(?= )/, (tag) => tag + attributes)
      continue
    }
    const attributes = toAttributes({
      appearance,
      path,
      rules,
      style: { fill: drawn.colors, ...style },
    })
    // The client moves its points along the outline of a line.
    const outline = drawn.type === 'path' ? ` d="${drawn.d}"` : ''
    const content = toText(value, slot).replaceAll('\n', ' ')
    lines[place + 1] = `<g${outline}${attributes}>${content}</g>`
  }
  const at = lines.findIndex((line) => line.startsWith('<style>@media'))
  const added = [...new Set(rules)].join('')
  if (added) lines[at] = lines[at]!.replace(/ }<\/style>$/, () => `${added} }</style>`)
  return lines.join('\n')
}

function readText(value: unknown, { mark }: Slot): string {
  if (typeof value === 'string') return value
  throw new Errors.ChartError({ message: 'expected SVG as text', path: `marks[${mark}].shape` })
}
