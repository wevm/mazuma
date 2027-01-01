/** @module Turns a chart into a scene. */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import * as Theme from '../Theme.js'
import { drawCard } from './card.js'
import { describe } from './describe.js'

/** Places every part of a chart. */
export function place(chart: Chart.Chart, width: number): Scene.Scene {
  const { axes, marks, theme = Theme.preset } = chart
  const scene = {
    // A theme and the function `Axes.create` can bring a frame. Without one,
    // the first mark does.
    ...theme,
    ...axes,
    ...chart,
    below: 0,
    chart,
    hang: 0,
    lasts: new Map(),
    names: new Map(),
    plot: [0, 0, 0, 0],
    series: [],
    shapes: [],
    sources: [],
    texts: [],
    theme,
    tracks: {},
    width,
  } as unknown as Scene.Scene
  const drawings = marks.map((mark) => mark(scene))
  for (const track of Object.values(scene.tracks)) track.scale.fit(track, scene)
  scene.title = describe(scene)
  scene.frame ??= drawCard
  scene.frame(scene, chart)?.()
  for (const draw of drawings) draw()
  scene.settle?.()
  scene.shapes.push(...scene.texts)
  return scene
}
