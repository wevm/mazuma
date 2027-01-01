/** @module The key number above the plot, or in the middle of a ring. */
import type * as Scene from './Scene.js'
import type * as Theme from './Theme.js'
import * as Circle from './internal/circle.js'
import { sizesOf } from './internal/frame.js'
import * as Numbers from './internal/numbers.js'
import { entriesOf, runLate } from './internal/scene.js'
import * as Text from './internal/text.js'

/** Adds a line of text above the plot. */
export type Push = (
  text: string | undefined,
  type: Theme.Type,
  fill: Theme.Paint,
) => void

/**
 * Returns a function that adds the key number of a chart, and returns its
 * caption. A chart without a value has no key number.
 */
export type Summary = (
  scene: Scene.Scene,
) => ((push: Push) => string) | undefined

/** The smallest size of a key number in pixels. */
const least = 11

/**
 * Places the key number in the hole of the first pie. A pie with a hole below
 * half of its radius keeps the number above the plot.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Summary } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { fees: 41200, method: 'Card' },
 *     { fees: 18900, method: 'Bank' },
 *   ],
 *   marks: [Marks.arc({ inner: 0.62, names: 'method', value: 'fees' })],
 *   summary: Summary.centered(Summary.total),
 *   title: 'Fees',
 * })
 * ```
 *
 * @param summary - The key number, such as `Summary.total`.
 * @returns A key number for `summary` of a chart.
 */
export function centered(summary: Summary): Summary {
  return (scene) => {
    const { isOpen, total } = scene.disc ?? {}
    const show = summary(scene)
    if (!show || !isOpen) return show
    // An empty ring has no number.
    if (!total) return undefined
    let title: Scene.Shape | undefined
    runLate(scene, () => {
      const { circle, first } = scene.disc ?? {}
      if (!circle || !first) return
      const {
        center: [x, y],
        inner,
      } = first
      const { caption } = sizesOf(scene)
      const lines: Parameters<Push>[] = []
      const limit = inner * 1.7
      const words = show((text, type, fill) =>
        lines.push([text, narrow(type, limit, text), fill]),
      )
      lines.push([caption[4]?.(words) ?? words, caption, scene.theme.quiet])
      const high = lines.reduce((sum, [, [, line]]) => sum + line, 0)
      // A half ring has its flat side at the center, so the words stand on it.
      let top = y - Circle.riseOf(circle) * high - high / 2
      for (const [i, [text = '', type, fill]] of lines.entries()) {
        const [size, line] = type
        const short = Text.fit(text, type, limit)
        const base = top + line / 2 + size * 0.35
        if (short)
          Text.write(scene, short, x, base, type, {
            'text-anchor': 'middle',
            fill,
          })
        // Without space for the number, the title is the strongest text.
        else if (!i && title) title[1]['fill'] = scene.theme.label
        top += line
      }
    })
    return () => {
      title = scene.texts[0]
      return ''
    }
  }
}

/**
 * Shows the average of the positions. A stack counts as one value.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Summary } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'revenue' })],
 *   summary: Summary.average,
 *   title: 'Revenue',
 * })
 * ```
 */
export const average: Summary = /*#__PURE__*/ show('Average', (scene) => {
  const value =
    sum(entriesOf(scene)) / new Set(mainOf(scene).map(({ at }) => at)).size
  // Decimals add nothing to a key number with four digits or more.
  return Math.abs(value) < 1000 ? value : Math.floor(value + 0.5)
})

/**
 * Shows the values at the last position, with its name.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Summary } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'revenue' })],
 *   summary: Summary.last,
 *   title: 'Revenue',
 * })
 * ```
 */
export const last: Summary = /*#__PURE__*/ show(undefined, (scene) => {
  const end = endOf(scene)
  return sum(mainOf(scene).filter((entry) => entry.at === end))
})

/**
 * Shows the sum of all values.
 *
 * @example
 * ```ts
 * import { Chart, Marks, Summary } from 'mazuma'
 *
 * Chart.toSvg({
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Marks.bar({ x: 'month', y: 'revenue' })],
 *   summary: Summary.total,
 *   title: 'Revenue',
 * })
 * ```
 */
export const total: Summary = /*#__PURE__*/ show('Total', (scene) =>
  sum(entriesOf(scene)),
)

function sum(entries: readonly Scene.Entry[]) {
  return entries.reduce((total, entry) => total + entry.value, 0)
}

/** Returns the first mark with a value. */
function firstOf(scene: Scene.Scene) {
  const { sources } = scene
  return sources.find(([, , entries]) => entries[0])
}

/** Returns the values on its base axis. A second one has other positions. */
function mainOf(scene: Scene.Scene) {
  const [main] = firstOf(scene) ?? []
  const sources = scene.sources.filter(([base]) => base === main)
  return entriesOf({ ...scene, sources })
}

/** Returns the last position with a value. */
function endOf(scene: Scene.Scene) {
  return mainOf(scene).reduce((end, { at }) => Math.max(end, at), -Infinity)
}

/** Makes a key number. A chart without a value has none. */
function show(
  caption: string | undefined,
  pick: (scene: Scene.Scene) => number,
): Summary {
  return (scene) => {
    const first = firstOf(scene)
    if (!first) return undefined
    const [base, { format = Numbers.plain }] = first
    return (push) => {
      const { label, sizes } = scene.theme
      const type = sizes?.summary ?? [
        28,
        34,
        Text.semibold,
        { 'font-weight': 700 },
      ]
      const text = format(pick(scene))
      push(type[4]?.(text) ?? text, type, label)
      return caption ?? base.scale.name(base, endOf(scene))
    }
  }
}

/**
 * Returns a type in which a key number fits, in whole pixels. A number that
 * loses its last digits would say something else.
 */
function narrow(type: Theme.Type, limit: number, text = ''): Theme.Type {
  const [size, line, ...rest] = type
  const width = Text.width(text, type)
  if (width <= limit) return type
  const own = Math.max(
    Math.floor((size * limit) / width),
    Math.min(size, least),
  )
  return [own, (line * own) / size, ...rest]
}
