/** @module The key number above the plot. */
import type { Summary } from './chart.js'
import * as Numbers from './internal/numbers.js'
import { type Entry, entriesOf, type Scene } from './internal/scene.js'
import { semibold } from './internal/text.js'

const sum = (entries: readonly Entry[]) =>
  entries.reduce((total, entry) => total + entry.value, 0)

const write = ({ sources: [source] }: Scene, value: number) =>
  (source!.values.format ?? Numbers.plain)(value)

/** Returns the last position with a value. */
const endOf = (scene: Scene) =>
  entriesOf(scene).reduce((end, { at }) => Math.max(end, at), -Infinity)

/** Makes a key number. A chart without a value has none. */
const show =
  (caption: string | undefined, pick: (scene: Scene) => number): Summary =>
  (scene) => {
    const { base } = scene.sources[0]!
    if (!entriesOf(scene)[0]) return undefined
    return (push) => {
      const style = { 'font-weight': 700, fill: scene.theme.label }
      push(write(scene, pick(scene)), 28, 34, style, semibold)
      return caption ?? base.scale.name(base, endOf(scene))
    }
  }

/** Shows the average of the positions. A stack counts as one value. */
export const average: Summary = /* @__PURE__ */ show('Average', (scene) => {
  const all = entriesOf(scene)
  const value = sum(all) / new Set(all.map(({ at }) => at)).size
  // Decimals add nothing to a key number with four digits or more.
  return Math.abs(value) < 1000 ? value : Math.floor(value + 0.5)
})

/** Shows the values at the last position, with its name. */
export const last: Summary = /* @__PURE__ */ show(undefined, (scene) => {
  const end = endOf(scene)
  return sum(entriesOf(scene).filter((entry) => entry.at === end))
})

/** Shows the sum of all values. */
export const total: Summary = /* @__PURE__ */ show('Total', (scene) => sum(entriesOf(scene)))
