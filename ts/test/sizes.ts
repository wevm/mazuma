// The size cases of every part. A new file in `sizes/` joins the test without a
// change here.

export type Case = {
  /**
   * The largest size with gzip, level 9. It is the size of today with a small
   * margin.
   */
  readonly budget: number
  readonly code: string
  /** The modules of the bundle that the usual chart with bars does not have. */
  readonly modules: readonly string[]
  readonly name: string
}

/** The modules that draw bars on a page. */
export const base = [
  'Bar',
  'Chart',
  'Scale',
  'Theme',
  'internal/card',
  'internal/describe',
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
]

export declare namespace bundleOf {
  type Options = {
    /** The options of the chart beside its data, its marks, and its parts. */
    readonly chart?: string | undefined
    readonly marks?: readonly string[] | undefined
    /** Code after the chart. */
    readonly more?: string | undefined
    readonly parts?: readonly string[] | undefined
    /** What draws the chart. */
    readonly start?: 'hydrate' | 'mount' | undefined
  }
}

/**
 * Writes an app with one chart. Without options, it has bars with a tooltip and
 * with keys.
 */
export function bundleOf(options: bundleOf.Options = {}): string {
  const { chart = '', more = '', start = 'mount' } = options
  const { marks = ["Marks.bar({ x: 'month', y: 'revenue' })"] } = options
  const { parts = ['Parts.tooltip()', 'Parts.keys()'] } = options
  const data =
    "[{ month: 'Jan', revenue: 41200 }, { month: 'Feb', revenue: 38900 }]"
  return withImports(`const marks = [${marks.join(', ')}]
    Chart.${start}(document.body, { ${chart} data: ${data}, marks, parts: [${parts.join(', ')}] })
    ${more}`)
}

/** Adds an import from its own path for each module that some code names. */
export function withImports(code: string): string {
  const names = new Set(code.match(/\b[A-Z]\w+(?=\.[a-z])/g))
  const imports = [...names]
    .sort()
    .map((name) => `import * as ${name} from 'mazuma/${name}'`)
  return `${imports.join('\n')}\n${code}`
}

const files = import.meta.glob<{ readonly cases: readonly Case[] }>(
  './sizes/*.ts',
  { eager: true },
)

export const cases: readonly Case[] = Object.values(files).flatMap(
  (file) => file.cases,
)
