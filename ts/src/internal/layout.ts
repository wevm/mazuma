/** @module Turns a chart into a scene. */
import type { Chart } from '../chart.js'
import * as Theme from '../theme.js'
import * as Numbers from './numbers.js'
import { entriesOf } from './scene.js'
import type { Entry, Scene } from './types.js'
import { upright } from './upright.js'

/** Places every part of a chart. */
export function place(chart: Chart, width: number): Scene {
  const { axes, marks, theme = Theme.preset } = chart
  const scene = {
    frame: upright,
    // A theme and the function `axes` can bring another frame.
    ...theme,
    ...axes,
    ...chart,
    below: 0,
    hang: 0,
    items: 'without data',
    lasts: new Map(),
    names: new Map(),
    series: [],
    shapes: [],
    sources: [],
    texts: [],
    theme,
    tracks: {},
    width,
  } as unknown as Scene
  const drawings = marks.map((mark) => mark(scene))
  for (const track of Object.values(scene.tracks)) track.scale.fit(track, scene)
  scene.title = describe(scene, chart.title)
  const drawAxes = scene.frame(scene, chart)
  for (const draw of [drawAxes, ...drawings]) draw()
  scene.settle?.()
  scene.shapes.push(...scene.texts)
  return scene
}

/** Returns one sentence that says what the chart holds. */
function describe(scene: Scene, title?: string): string {
  const { kind, series, sources: [source] } = scene
  const subject = title ? `${title}, ${kind!.toLowerCase()}` : kind
  const all = entriesOf(scene)
  if (!all[0]) return `${subject} ${scene.items}`
  const [base, { format = Numbers.plain }] = source!
  const sorted = all.map((entry) => entry.value).sort((a, b) => a - b)
  const nameOf = ({ at }: Entry) => base.scale.name(base, at)
  const join = <item>(items: readonly item[], write: (item: item) => string) =>
    `${write(items[0]!)} to ${write(items.at(-1)!)}`
  return (
    `${subject} with ${series.length} series, ${join(all, nameOf)}, ` +
    `values from ${join(sorted, format)}`
  )
}
