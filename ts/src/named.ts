/** @module Colors that stay with their names. */
import { symbolOf } from './internal/symbol.js'
import type { Legend } from './internal/types.js'
import { tint } from './tint.js'

/**
 * Gives each series the color of its place in a list of names. A new name takes the first place
 * that no name of the chart has. Two charts with one list then agree. `next` shows the names, as in
 * `legend: named(['Card', 'Bank'], legend())`.
 */
export function named(names: readonly string[], next: Legend = tint): Legend {
  return (scene) => {
    const {
      names: keys,
      series,
      theme: { series: palette },
    } = scene
    const order = [...new Set(names)]
    const taken = new Set<number>()
    for (const own of series) {
      const place = order.indexOf(own.name)
      // Two series can have one name, and the second one takes a free place.
      if (place < 0 || taken.has(place)) continue
      own.hue = place
      taken.add(place)
    }
    let free = 0
    for (const own of series) {
      if (own.hue !== undefined) continue
      while (taken.has(free)) free++
      own.hue = free
      taken.add(free)
    }
    for (const own of series) if (own.symbol) own.symbol = symbolOf(own.hue!)
    for (const [i, key] of [...keys.keys()].entries()) {
      // The key of a color that the author fixed starts with the color.
      if (!key.startsWith('#'))
        series[i]!.fill = palette[series[i]!.hue! % palette.length]!
    }
    return next(scene)
  }
}
