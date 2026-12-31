/** @module The sizes of a tooltip in the default theme. */
import type { Paint, Scene, Sizes, Type } from './types.js'

type Full = {
  readonly card: { readonly radius: number }
  readonly hover: {
    readonly dim: number
    readonly line: number
    readonly veil: number
  }
  readonly motion: {
    readonly fade: number
    readonly key: number
    readonly pointer: number
  }
  readonly space: { readonly padding: number }
  readonly tooltip: {
    readonly background: Paint
    readonly edge: number
    readonly highlight: Paint
    readonly radius?: number
    readonly shadow: number
  }
  readonly tooltipText: Type
  readonly tooltipTitle: Type
}

const preset: Full = {
  card: { radius: 0 },
  hover: { dim: 0.55, line: 1.5, veil: 0.68 },
  motion: { fade: 0.16, key: 0.1, pointer: 0.2 },
  space: { padding: 20 },
  tooltip: {
    background: ['#ffffff', '#3a3a3c'],
    edge: 0.5,
    highlight: ['#7676801f', '#7676803d'],
    shadow: 1,
  },
  tooltipText: [13, 18],
  tooltipTitle: [13, 18, undefined, { 'font-weight': 600 }],
}

/** Returns the sizes of one kind. An own theme changes a part of them. */
export function sizeOf<kind extends keyof Full & keyof Sizes>(
  scene: Scene,
  kind: kind,
): Full[kind] {
  const {
    theme: { sizes },
  } = scene
  const [usual, own] = [preset[kind], sizes?.[kind]]
  return (
    Array.isArray(usual) ? (own ?? usual) : { ...usual, ...(own as object) }
  ) as Full[kind]
}
