// Makes a failing chart smaller for as long as it still fails.

import type { Json } from './values.js'

type Tree = { [key: string]: unknown } | unknown[]

/** Returns every list and object inside a chart. */
function containers(chart: Json): readonly Tree[] {
  const found: Tree[] = [chart as Tree]
  for (const item of found)
    for (const value of Object.values(item))
      if (value && typeof value === 'object') found.push(value as Tree)
  return found
}

/** Returns simpler values for one value. */
function simplify(value: unknown): readonly unknown[] {
  if (typeof value === 'number')
    return [0, 1, Math.round(value), Number(value.toPrecision(2))]
  if (typeof value === 'string') return ['a', value.slice(0, value.length / 2)]
  return []
}

/** Removes half of a long list, single items, and digits. */
export function shrink(chart: Json, isFailing: (chart: Json) => boolean): Json {
  let smallest = chart
  const attempt = (
    change: (item: Tree, tree: readonly Tree[]) => void,
    i: number,
  ): boolean => {
    const trial = structuredClone(smallest)
    const tree = containers(trial)
    if (!tree[i]) return false
    change(tree[i], tree)
    if (JSON.stringify(trial) === JSON.stringify(smallest)) return false
    let fails = false
    try {
      fails = isFailing(trial)
    } catch {}
    if (fails) smallest = trial
    return fails
  }
  for (let hasChanged = true; hasChanged;) {
    hasChanged = false
    for (let i = containers(smallest).length - 1; i >= 0; i--) {
      const item = containers(smallest)[i]
      if (!item) continue
      if (Array.isArray(item))
        for (let size = item.length >> 1; size > 1; size >>= 1)
          for (let at = 0; at < item.length; at += size)
            hasChanged =
              attempt((own) => (own as unknown[]).splice(at, size), i) ||
              hasChanged
      for (const key of Object.keys(item).reverse()) {
        const isGone = attempt((own) => {
          if (Array.isArray(own)) own.splice(Number(key), 1)
          else delete own[key]
        }, i)
        hasChanged ||= isGone
        if (isGone) continue
        for (const value of simplify((item as Json)[key])) {
          // Each step must lead to a shorter text, or the search could run in a
          // circle.
          if (
            JSON.stringify(value).length >=
            JSON.stringify((item as Json)[key]).length
          )
            continue
          if (attempt((own) => Object.assign(own, { [key]: value }), i)) {
            hasChanged = true
            break
          }
        }
      }
    }
  }
  return smallest
}
