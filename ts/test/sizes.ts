// The size cases of every part. A new file in `sizes/` joins the test without a change here.

export type Case = {
  /** The largest size with gzip, level 9. It is the size of today with a small margin. */
  readonly budget: number
  readonly code: string
  /** The modules of the bundle that the usual chart with bars does not have. */
  readonly modules: readonly string[]
  readonly name: string
}

/** The modules that draw bars on a page. */
export const base = [
  'internal/dom',
  'internal/entries',
  'internal/header',
  'internal/layout',
  'internal/numbers',
  'internal/scene',
  'internal/text',
  'internal/track',
  'internal/upright',
  'internal/values',
  'marks/bar',
  'mount',
  'scales/band',
  'theme',
]

export declare namespace bundleOf {
  type Options = {
    /** The options of the chart beside its data, its marks, and its parts. */
    readonly chart?: string
    readonly imports?: readonly string[]
    readonly marks?: readonly string[]
    readonly parts?: readonly string[]
  }
}

/** Writes an app with one chart. Without options, it has bars with a tooltip and with keys. */
export function bundleOf(options: bundleOf.Options = {}): string {
  const { chart = '', imports = [], parts = ['tooltip', 'keys'] } = options
  const { marks = ["bar({ x: 'month', y: 'revenue' })"] } = options
  const data =
    "[{ month: 'Jan', revenue: 41200 }, { month: 'Feb', revenue: 38900 }]"
  const kinds = marks.map((mark) => mark.split('(')[0]!)
  const names = new Set(['mount', ...imports, ...parts, ...kinds])
  const calls = parts.map((part) => `${part}()`).join(', ')
  return `import { ${[...names].sort().join(', ')} } from '@wevm/sanguine'
    const marks = [${marks.join(', ')}]
    mount(document.body, { ${chart} data: ${data}, marks, parts: [${calls}] })`
}

const files = import.meta.glob<{ readonly cases: readonly Case[] }>(
  './sizes/*.ts',
  { eager: true },
)

export const cases: readonly Case[] = Object.values(files).flatMap(
  (file) => file.cases,
)
