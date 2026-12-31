/** @module The key number above the plot. */
import * as Numbers from './internal/numbers.js'
import { entriesOf } from './internal/scene.js'
import { semibold } from './internal/text.js'
import type { Entry, Scene, Summary } from './internal/types.js'

const sum = (entries: readonly Entry[]) =>
  entries.reduce((total, entry) => total + entry.value, 0)

/** Returns the first mark with a value. */
const firstOf = ({ sources }: Scene) =>
  sources.find(([, , entries]) => entries[0])

/** Returns the values on its base axis. A second one has other positions. */
const mainOf = (scene: Scene) => {
  const first = firstOf(scene)
  return entriesOf({
    ...scene,
    sources: scene.sources.filter(([base]) => base === first![0]),
  })
}

/** Returns the last position with a value. */
const endOf = (scene: Scene) =>
  mainOf(scene).reduce((end, { at }) => Math.max(end, at), -Infinity)

/** Makes a key number. A chart without a value has none. */
const show =
  (caption: string | undefined, pick: (scene: Scene) => number): Summary =>
  (scene) => {
    const first = firstOf(scene)
    if (!first) return undefined
    const [base, { format = Numbers.plain }] = first
    return (push) => {
      const { label, sizes } = scene.theme
      const type = sizes?.summary ?? [28, 34, semibold, { 'font-weight': 700 }]
      const text = format(pick(scene))
      push(type[4]?.(text) ?? text, type, label)
      return caption ?? base.scale.name(base, endOf(scene))
    }
  }

/** Shows the average of the positions. A stack counts as one value. */
export const average: Summary = /* @__PURE__ */ show('Average', (scene) => {
  const value =
    sum(entriesOf(scene)) / new Set(mainOf(scene).map(({ at }) => at)).size
  // Decimals add nothing to a key number with four digits or more.
  return Math.abs(value) < 1000 ? value : Math.floor(value + 0.5)
})

/** Shows the values at the last position, with its name. */
export const last: Summary = /* @__PURE__ */ show(undefined, (scene) => {
  const end = endOf(scene)
  return sum(mainOf(scene).filter((entry) => entry.at === end))
})

/** Shows the sum of all values. */
export const total: Summary = /* @__PURE__ */ show('Total', (scene) =>
  sum(entriesOf(scene)),
)
