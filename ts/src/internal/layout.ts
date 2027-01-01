/** @module Turns a chart into a scene. */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import * as Theme from '../Theme.js'
import * as Numbers from './numbers.js'
import { entriesOf } from './scene.js'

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
  for (const draw of [scene.frame(scene, chart), ...drawings]) draw()
  scene.settle?.()
  scene.shapes.push(...scene.texts)
  return scene
}

/** Returns one sentence that says what the chart holds. */
function describe(scene: Scene.Scene): string {
  const { kind, series, sources, title } = scene
  const subject = title ? title + ', ' + kind!.toLowerCase() : kind
  const all = entriesOf(scene)
  if (!all[0]) return `${subject} ${scene.items ?? 'without data'}`
  const [base, { format = Numbers.plain }] = sources.find(
    ([, , entries]) => entries[0],
  )!
  const sorted = all.map((entry) => entry.value).sort((a, b) => a - b)
  const nameOf = (entry: Scene.Entry) => base.scale.name(base, entry.at)
  return (
    `${subject} with ${series.length} series, ` +
    `${nameOf(all[0])} to ${nameOf(all.at(-1)!)}, ` +
    `values from ${format(sorted[0]!)} to ${format(sorted.at(-1)!)}`
  )
}
