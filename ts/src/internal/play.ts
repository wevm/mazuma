/**
 * @module Draws the frames of a gesture. The marks read their rows once, and
 * each frame draws the same values on other axes.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import * as Curve from '../Curve.js'
import type * as Scene from '../Scene.js'
import { gapOf, positionsOf } from './scene.js'
import { px } from './track.js'

/** What the frames of one chart share. */
export type Kept = {
  /**
   * The parts of the scene that a frame changes, with their values before it.
   */
  before?: readonly (readonly [part: object, copy: object])[] | undefined
  /** The chart of the application. */
  chart?: Chart.Chart | undefined
  draws?: readonly (() => void)[] | undefined
  scene?: Scene.Scene | undefined
  /** The sentence that says what the chart holds. */
  title?: string | undefined
}

/**
 * Takes the place of a frame. `next` places the axes of a scene that already
 * has its values. The scene of the page then has the shapes of that one.
 */
export function play(
  kept: Kept,
  scene: Scene.Scene,
  chart: Chart.Chart,
  next: (scene: Scene.Scene) => () => void,
): () => void {
  if (kept.scene?.width !== scene.width) read(kept, scene, chart)
  const { before = [], draws = [], scene: own = scene } = kept
  for (const [part, copy] of before) {
    for (const key of Object.keys(part))
      if (!(key in copy)) delete part[key as keyof typeof part]
    Object.assign(part, copy)
  }
  // A mark can add its values while it draws, and the next frame starts without
  // them.
  Object.assign(own, {
    shapes: scene.shapes,
    sources: [...own.sources],
    texts: scene.texts,
  })
  const draw = next(own)
  return () => {
    for (const step of [draw, ...draws]) step()
    Object.assign(scene, own)
  }
}

/**
 * Returns the points of the runs that change their picture, and `last` for the
 * mark at the end. In a dense line, no reader sees the curve between two
 * points. The parts of a stack need each point.
 */
export function thin(
  source: Scene.Source,
  runs: Scene.Runs,
  last: Scene.Runs,
  curve: Curve.Curve,
): Scene.Shown {
  const [base] = source
  const [from, to] = base.range
  const most = Math.abs(to - from) * 4
  const isDense = runs.some((run) => run.length > most && !run[0]?.stack)
  const kept = isDense ? runs.map((run) => thinOne(run, base)) : runs
  return [kept, [...kept, ...last], isDense ? Curve.straight : curve]
}

/** Lets the marks read the rows, and remembers the scene as they leave it. */
function read(kept: Kept, scene: Scene.Scene, chart: Chart.Chart): void {
  const own: Scene.Scene = {
    ...scene,
    lasts: new Map(),
    marks: chart.marks,
    names: new Map(),
    series: [],
    sources: [],
    title: kept.title ?? '',
    tracks: {},
  }
  kept.scene = own
  kept.draws = chart.marks.map((mark) => mark(own))
  for (const source of own.sources) {
    const runs = source.runsOf?.()
    if (runs) source.runsOf = () => runs
  }
  const tracks = Object.values(own.tracks)
  for (const track of tracks) {
    track.scale.fit(track, own)
    track.few = fewOf(own, track)
  }
  kept.before = [own, ...tracks, ...own.sources].map((part) => [
    part,
    { ...part },
  ])
}

/**
 * Returns the positions that decide the ticks of an axis: two neighbors, and
 * one with decimals.
 */
function fewOf(scene: Scene.Scene, track: Axis.Track): readonly number[] {
  const all = positionsOf(scene, track)
  const gap = gapOf(all)
  const next = all.findIndex((at, i) => at - (all[i - 1] ?? at) === gap)
  return [
    ...all.slice(Math.max(next - 1, 0), next + 1),
    ...all.filter((at) => at % 1).slice(0, 1),
  ]
}

/**
 * Returns the first, the lowest, the highest, and the last point in each column
 * of a pixel. See Jugel et al., "M4: A Visualization-Oriented Time Series Data
 * Aggregation", 2014.
 */
function thinOne(
  run: readonly Scene.Entry[],
  base: Axis.Track,
): readonly Scene.Entry[] {
  const [first] = run
  const last = run.at(-1)
  if (!first || !last) return run
  const kept = new Set<Scene.Entry>()
  let column: number | undefined
  let [low, high] = [first, first]
  let isRising = true
  const keepEnds = () => {
    for (const end of isRising ? [low, high] : [high, low]) kept.add(end)
  }
  for (const [i, entry] of run.entries()) {
    const place = Math.floor(px(base, entry.at))
    if (place !== column) {
      keepEnds()
      kept.add(run[i - 1] ?? entry).add(entry)
      column = place
      low = high = entry
    }
    if (entry.to < low.to) {
      low = entry
      isRising = false
    }
    if (entry.to > high.to) {
      high = entry
      isRising = true
    }
  }
  keepEnds()
  return [...kept.add(last)]
}
