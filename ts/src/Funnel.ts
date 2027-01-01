/** @module The stages of a process. Each one is as wide as its value. */
import type * as Chart from './Chart.js'
import * as Curve from './Curve.js'
import type * as Mark from './Mark.js'
import type * as Scene from './Scene.js'
import type { Point } from './internal/path.js'
import * as Round from './internal/round.js'
import { funnelSpace } from './internal/sizes.js'

/** A stage in pixels. It is symmetric about its middle. */
export type Stage = {
  readonly height: number
  readonly item: Round.Item
  /** The width at the bottom. */
  readonly lower: number
  readonly middle: number
  /** The width at the top. */
  readonly upper: number
  readonly y: number
}

/**
 * Measures the words of a funnel, and writes them beside its stages or on them.
 */
export type Label = (
  scene: Scene.Scene,
  parts: readonly Round.Part[],
  options: create.Options,
) => {
  /** The width of the column beside the stages, or 0. */
  readonly wide: number
  /** `room` is the width that the column has. */
  readonly write: (stage: Stage, room: number) => void
}

/**
 * Draws one stage for each row. The share of a stage counts from the first one.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const {
      data = scene.data,
      gap,
      isPointed,
      isRising,
      label,
      value,
      width = 1,
    } = options
    const { format, name = value } = options
    const disc = Round.open(scene)
    const count = data.length
    const [first = {}] = data
    const whole = Round.numberOf(first, value)
    const shareOf = (cells: Chart.Row) =>
      whole > 0 ? Round.numberOf(cells, value) / whole : 0
    const mark = disc.heights.length
    const parts = Round.partsOf(scene, options, false, mark, shareOf)
    disc.heights.push(() => Math.max(count, 1) * 52)
    disc.isChain = true
    Round.describe(scene, 'Funnel chart', parts, options)
    const words = label?.(scene, parts, options)

    return () => {
      const {
        plot: [left, top, across, down],
        theme: { sizes },
      } = scene
      const most = parts.reduce((most, part) => Math.max(most, part.value), 0)
      const side = words?.wide
        ? Math.min(words.wide + funnelSpace, across / 2)
        : 0
      const middle = left + (across - side) / 2
      const row = down / count
      const apart = Math.min(gap ?? sizes?.bar?.stackGap ?? 1.5, row / 2)
      const widthOf = (value: number) =>
        most > 0 ? (value / most) * ((across - side) * width) : 0
      const items = parts.map((part, i) => {
        const next = parts[i + 1]
        const wide = widthOf(part.value)
        const thin = widthOf(next?.value ?? (isPointed ? 0 : part.value))
        // The edge keeps its slope, so the gap does not bend the funnel.
        const cut = next ? apart : 0
        const end = thin + ((wide - thin) * cut) / row
        const y =
          top + row * (isRising ? count - 1 - i : i) + (isRising ? cut : 0)
        const height = row - cut
        const [upper, lower] = isRising ? [end, wide] : [wide, end]
        const corners: readonly Point[] = [
          [middle - upper / 2, y],
          [middle + upper / 2, y],
          [middle + lower / 2, y + height],
          [middle - lower / 2, y + height],
        ]
        const d = `${Curve.straight(corners)}Z`
        const box: Scene.Rect = [
          middle - Math.max(upper, lower) / 2,
          y,
          Math.max(upper, lower),
          height,
        ]
        const item = Round.show(
          scene,
          mark,
          { ...part, at: [middle, y + height / 2] },
          Round.paint(scene, options, part.series, d),
          { box },
        )
        const from = scene.texts.length
        words?.write(
          { height, item, lower, middle, upper, y },
          Math.max(side - funnelSpace, 0),
        )
        Round.claim(scene, item, from)
        return item
      })
      disc.groups = [...disc.groups, { format, hasShare: true, items, name }]
    }
  }
}

export declare namespace create {
  type Options = Round.Rows & {
    /** Pixels between two stages. */
    readonly gap?: number | undefined
    /** Whether the last stage ends in a point. */
    readonly isPointed?: boolean | undefined
    /** Whether the first stage lies at the bottom. */
    readonly isRising?: boolean | undefined
    /** Writes the stages, such as `Label.funnel()`. */
    readonly label?: Label | undefined
    /** The share of the plot that the widest stage fills. @default 1 */
    readonly width?: number | undefined
  }
}
