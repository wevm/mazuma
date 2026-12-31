/** @module A chart on a page, as the parts for a reader share it. */
import type { Scene } from './scene.js'

/** A chart on the page. The parts for a reader share it. */
export type Stage = {
  /** The distinct positions on the base axis, in order. The tooltip sets it. */
  positions: readonly number[]
  /** The element of the chart. Its first child is the picture. */
  readonly root: HTMLElement
  scene: Scene
  /**
   * Moves to a position, or away from the chart with -1. It returns the words for a reader. The
   * tooltip sets it, and a part that follows the reader wraps it.
   */
  select?: (index: number) => string
}

/** A part that responds to a reader. It returns a function that runs after each drawing. */
export type Part = (stage: Stage) => () => void
