/** @module Shows a part of an axis, and fits the other axes to what is left. */
import type * as Axes from '../Axes.js'
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Curve from '../Curve.js'
import type * as Scene from '../Scene.js'
import { rangeOf } from './ends.js'
import * as Numbers from './numbers.js'
import type * as Play from './play.js'
import { isMeasure, runLate } from './scene.js'
import * as Text from './text.js'
import * as Track_ from './track.js'
import { upright } from './upright.js'

/** What a gesture shows in place of the range of the author. */
export type View = {
  /** The handles of the brush, when they have other places than the range. */
  readonly handles?: Scene.Pair | undefined
  /** Draws one frame of a moving chart. A long line then has fewer points. */
  readonly player?: Player | undefined
  /** The range in place of the one of the author. */
  readonly range?: Chart.Range | undefined
  /** The ends of other axes on the way to new ones, by their names. */
  readonly shown?: Readonly<Record<string, Scene.Pair>> | undefined
}

/**
 * What draws the frames of a gesture. Only the part `Parts.explore` brings it.
 */
export type Player = {
  /** Draws one frame from the last whole drawing. */
  readonly play: typeof Play.play
  /** Leaves points out of a long line. */
  readonly thin: typeof Play.thin
}

/** The options of `Axes.zoom`. */
export type Options = {
  /**
   * The axes that zoom. Without it, it is the base axis, or both axes of a
   * chart with points.
   */
  readonly axis?: 'x' | 'xy' | 'y' | undefined
  /** Shows the whole axis below the plot. */
  readonly brush?: Placer | undefined
  /**
   * Two ends in any order, such as `['Feb', 'Apr']`. `null` is an open end. An
   * object with `x` and `y` holds two ends for each axis. Without it, the chart
   * shows all the data.
   */
  readonly range?: Chart.Range | undefined
  /** Whether the other axes fit the visible rows. @default true */
  readonly refit?: boolean | undefined
  /** Whether a range starts and ends at a row. */
  readonly snap?: boolean | undefined
}

/** Reserves the space of the brush, and draws it. */
export type Placer = {
  /** Reserves the space below the plot, and returns what draws the brush. */
  readonly place: (
    scene: Scene.Scene,
    zoomed: Scene.Zoomed,
    handles?: Scene.Pair,
  ) => () => void
}

/** How a chart that zooms draws itself again. */
export type Zooming<brush extends Placer = Placer> = Scene.Zoom & {
  /** The options of `Axes.zoom`. */
  readonly options: Omit<Options, 'brush'> & {
    readonly brush?: brush | undefined
  }
  /** Returns the same chart with another range. */
  readonly show: (view: View) => Chart.Chart
  /** What a gesture shows now. */
  readonly view: View
}

/** Returns what the function `Axes.zoom` left in a scene. */
export function zoomingOf<brush extends Placer>(
  scene: Scene.Scene,
): Zooming<brush> | undefined {
  const { zoom } = scene
  return zoom as Zooming<brush> | undefined
}

/** Returns axes that show a range. */
export function withFrame(
  options: Options,
  axes: Axes.Axes,
  view: View = {},
  kept?: Play.Kept,
): Axes.Axes {
  return {
    ...axes,
    frame(scene, heading) {
      const { player } = view
      // Each drawing of the application starts with nothing, and its frames
      // share the rest.
      const own = kept ?? {}
      if (!player) Object.assign(own, { chart: heading, title: scene.title })
      const { chart = heading as Chart.Chart } = own
      const show: Zooming['show'] = (next) => ({
        ...chart,
        axes: withFrame(options, axes, next, own),
        ...(next.player && { marks: [silent] }),
      })
      const draw = (scene: Scene.Scene) =>
        frame(scene, chart, options, axes, view, show)
      return player ? player.play(own, scene, chart, draw) : draw(scene)
    },
  }
}

type Ends = readonly [Chart.Bound, Chart.Bound]

/** Returns the two ends of a range for an axis. */
export function endsOf(
  range: Chart.Range | null | undefined,
  name: string,
): Ends | undefined {
  return Array.isArray(range)
    ? (range as Ends)
    : (range as { x?: Ends | undefined } | undefined)?.[name[0] as 'x']
}

/**
 * Returns the part of a range that the axis has. A range beside the data
 * changes nothing.
 */
export function settle(
  scene: Scene.Scene,
  zoomed: Omit<Scene.Zoomed, 'range'>,
  snap?: boolean,
  wanted?: Ends,
): Scene.Pair {
  const { full, least, track } = zoomed
  if (!wanted) return full
  const [first, last] = full
  const from = find(track, wanted[0]) ?? first
  const to = find(track, wanted[1]) ?? last
  let lo = Math.max(Math.min(from, to), first)
  let hi = Math.min(Math.max(from, to), last)
  if (lo > last || hi < first) return full
  // An end past the last row stays open, because bars need space beside it.
  if (snap && lo > first) lo = nearest(scene, track, lo)
  if (snap && hi < last) hi = nearest(scene, track, hi)
  if (hi - lo < least) {
    lo = Numbers.clamp((lo + hi - least) / 2, first, last - least)
    hi = Math.min(lo + least, last)
  }
  const slack = (last - first) * 1e-9
  return lo - first <= slack && last - hi <= slack ? full : [lo, hi]
}

/**
 * Returns the row that is nearest to a value. The first one of two equal
 * distances wins.
 */
export function nearest(
  scene: Scene.Scene,
  track: Axis.Track,
  value: number,
): number {
  const { sources } = scene
  if (track.scale.isBand) return Math.round(value)
  const own = sources.flatMap(([base, , entries, positions]) =>
    base === track ? (positions ?? entries.map(({ at }) => at)) : [],
  )
  const all = [...own, ...(track.cells ?? [])]
  const far = (at: number) => Math.abs(at - value)
  return all.reduce(
    (best, at) => (far(at) < far(best) ? at : best),
    all[0] ?? value,
  )
}

/** Moves a value back from the space of `bend`. */
export function straighten(track: Axis.Track, value: number): number {
  return track.straighten?.(value) ?? value
}

function isLevel(name: string) {
  return name < 'y'
}

/** Returns whether a part of a span lies on an axis. */
function isSeen(track: Axis.Track, from: number, to: number) {
  const { cut, hi, lo } = track
  return !cut || (Math.max(from, to) >= lo && Math.min(from, to) <= hi)
}

/** Returns whether an axis shows a part of an item. */
function holds(track: Axis.Track, pair: Scene.Pair, isCell: boolean): boolean {
  const [from, to] = pair
  if (!isCell) return isSeen(track, from, to)
  // A cell fills the space of its names. One that only touches the edge is not
  // visible.
  const half = (track.scale.isBand ? 0.5 : 0) - 1e-9
  return isSeen(track, Math.min(from, to) - half, Math.max(from, to) + half)
}

/**
 * Takes the place of the marks in a frame. The player calls the marks of the
 * application.
 */
function silent(scene: Scene.Scene) {
  scene.kind = ''
  return () => {}
}

/**
 * Changes the axes before the frame places them. It returns the function that
 * draws them.
 */
function frame(
  scene: Scene.Scene,
  chart: Chart.Chart,
  options: Options,
  axes: Axes.Axes,
  view: View,
  show: Zooming['show'],
): () => void {
  const { player } = view
  const { refit: isFit = true, snap = false } = options
  const zoomed = zoomedOf(scene, options, view.range)
  for (const own of zoomed) cut(scene, own)
  const goals = refit(scene, zoomed, snap, isFit)
  for (const [name, [lo, hi]] of Object.entries(view.shown ?? {})) {
    const track = scene.tracks[name]
    if (!track || !goals[name]) continue
    const { labels } = track
    track.whole = { ...track, labels: Track_.keptOf(track) }
    Object.assign(track, {
      hi,
      labels: labels.filter(([, at]) => at >= lo && at <= hi),
      lo,
    })
  }

  const names = zoomed.map(({ name }) => isLevel(name))
  Object.assign<Scene.Scene, Partial<Scene.Scene>>(scene, {
    trim(source, all, curve, place, hasLabels) {
      const runs = all
        .map((run) => trim(source, run, curve, snap))
        .filter(([first]) => first)
      const last = [all.flat().slice(-1)]
      // A frame of a gesture has no time for the places of all points.
      const known = player && !hasLabels ? last : all
      for (const run of known) place(run)
      return player
        ? player.thin(source, runs, last, curve)
        : [runs, all, curve]
    },
    // The whole width of a line at the largest value stays visible on an axis
    // without zoom.
    window({ 'stroke-width': own }) {
      const pen = (own as number | undefined) ?? 0
      const [x, y, width, height] = scene.plot
      const [across, down] = [
        names.includes(true) ? 0 : pen,
        names.includes(false) ? 0 : pen,
      ]
      return [x - across, y - down, width + across * 2, height + down * 2]
    },
  })
  const zooming: Zooming = { axes: zoomed, goals, options, show, view }
  scene.zoom = zooming
  const [base] = zoomed
  const drawBrush = base && options.brush?.place(scene, base, view.handles)
  const draw = place(scene, chart, axes.frame ?? scene.theme.frame ?? upright)
  runLate(scene, () => {
    drawBrush?.()
    // A reader points at the visible values alone, and a frame has none.
    for (const source of scene.sources) {
      // The hidden values count for the decimals of a tooltip, so item 6 keeps
      // every entry.
      source[6] ??= source[2]
      source[2] = player ? [] : source[2].filter(isShown(scene, source[0]))
    }
  })
  return draw
}

/** Finds the axes that zoom, with their ranges. */
function zoomedOf(
  scene: Scene.Scene,
  options: Options,
  range = options.range,
): readonly Scene.Zoomed[] {
  const { axis, snap } = options
  const {
    sources: [main],
    tracks,
  } = scene
  const all = Object.entries(tracks)
  const base = scene.isLevel ? 'y' : 'x'
  const ways = axis ?? (main ? base : 'xy')
  return [...ways].flatMap((way) => {
    const found = all.find(
      ([name, own]) => name[0] === way && (!main || main.includes(own)),
    )
    if (!found) return []
    const [name, track] = found
    const { lo, hi, names, scale } = track
    const full: Scene.Pair = scale.isBand
      ? [0, Math.max(names.size - 1, 0)]
      : [lo, hi]
    const least = leastOf(scene, track, snap)
    const own = { full, least, name, track }
    return [{ ...own, range: settle(scene, own, snap, endsOf(range, name)) }]
  })
}

/**
 * Returns the shortest range of an axis. A line needs two names, and a bar
 * stands alone.
 */
function leastOf(
  scene: Scene.Scene,
  track: Axis.Track,
  snap?: boolean,
): number {
  const { band = 0, gap = band, hi, lo, names, scale } = track
  if (scale.isBand) return Number(!lo && names.size > 1 && !snap)
  const span = hi - lo
  return isMeasure(scene, track)
    ? span * 1e-3
    : Numbers.clamp(gap, span * 1e-5, span)
}

/**
 * Returns the position of an end. An open one, and an unknown name, have none.
 */
function find(track: Axis.Track, edge: Chart.Bound): number | undefined {
  const { names, scale } = track
  const cell = edge instanceof Date ? Number(edge) : edge
  const hasNames = scale.isBand || !scale.read
  const own = hasNames ? cell : scale.read(track, cell)
  const at = typeof own === 'string' ? names.get(own) : own
  return at !== null && Number.isFinite(at) ? at : undefined
}

/**
 * Moves one axis to its range. Every other axis of its direction shows the same
 * share.
 */
function cut(scene: Scene.Scene, zoomed: Scene.Zoomed): void {
  const { full, name, range, track } = zoomed
  if (range === full) return
  const { lo: from, hi: to } = track
  // Bars need half of a position on each side, and lines need none.
  let [lo, hi] = [range[0] + from - full[0], range[1] + to - full[1]]
  if (lo >= hi) [lo, hi] = [lo - 0.5, hi + 0.5]
  const [start, end] = [track.bend(from), track.bend(to)]
  const first = (track.bend(lo) - start) / (end - start)
  const last = (track.bend(hi) - start) / (end - start)
  for (const [other, own] of Object.entries(scene.tracks)) {
    if (isLevel(other) !== isLevel(name)) continue
    const [low, high] = [own.bend(own.lo), own.bend(own.hi)]
    const at = (share: number) => straighten(own, low + (high - low) * share)
    const ends: Scene.Pair = own === track ? [lo, hi] : [at(first), at(last)]
    own.whole = { ...own }
    own.cut = (entry) => {
      entry.box &&= inPlot(scene, entry.box, isLevel(name))
      return !entry.box
    }
    renew(scene, own, ends)
  }
}

/** Returns the part of a bar in the plot, along the axis of its base. */
function inPlot(
  scene: Scene.Scene,
  box: Scene.Rect,
  isLevel: boolean,
): Scene.Rect | undefined {
  const [x, y, width, height] = scene.plot
  const [left, top, wide, high] = box
  const from = isLevel ? Math.max(left, x) : Math.max(top, y)
  const to = isLevel
    ? Math.min(left + wide, x + width)
    : Math.min(top + high, y + height)
  const size = to - from
  // A sliver of a bar would look like a mistake.
  if (size < 0.05) return undefined
  return isLevel ? [from, top, size, high] : [left, from, wide, size]
}

/** Gives an axis new ends, and labels between them. */
function renew(scene: Scene.Scene, track: Axis.Track, pair: Scene.Pair): void {
  const [lo, hi] = pair
  const { few, labels, names, scale } = track
  if (scale.isBand) {
    const all = [...names.keys()]
    Object.assign(track, {
      hi,
      labels: labels.filter(([, at]) => at >= lo && at <= hi),
      lo,
      scale: { ...scale, name: (_: Axis.Track, at: number) => all[at] ?? '' },
    })
    return
  }
  track.domain = [lo, hi]
  track.labels = []
  // A long list of positions takes time, and a few of them give the same ticks.
  // An axis that measures has no positions.
  const sources: Scene.Source[] | undefined =
    few && !isMeasure(scene, track)
      ? [[track, {} as Axis.Track, [], few]]
      : undefined
  scale.fit(track, sources ? { ...scene, sources } : scene)
}

/**
 * Fits the axes with values to the visible rows, and returns their ends. An
 * axis without a visible row keeps its own.
 */
function refit(
  scene: Scene.Scene,
  zoomed: readonly Scene.Zoomed[],
  snap: boolean,
  isFit: boolean,
): Record<string, Scene.Pair> {
  const goals: Record<string, Scene.Pair> = {}
  const { axes, sources, tracks } = scene
  const isCut = zoomed.some(({ full, range }) => range !== full)
  const ends = isCut && isFit ? sources.map((source) => seen(source, snap)) : []
  const spots = (scene.spots ?? []).filter(
    ([across, down, x, y, isCell]) =>
      holds(across, x, isCell) && holds(down, y, isCell),
  )
  for (const [name, track] of Object.entries(tracks)) {
    const isHeld = zoomed.some((own) => isLevel(own.name) === isLevel(name))
    if (isHeld || track.scale.isBand || !isMeasure(scene, track)) continue
    const own = sources.flatMap(([, values], i) =>
      values === track ? (ends[i] ?? []) : [],
    )
    const points = pointsOf(spots, track)
    const [lo, hi] = rangeOf([...own, ...points])
    if (isCut && isFit && lo <= hi) {
      track.whole = { ...track }
      Object.assign(track, {
        domain: axes?.[name]?.domain,
        hi: Math.max(hi, 0),
        labels: [],
        lo: Math.min(lo, 0),
        points,
      })
      // The range of the axis comes from the marks, and they now have the
      // visible values alone.
      const visible = sources.map(([base, values], i): Scene.Source => {
        const [from, to] = ends[i] ?? []
        return [
          base,
          values,
          from === undefined ? [] : [{ from, to } as Scene.Entry],
        ]
      })
      track.scale.fit(track, { ...scene, sources: visible })
    }
    goals[name] = [track.lo, track.hi]
  }
  return goals
}

function pointsOf(spots: readonly Scene.Spot[], track: Axis.Track) {
  return spots
    .flatMap(([across, down, x, y]) => [
      ...(across === track ? x : []),
      ...(down === track ? y : []),
    ])
    .filter(Number.isFinite)
}

/**
 * Returns the ends of the visible values of one mark. A line counts where it
 * crosses the edge of the plot, so its axis moves without a jump when a point
 * leaves.
 */
function seen(source: Scene.Source, snap: boolean): readonly [] | Scene.Pair {
  const [base, , entries] = source
  const { band = 1, bend, hi, lo } = base
  const all = source.runsOf?.()
  // Half of the space of a bar follows the straight axis, as the bar does.
  const unit = (bend(hi) - bend(lo)) / (hi - lo)
  const half = (band * unit) / 2 - 1e-9
  /** Returns one side of a bar, and the place of a point. */
  const move = (at: number, way: number) =>
    all ? at : straighten(base, bend(at) + half * way)
  let [least, most] = [Infinity, -Infinity]
  const see = (from: number, to: number) => {
    least = Math.min(least, from, to)
    most = Math.max(most, from, to)
  }
  const edges = all ? [lo, hi] : []
  const cut = (run: readonly Scene.Entry[]) =>
    trim(source, run, undefined, snap)
  const lists = all ? [...all.values()].flat().map(cut) : [entries]
  for (const list of lists)
    list.forEach(({ at, from, to }, i) => {
      if (isSeen(base, move(at, -1), move(at, 1))) see(from, to)
      const last = list[i - 1]
      if (!last) return
      for (const edge of edges) {
        const share = (edge - last.at) / (at - last.at)
        if (share > 0 && share < 1)
          see(
            last.from + (from - last.from) * share,
            last.to + (to - last.to) * share,
          )
      }
    })
  return least > most ? [] : [least, most]
}

/**
 * Returns the part of a run that the plot shows, with the neighbors that shape
 * a curve.
 */
function trim(
  source: Scene.Source,
  run: readonly Scene.Entry[],
  curve: Curve.Curve | undefined,
  snap: boolean,
): readonly Scene.Entry[] {
  const [base] = source
  const { cut, hi, lo, scale } = base
  if (!cut) return run
  // The names outside a snapped range are not there, so no line leads to them.
  if (snap && scale.isBand) return run.filter(({ at }) => isSeen(base, at, at))
  const [start] = run
  const end = run.at(-1)
  const way = start && end && end.at >= start.at ? 1 : -1
  const turnsBack = run.some(({ at }, i) => {
    const before = run[i - 1]
    return before && (at - before.at) * way < 0
  })
  if (curve?.isWhole || turnsBack) return run
  const [near, far] = way > 0 ? [lo, hi] : [-hi, -lo]
  const first = run.findIndex(({ at }) => at * way >= near)
  const last = run.findLastIndex(({ at }) => at * way <= far)
  // A cubic between two points depends on one more point on each side.
  return run.slice(Math.max(first < 0 ? run.length : first, 2) - 2, last + 3)
}

/**
 * Lets the frame place the axes. The labels from before a range keep their
 * space.
 */
function place(
  scene: Scene.Scene,
  chart: Chart.Chart,
  next: NonNullable<Axes.Axes['frame']>,
): () => void {
  const changed = Object.entries(scene.tracks)
    .filter(([, { whole }]) => whole)
    .map(([name, track]) => ({ labels: track.labels, name, track }))
  // The other frame reads the labels before the range by itself.
  if (next === upright)
    for (const { track } of changed) track.labels = Track_.keptOf(track)
  const draw = next(scene, chart)
  if (next === upright)
    for (const { labels, track } of changed) track.labels = labels
  return () => {
    const bands = changed.filter(
      ({ track: { extra, scale } }) => scale.isBand && !extra?.labels,
    )
    for (const { name, track } of bands) space(scene, name, track)
    draw?.()
    for (const { track } of bands) track.band = 1
  }
}

/**
 * Lets a frame leave out names by a power of two. Each step then keeps the
 * labels of the next one, so no label changes its place. A frame reads the step
 * from the space of one name.
 */
function space(scene: Scene.Scene, name: string, track: Axis.Track): void {
  const {
    theme: { sizes },
  } = scene
  const type = sizes?.axis ?? ([11, 13] as const)
  const { labels } = track
  const band = Track_.bandOf(track)
  const needed = isLevel(name)
    ? rangeOf([0, ...labels.map(([text]) => Text.width(text, type))])[1] + 4
    : type[1]
  const isShort = isLevel(name) && !labels[12] && band >= 36
  if (needed <= band || isShort) return
  const step = Math.max(needed / band, isLevel(name) ? labels.length / 7 : 1)
  track.band = needed / (Track_.doubled(Math.ceil(step)) - 1e-6) / band
}

/**
 * Returns a test for the values in the plot. The frame removed the box of a bar
 * beside it.
 */
function isShown(scene: Scene.Scene, base: Axis.Track) {
  const [x, y, width, height] = scene.plot
  const [start, length] = scene.isLevel ? [y, height] : [x, width]
  return (entry: Scene.Entry): boolean => {
    const { at, box, kind, slot } = entry
    // Only a dot or a cell in the plot has a shape, and its mark leaves out the
    // others.
    if (!base.cut || kind) return true
    if (slot !== undefined) return !!box
    const px = Track_.px(base, at) - start
    return px >= -0.01 && px <= length + 0.01
  }
}
