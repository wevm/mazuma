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
  /** The distance from its top to its bottom. */
  readonly height: number
  /** The name and the value of the stage. */
  readonly item: Round.Item
  /** The width at the bottom. */
  readonly lower: number
  /** The distance of its middle from the left edge of the chart. */
  readonly middle: number
  /** The width at the top. */
  readonly upper: number
  /** The top edge. */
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
  /** Writes the words of a stage. `room` is the width that the column has. */
  readonly write: (stage: Stage, room: number) => void
}

/**
 * Draws one stage for each row. The share of a stage counts from the first one.
 *
 * @example
 * ```ts
 * import { Chart, Funnel, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { people: 4210, stage: 'Visited' },
 *   { people: 1830, stage: 'Signed up' },
 *   { people: 640, stage: 'Paid' },
 * ]
 * const marks = [
 *   Funnel.create({ label: Label.funnel(), names: 'stage', value: 'people' }),
 * ]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="196" …'
 * ```
 *
 * @param options - The fields of the stages, and their form.
 * @returns A mark for `marks` of a chart.
 */
export function create(options: create.Options): Mark.Mark {
  return (scene) => {
    const { data = scene.data, format, label, value } = options
    const { name = value } = options
    const disc = Round.open(scene)
    const mark = disc.heights.length
    const [first = {}] = data
    const whole = Round.numberOf(first, value)
    const shareOf = (cells: Chart.Row) =>
      whole > 0 ? Round.numberOf(cells, value) / whole : 0
    const parts = Round.partsOf(scene, options, false, mark, shareOf)
    disc.heights.push(() => Math.max(data.length, 1) * 52)
    disc.isChain = true
    Round.describe(scene, 'Funnel chart', parts, options)
    const words = label?.(scene, parts, options)

    return () => {
      const {
        plot: [left, top, across, down],
        theme: { sizes },
      } = scene
      const side = words?.wide
        ? Math.min(words.wide + funnelSpace, across / 2)
        : 0
      const area: Scene.Rect = [left, top, across - side, down]
      const gap = options.gap ?? sizes?.bar?.stackGap ?? 1.5
      const items = divide(parts, options, area, gap).map((stage) => {
        const [part, outline] = stage
        const { height, lower, middle, upper, y } = outline
        const corners: readonly Point[] = [
          [middle - upper / 2, y],
          [middle + upper / 2, y],
          [middle + lower / 2, y + height],
          [middle - lower / 2, y + height],
        ]
        const wide = Math.max(upper, lower)
        const item = Round.show(
          scene,
          mark,
          { ...part, at: [middle, y + height / 2] },
          Round.paint(
            scene,
            options,
            part.series,
            `${Curve.straight(corners)}Z`,
          ),
          { box: [middle - wide / 2, y, wide, height] },
        )
        const from = scene.texts.length
        words?.write({ ...outline, item }, Math.max(side - funnelSpace, 0))
        Round.claim(scene, item, from)
        return item
      })
      disc.groups = [...disc.groups, { format, hasShare: true, items, name }]
    }
  }
}

export declare namespace create {
  type Options = Round.Rows & {
    /** Pixels between two stages. Without it, the theme sets them. */
    readonly gap?: number | undefined
    /** Whether the last stage ends in a point. @default false */
    readonly isPointed?: boolean | undefined
    /** Whether the first stage lies at the bottom. @default false */
    readonly isRising?: boolean | undefined
    /**
     * Writes the stages, such as `Label.funnel()`. Without it, they have no
     * name.
     */
    readonly label?: Label | undefined
    /** The share of the plot that the widest stage fills. @default 1 */
    readonly width?: number | undefined
  }
}

/**
 * Divides an area among the parts, from the top to the bottom. Each stage is as
 * wide as its value, and it ends at the width of the next one.
 */
function divide(
  parts: readonly Round.Part[],
  options: create.Options,
  area: Scene.Rect,
  gap: number,
): readonly (readonly [part: Round.Part, outline: Omit<Stage, 'item'>])[] {
  const { isPointed, isRising, width = 1 } = options
  const [left, top, across, down] = area
  const { length: count } = parts
  const most = parts.reduce((most, part) => Math.max(most, part.value), 0)
  const middle = left + across / 2
  const row = down / count
  const apart = Math.min(gap, row / 2)
  const widthOf = (value: number) =>
    most > 0 ? (value / most) * (across * width) : 0
  return parts.map((part, i) => {
    const next = parts[i + 1]
    const wide = widthOf(part.value)
    const thin = widthOf(next?.value ?? (isPointed ? 0 : part.value))
    // The edge keeps its slope, so the gap does not bend the funnel.
    const cut = next ? apart : 0
    const end = thin + ((wide - thin) * cut) / row
    const height = row - cut
    const outline = isRising
      ? { lower: wide, upper: end, y: top + row * (count - 1 - i) + cut }
      : { lower: end, upper: wide, y: top + row * i }
    return [part, { ...outline, height, middle }]
  })
}
