/** @module How the parts of one position add up. */
import { ends } from './internal/ends.js'
import * as Numbers from './internal/numbers.js'
import type { Entry, Offset, Scene, Source } from './internal/types.js'

/** Which values add up, and how. */
export type Stack = {
  /**
   * Returns whether the values of a line or of an area add up. `hasLayers` states that a field in
   * `fill` splits an area. Without it, only marks with a name share a stack.
   */
  readonly holds: (hasLayers: boolean) => boolean
  /**
   * Returns the name of the place of a value beside others. Values with one name add up. `mark` is
   * the number of the mark. `undefined` keeps the place that the mark chooses.
   */
  readonly place: (entry: Entry, mark: number) => string | undefined
  /** Moves the parts of every stack, after the marks up to this one are known. */
  readonly settle: (scene: Scene, source: Source) => void
}

/** Lets values above zero grow up, and values below zero down. It is the usual offset. */
export const sign: Offset = { isSigned: true }

/** Starts every value where the last one ended, also below zero. */
export const zero: Offset = {}

/** Lets every stack fill the whole axis. */
export const percent: Offset = { isPercent: true, isSigned: true }

/** Puts the middle of every stack at zero. */
export const center: Offset = { move: (_, tops) => tops.map((top) => -top / 2) }

/**
 * Moves a stack so that its layers change slope as little as possible. See Byron and Wattenberg,
 * "Stacked Graphs: Geometry and Aesthetics", 2008.
 */
export const wiggle: Offset = {
  move(piles) {
    const layers = [...new Set(piles.flat().map(({ series }) => series))].sort(
      (a, b) => a - b,
    )
    let last: readonly number[] = []
    let baseline = 0
    return piles.map((pile, i) => {
      const values = layers.map((series) =>
        pile.reduce(
          (sum, entry) => sum + (entry.series === series ? entry.value : 0),
          0,
        ),
      )
      let [total, weighted, below] = [0, 0, 0]
      for (const [layer, now] of values.entries()) {
        const change = now - (last[layer] ?? 0)
        total += now
        weighted += (below + change / 2) * now
        below += change
      }
      if (i && total) baseline -= weighted / total
      last = values
      return baseline
    })
  },
}

/** Returns the stacks of a chart. Each one holds a pile for each position of its base axis. */
function stacksOf(
  scene: Scene,
): readonly (readonly [key: string, piles: Entry[][]])[] {
  const { sources } = scene
  const stacks = new Map<string, Map<number, Entry[]>>()
  const bases = [...new Set(sources.map(([base]) => base))]
  /** The positions of each base axis, in the order of their first use. */
  const places = bases.map((base) =>
    sources.flatMap(([own, , entries, all]) =>
      own === base ? (all ?? entries.map(({ at }) => at)) : [],
    ),
  )
  for (const [base, , entries] of sources) {
    const names = [...base.slots.keys()]
    const at = bases.indexOf(base)
    for (const entry of entries) {
      const name = entry.stack ?? names[entry.slot!]
      if (entry.isRange || name === undefined) continue
      const key = `${at} ${name}`
      const own = stacks.get(key) ?? new Map(places[at]!.map((at) => [at, []]))
      own.get(entry.at)!.push(entry)
      stacks.set(key, own)
    }
  }
  return [...stacks].map(([key, own]) => [key, [...own.values()]])
}

/** Gives a missing part of a connected stack no height. The parts above it stay in one piece. */
function fillGaps(scene: Scene): void {
  const { sources } = scene
  const keysOf = ([base, , entries]: Source) => {
    const names = [...base.slots.keys()]
    const at = sources.findIndex(([own]) => own === base)
    return entries.map(
      (entry) => `${at} ${entry.at} ${entry.stack ?? names[entry.slot!]}`,
    )
  }
  const known = new Set(sources.flatMap(keysOf))
  for (const source of sources) {
    const [base, values, , , all] = source
    if (!all) continue
    const keys = keysOf([base, values, all])
    for (const [i, entry] of all.entries())
      if (!Number.isFinite(entry.value) && known.has(keys[i]!))
        Object.assign(entry, { from: 0, to: 0, value: 0 })
    source[2] = all.filter(({ value }) => Number.isFinite(value))
  }
}

/** Stacks every mark again. A mark can join a stack of the marks before it. */
function restack(scene: Scene): void {
  const { lasts, offsets } = scene
  fillGaps(scene)
  const offsetOf = ({ mark }: Entry) => offsets?.get(mark!) ?? sign
  for (const [stack, piles] of stacksOf(scene)) {
    const known = new Set(piles.flat())
    for (const [key, entry] of lasts) if (known.has(entry)) lasts.delete(key)
    const tops = piles.map((pile, i) => {
      const total = pile.reduce((sum, { value }) => sum + Math.abs(value), 0)
      let [above, below] = [0, 0]
      for (const entry of pile) {
        const { isPercent, isSigned } = offsetOf(entry)
        const length = isPercent
          ? total > 0
            ? entry.value / total
            : 0
          : entry.value
        const isAbove = !isSigned || length >= 0
        entry.from = isAbove ? above : below
        entry.to = entry.from + length
        if (isAbove) above = entry.to
        else below = entry.to
        lasts.set(`${stack} ${i} ${isAbove}`, entry)
      }
      return above
    })
    // The first mark with such an offset decides, also when none of its values are known.
    const marks = new Set([...known].map(({ mark }) => mark))
    const mover = [...(offsets ?? [])].find(
      ([mark, { move, stack: own }]) =>
        move && (own === stack || marks.has(mark)),
    )
    for (const [i, shift] of (mover?.[1].move!(piles, tops) ?? []).entries())
      for (const entry of piles[i]!) {
        entry.from += shift
        entry.to += shift
      }
  }
}

/** Describes a stack, such as `stack({ offset: percent })`. */
export function stack(options: stack.Options = {}): Stack {
  const { beside, isStacked = true, name, offset = sign } = options
  const place: Stack['place'] = (entry, mark) => {
    const { field, row, series } = entry
    const own = name ?? `${mark} ${isStacked ? field : series}`
    return beside === undefined ? own : `${own}\n${Numbers.text(row[beside])}`
  }
  // A stack beside others has the name of its field too, and only its values know it.
  const shared = beside === undefined ? name : undefined
  const own = (scene: Scene, source: Source) =>
    settle(scene, source, offset, shared)
  return {
    holds: (hasLayers) => name !== undefined || (hasLayers && isStacked),
    place,
    settle: own,
  }
}

export declare namespace stack {
  type Options = {
    /** A field that places the values beside each other. */
    readonly beside?: string | undefined
    /** `false` places every series beside the others. */
    readonly isStacked?: boolean | undefined
    /** Marks with one name share a stack. */
    readonly name?: string | undefined
    /** How the parts add up. @default sign */
    readonly offset?: Offset | undefined
  }
}

/** Remembers the offset of a mark, and stacks the chart with it. */
function settle(
  scene: Scene,
  source: Source,
  offset: Offset,
  name: string | undefined,
): void {
  const [base, values, entries] = source
  const { sources } = scene
  const mark = sources.length
  const at = [...new Set(sources.map(([own]) => own))].indexOf(base)
  for (const entry of entries) entry.mark = mark
  ;(scene.offsets ??= new Map()).set(mark, {
    ...offset,
    stack: name && `${at} ${name}`,
  })
  restack(scene)
  values.ends ??= ends
  if (!offset.isPercent) return
  const own = values.format ?? percentOf
  // Values of zero alone still need an axis with a length.
  values.share = (least, most) => {
    const low = least < 0 ? -1 : 0
    return [Math.min(low, least), Math.max(most > 0 || !low ? 1 : 0, most)]
  }
  // The ticks are shares, and a reader sees the values of the data everywhere else.
  values.format = (value, places, isTick) =>
    (isTick ? own : Numbers.plain)(value, places, isTick)
}

/** Writes the share of a tick. */
const percentOf: Numbers.Format = (value, places = 0) =>
  Numbers.fixed(value * 100, Math.max(places - 2, 0), '%')

/** Adds up the values of every field, such as `y: ['card', 'bank']`. */
export const together: Stack = /*#__PURE__*/ stack({ name: 'stack' })

/** Places the series of `fill` beside each other. */
export const apart: Stack = /*#__PURE__*/ stack({ isStacked: false })
