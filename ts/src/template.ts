/** @module The words of a label from a pattern. */
import type { Entry, Scene } from './internal/types.js'
import type { Words } from './label.js'
import { number } from './number.js'

/**
 * Fills a pattern such as `{name}: {value}` with the values of a label. A name in braces is
 * `category`, `name`, `percent`, `value`, or a column of the data. A format can follow it, as in
 * `{orders:$,.0f}`.
 */
export function template(pattern: string): (words: Words) => string {
  const share = number(',.0%')
  const parts = pattern
    .split(/\{([^}]*)\}/)
    .map((part, i): ((words: Words) => string) => {
      if (i % 2 === 0) return () => part
      const [key = '', ...rest] = part.split(':')
      const own = rest[0] === undefined ? undefined : number(rest.join(':'))
      return (words) => {
        const { category, format, name, places, row, value } = words
        if (key === 'category') return category
        if (key === 'name') return name
        const cell =
          key === 'value'
            ? value
            : key === 'percent'
              ? shareOf(words)
              : row[key]
        if (typeof cell !== 'number') return `${cell ?? ''}`
        if (Number.isNaN(cell)) return ''
        if (own) return own(cell)
        return key === 'percent'
          ? share(cell)
          : format(cell, key === 'value' ? places : undefined)
      }
    })
  return (words) => parts.map((part) => part(words)).join('')
}

/** Returns the share of a value in its stack. Values below zero count with their size. */
function shareOf(words: Words): number {
  const { entry, scene } = words
  if (!entry) return NaN
  if (entry.share !== undefined) return entry.share
  return sharesOf(scene).get(entry) ?? NaN
}

function sharesOf(scene: Scene): ReadonlyMap<Entry, number> {
  const { sources } = scene
  const totals = new Map<string, number>()
  const keys = new Map<Entry, string>()
  for (const [mark, [base, , entries]] of sources.entries()) {
    const names = [...base.slots.keys()]
    const axis = sources.findIndex(([own]) => own === base)
    for (const entry of entries) {
      const {
        at,
        field,
        isRange,
        series,
        slot,
        stack = names[slot!],
        value,
      } = entry
      if (isRange) continue
      const key = `${axis} ${at} ${stack ?? `${mark} ${field} ${series}`}`
      totals.set(key, (totals.get(key) ?? 0) + Math.abs(value))
      keys.set(entry, key)
    }
  }
  return new Map(
    [...keys].map(([entry, key]) => [
      entry,
      entry.value / (totals.get(key) || 1),
    ]),
  )
}
