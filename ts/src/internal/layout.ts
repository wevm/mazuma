/** @module Turns a chart into a scene. */
import type { Chart, Push } from '../chart.js'
import * as Theme from '../theme.js'
import { pad } from './axis.js'
import * as Numbers from './numbers.js'
import { entriesOf, type Entry, type Scene } from './scene.js'
import * as Text from './text.js'
import { upright } from './upright.js'

/** Places every part of a chart. */
export function layout(chart: Chart, width: number): Scene {
  const { legend, marks, theme = Theme.preset, title } = chart
  const scene = {
    ...chart,
    below: pad,
    late: [],
    names: new Map(),
    room: [0, 0, 0],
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
  scene.title = describe(scene, title)
  const top = placeHeader(scene, chart)
  legend?.(scene)
  const drawAxes = (scene.direction ?? upright)(scene, top)
  for (const draw of [drawAxes, ...drawings, ...scene.late]) draw()
  scene.shapes.unshift([
    'rect',
    { x: 0, y: 0, width, height: scene.height, rx: 0, fill: theme.background },
  ])
  scene.shapes.push(...scene.texts)
  return scene
}

/** Returns one sentence that says what the chart holds. */
function describe(scene: Scene, title?: string): string {
  const { kind, series, sources: [source] } = scene
  const subject = title ? `${title}, ${kind!.toLowerCase()}` : kind
  const all = entriesOf(scene)
  if (!all[0]) return `${subject} chart without data`
  const { base, values: { format = Numbers.plain } } = source!
  const sorted = all.map((entry) => entry.value).sort((a, b) => a - b)
  const nameOf = ({ at }: Entry) => base.scale.name(base, at)
  const names = `${series.length} series, ${nameOf(all[0])} to ${nameOf(all.at(-1)!)}`
  const values = `values from ${format(sorted[0]!)} to ${format(sorted.at(-1)!)}`
  return `${subject} chart with ${names}, ${values}`
}

/** Places the title, the key number, and its caption. It returns the space that they use. */
function placeHeader(scene: Scene, { subtitle, summary, title }: Chart): number {
  const { theme, width } = scene
  let y = pad
  const push: Push = (text, size, line, style, widths) => {
    if (!text) return
    const words = Text.fit(text, size, width - pad * 2, widths)
    Text.write(scene, words, pad, y + line / 2 + size * 0.35, size, style)
    y += line
  }
  const show = summary?.(scene)
  push(title, 17, 22, { fill: show ? theme.quiet : theme.label })
  const caption = show?.(push)
  push(subtitle || caption, 13, 18, { fill: theme.quiet })
  return y > pad ? y + 22 : y
}
