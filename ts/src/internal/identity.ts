/** @module Names the shapes of a scene, so that two drawings of a chart can pair them. */
import type { Paint, Scene } from './types.js'

/**
 * Returns a name for each shape, in their order. A bar has the name of its series and of its
 * position, and a text has its words. Two drawings of one chart name the same thing alike, also
 * when the data has moved it.
 */
export function namesOf(scene: Scene): readonly string[] {
  const { series, shapes, sources } = scene
  const names = new Map<number, string>()
  for (const [mark, [base, , entries]] of sources.entries())
    for (const { at, field, series: own, shape } of entries)
      if (shape)
        names.set(shape - 1, `${mark} ${field} ${series[own]!.name} ${base.scale.name(base, at)}`)

  const counts = new Map<string, number>()
  return shapes.map(([name, attributes, content], i) => {
    const { fill, stroke } = attributes
    const paint = (typeof stroke === 'object' ? stroke : fill) as Paint | undefined
    const own = names.get(i) ?? `${name} ${typeof content === 'string' ? content : paint}`
    // Shapes with one name differ by their order.
    const count = counts.get(own) ?? 0
    counts.set(own, count + 1)
    return `${own} ${count}`
  })
}
