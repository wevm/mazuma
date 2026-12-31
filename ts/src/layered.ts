/** @module The order of the marks from the back to the front. */
import type { Mark } from './chart.js'

/**
 * Draws marks in the order of their layers, and reads them in the order of the list. The first mark
 * then keeps the first color, also when it lies above the others.
 */
export function layered(...layers: readonly layered.Layer[]): Mark {
  return (scene) => {
    const drawings = layers.map(({ layer = 0, mark }) => ({
      draw: mark(scene),
      layer,
    }))
    drawings.sort((a, b) => a.layer - b.layer)
    return () => {
      for (const { draw } of drawings) draw()
    }
  }
}

export declare namespace layered {
  type Layer = {
    /** A mark with a larger number lies above the others. @default 0 */
    readonly layer?: number | undefined
    readonly mark: Mark
  }
}
