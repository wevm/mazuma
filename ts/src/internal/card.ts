/** @module The card behind a chart. */
import type * as Scene from '../Scene.js'

/**
 * Draws the usual card. It is the frame of a chart without marks, because each
 * mark brings one of its own. It then decides the height too.
 */
export function drawCard(scene: Scene.Scene): () => void {
  const { shapes, theme, width } = scene
  scene.height ??= width * 0.6
  shapes.push([
    'rect',
    {
      x: 0,
      y: 0,
      width,
      height: scene.height,
      rx: 0,
      fill: theme.background,
    },
  ])
  return () => {}
}
