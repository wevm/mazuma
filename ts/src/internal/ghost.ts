/**
 * @module Draws a chart on the axes of another one. Its marks come from there,
 * or go there.
 */
import type * as Axis from '../Axis.js'
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import * as Identity from './identity.js'
import { place } from './layout.js'
import { everyOf } from './scene.js'

/**
 * Follows places between known pairs, in the order of the first ones. Past the
 * ends, each place keeps its distance.
 */
export function follow(pairs: readonly Scene.Pair[]): (at: number) => number {
  return (at) => {
    const i = pairs.findIndex(([from]) => from >= at)
    const [a, b] = pairs[i] ?? pairs.at(-1) ?? [at, at]
    const [c, d] = pairs[i - 1] ?? [a - 1, b - 1]
    return b + ((at - a) * (b - d)) / (a - c || 1)
  }
}

/**
 * Draws a scene again with the values and on the axes of another one. Without
 * another one, the bars have no length.
 */
export function draw(
  own: Scene.Scene,
  key?: Identity.Key,
  other?: Scene.Scene,
): Scene.Scene {
  // What the marks added to the scene belongs to the other drawing.
  const { chart } = own
  const scene = place(
    {
      ...(chart as Chart.Chart),
      frame(scene: Scene.Scene) {
        const draw = own.frame(scene, chart)
        Identity.name(scene, key)
        move(scene, other)
        return draw
      },
    } as Chart.Chart,
    own.width,
  )
  // Dots and cells join the values after their drawing.
  Identity.name(scene, key)
  return scene
}

/** Moves the values and the axes of a scene to the ones of another scene. */
function move(scene: Scene.Scene, other?: Scene.Scene): void {
  const { sources, spots = [], tracks } = scene
  const olds = other ? everyOf(other) : []
  const twins = new Map(olds.map((entry) => [`${entry.id}`, entry]))
  const rows = new Set(olds.map(({ id }) => id?.[1]))
  for (const [name, track] of Object.entries(tracks)) {
    const { format, labels, names, scale, slots } = track
    const twin = other?.tracks[name]
    const isSame = twin && twin.scale.isBand === scale.isBand
    // The names that both axes have. A new name lies between the ones beside
    // it.
    const pairs = [...names].flatMap(([text, at]): readonly Scene.Pair[] => {
      const old = twin?.names.get(text)
      return old === undefined ? [] : [[at, old]]
    })
    const moveTo = follow(isSame ? pairs : [])
    for (const [across, down, x, y] of spots)
      for (const [own, ends] of [
        [across, x],
        [down, y],
      ] as const)
        // An item without a place on an axis reaches from edge to edge.
        if (own === track && Number.isFinite(ends[0]))
          Object.assign(ends, ends.map(moveTo))
    for (const [base, , entries, , , , every = entries] of sources) {
      if (base !== track) continue
      for (const entry of every) {
        const old = twins.get(`${entry.id}`)
        const at = old && isSame ? old.at : moveTo(entry.at)
        Object.assign(entry, { at })
        // A line keeps its values, so a part of it that enters has its true
        // shape.
        if (entry.slot !== undefined)
          resize(entry, old, rows.has(entry.id?.[1]))
      }
    }
    if (isSame)
      Object.assign(track, twin, {
        format,
        labels: labels.map(([text, at]) => [text, moveTo(at)]),
        names,
        // A label can ask for the name of a value that lies between two names
        // now.
        scale: scale.isBand
          ? {
              ...scale,
              name: (own: Axis.Track, at: number) => `${own.labels[at]?.[0]}`,
            }
          : scale,
        // A bar can take the place of a line, and the other axis then has no
        // space for it.
        slots: twin.slots.size ? twin.slots : slots,
      })
  }
}

/**
 * Gives a bar the length of its old one. Without an old one, it has almost no
 * length. `isKnown` states that other values of its row stay.
 */
function resize(
  entry: Scene.Entry,
  old: Scene.Entry | undefined,
  isKnown: boolean,
): void {
  if (old) Object.assign(entry, { from: old.from, slot: old.slot, to: old.to })
  // A range closes in its middle, and a part of a stack that stays on the part
  // before it.
  else if (entry.isRange) entry.from = (entry.from + entry.to) / 2
  else if (!isKnown) entry.from = 0
  // A bar without a length has no shape, and nobody sees the length of this
  // one.
  if (!old || old.to === old.from) entry.to = entry.from + entry.value * 1e-6
}
