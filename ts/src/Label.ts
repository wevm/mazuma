/** @module The words beside the marks. */
import type * as Arc from './Arc.js'
import type * as Chart from './Chart.js'
import type * as Flow from './Flow.js'
import * as Format from './Format.js'
import type * as Funnel from './Funnel.js'
import type * as PolarBar from './PolarBar.js'
import type * as Rule from './Rule.js'
import type * as Scene from './Scene.js'
import type * as Sunburst from './Sunburst.js'
import type * as Theme from './Theme.js'
import type * as Treemap from './Treemap.js'
import { drift, leader, shortOf, writeSide } from './internal/arcLabel.js'
import type { Tag } from './internal/arcLabel.js'
import {
  add,
  beside,
  formatOf,
  haloOf,
  riseOf,
  styleOf,
  typeOf,
} from './internal/beside.js'
import type { Side, Spot } from './internal/beside.js'
import * as Circle from './internal/circle.js'
import { extentOf, keepInside, optionalOf } from './internal/extent.js'
import { sizesOf } from './internal/frame.js'
import { inkOf } from './internal/ink.js'
import { draw, read, reserve } from './internal/label.js'
import * as Numbers from './internal/numbers.js'
import { veil } from './internal/paint.js'
import type { Point } from './internal/path.js'
import { placesOf } from './internal/places.js'
import * as Round from './internal/round.js'
import { runLate } from './internal/scene.js'
import { funnelSpace } from './internal/sizes.js'
import * as Text from './internal/text.js'

/**
 * Reserves the space for the labels of a mark. It returns a function that
 * writes them after every other text. A line and an area call it once for each
 * series, with its values. `preset` is the place on a mark that is no bar and
 * no line.
 */
export type Label = (
  scene: Scene.Scene,
  source: Scene.Source,
  preset?: 'center' | 'top',
) => (entries?: readonly Scene.Entry[]) => void

/** What a label can say about one value. */
export type Words = {
  /** The position on the base axis, such as the name of a month. */
  readonly category: string
  /** The value on its axes. A rule has none. */
  readonly entry?: Scene.Entry | undefined
  /** Writes a number as the axis does, or with the format of the label. */
  readonly format: Format.Format
  /** The name of the series. */
  readonly name: string
  /** The count of decimals that the labels of the mark share. */
  readonly places: number
  /** The row of the data behind the value. */
  readonly row: Chart.Row
  /** The chart on its way to a picture. */
  readonly scene: Scene.Scene
  /** The number, or `NaN` for a mark without one. */
  readonly value: number
}

/**
 * Moves, turns, and paints the words beside a mark. The function `Label.place`
 * makes one.
 */
export type Place = {
  /**
   * Whether the author chose the place. The words then stay, also when they
   * cover another text.
   */
  readonly isFixed: boolean
  /** Adds the words. `spot` is their usual place beside `box`. */
  readonly write: (
    scene: Scene.Scene,
    text: string,
    spot: Spot,
    box: Scene.Rect,
    entry?: Scene.Entry,
  ) => readonly Scene.Shape[]
}

/**
 * Writes the value past the end of each bar, or above each point. A label that
 * would cover another text stays out.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Format, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', revenue: 41200 },
 *   { month: 'Feb', revenue: 38900 },
 * ]
 * const label = Label.create({ format: Format.number('$,') })
 * const marks = [Bar.create({ label, x: 'month', y: 'revenue' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param options - The words, their format, and their place.
 * @returns A label for `label` of a mark with two axes.
 */
export function create(options: create.Options = {}): Label {
  return (scene, source, preset) => {
    const measure = () => reserve(scene, source, options)
    // The words need every label of the axes, and the frame of level bars
    // measures them.
    if (!scene.isLevel) measure()
    ;(scene.measures ??= []).push(measure)

    let words: ReadonlyMap<Scene.Entry, string> | undefined
    return (entries = source[2]) => {
      words ??= read(scene, source, options)
      for (const entry of entries) {
        const text = words.get(entry)
        if (text) draw(scene, source, options, entry, text, preset)
      }
    }
  }
}

export declare namespace create {
  type Options = {
    /** Writes the values. Without it, they have the format of their axis. */
    readonly format?: Format.Format | undefined
    /**
     * Another place or paint, such as
     * `Label.place({ position: 'inside_top' })`. Without it, the mark decides.
     */
    readonly place?: Place | undefined
    /**
     * Returns other words, such as `Label.template('{orders} orders')`. Without
     * it, the words are the value.
     */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes words in the slices of a pie. A slice without space for them has none.
 *
 * @example
 * ```ts
 * import { Arc, Chart, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { method: 'Card', revenue: 41200 },
 *   { method: 'Bank', revenue: 18900 },
 * ]
 * const label = Label.arcInside()
 * const marks = [Arc.create({ label, names: 'method', value: 'revenue' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" …'
 * ```
 *
 * @param options - The words, and their place.
 * @returns A label for `label` of `Arc.create`.
 */
export function arcInside(options: arcInside.Options = {}): Arc.Label {
  const { dx = 0, dy = 0, isCentered, text } = options
  return (scene, _, mark) => (pieces) => {
    for (const { item, slice } of pieces) {
      const lines = Round.linesOf(
        scene,
        item,
        Round.percentOf(item.share),
        mark,
        text,
      )
      const shown = isCentered ? lines : lines.slice(0, 1)
      const [width, height] = [Round.widthOf(shown), Round.heightOf(shown)]
      if (!isCentered && !Circle.holds(slice, width, height)) continue
      const [x, y] = isCentered ? slice.center : item.at
      const style = isCentered
        ? undefined
        : styleOf(scene, inkOf(scene, item.series))
      Round.writeLines(scene, shown, x + dx, y + dy, 'middle', style, item)
    }
  }
}

export declare namespace arcInside {
  type Options = {
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /**
     * Whether the words stand in the middle of the whole circle, as for one
     * value of a ring.
     * @default false
     */
    readonly isCentered?: boolean | undefined
    /** Returns the words. Without it, a slice has its percentage. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes words around a pie. The smallest slices lose them first when the space
 * ends.
 *
 * @example
 * ```ts
 * import { Arc, Chart, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { method: 'Card', revenue: 41200 },
 *   { method: 'Bank', revenue: 18900 },
 * ]
 * const label = Label.arc({ text: ({ category }) => category })
 * const marks = [Arc.create({ label, names: 'method', value: 'revenue' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" …'
 * ```
 *
 * @param options - The words, and their distance from the rim.
 * @returns A label for `label` of `Arc.create`.
 */
export function arc(options: arc.Options = {}): Arc.Label {
  return (scene, parts, mark) => {
    const { isFixed, offset = leader, text } = options
    const { padding } = sizesOf(scene)
    const linesOf = (part: Round.Part) =>
      Round.linesOf(scene, part, Round.percentOf(part.share), mark, text)
    const wide = Math.max(
      0,
      ...parts.map((part) => Round.widthOf(linesOf(part))),
    )
    // Words around a small pie would leave it no space, and a legend names the
    // slices then.
    if (!isFixed && (scene.width - padding * 2) / 2 - (wide + leader) < 56)
      return undefined
    // A fixed radius leaves the space for its words to the author.
    if (typeof mark.outer !== 'number') reserveAround(scene, wide + leader)

    return (pieces) => {
      const tags = pieces.map((piece): Tag => {
        const { item, slice } = piece
        const lines = linesOf(item)
        const want = Circle.polar(
          slice.center,
          slice.outer + offset,
          Circle.middleOf(slice),
        )
        return {
          height: Round.heightOf(lines),
          isRight: want[0] >= slice.center[0],
          lines,
          piece,
          tail: '',
          want,
        }
      })
      // Short words keep closer to their slices, and all of them have one form.
      const shown = !text && isCrowded(scene, tags) ? tags.map(shortOf) : tags
      for (const isRight of [false, true])
        writeSide(
          scene,
          shown.filter((tag) => tag.isRight === isRight),
          isRight,
          options,
        )
    }
  }
}

export declare namespace arc {
  type Options = {
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /**
     * Whether the words stay also around a small pie. A legend then has no
     * other names.
     * @default false
     */
    readonly isFixed?: boolean | undefined
    /** The distance from the rim in pixels. @default 16 */
    readonly offset?: number | undefined
    /** Returns the words. Without it, the percentage stands above the name. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes words beside the nodes, from the largest one on. Words that cover
 * others stay out.
 *
 * @example
 * ```ts
 * import { Chart, Flow, Format, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { source: 'Card', target: 'Settled', value: 420 },
 *   { source: 'Card', target: 'Refunded', value: 35 },
 * ]
 * const format = Format.number('$,')
 * const marks = [Flow.create({ format, label: Label.flow() })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="370" …'
 * ```
 *
 * @param options - The words, and their distance from the nodes.
 * @returns A label for `label` of `Flow.create`.
 */
export function flow(options: flow.Options = {}): Flow.Label {
  const { dx = 0, dy = 0, offset = 6, text } = options
  return (scene, nodes, edge, room, mark) => {
    const { format = Numbers.plain, nodeGap = 16 } = mark
    const {
      plot: [, , across],
    } = scene
    const optional = optionalOf(scene)
    const type = typeOf(scene)
    const sorted = [...nodes].sort(
      ({ box: a, item: { value: one } }, { box: b, item: { value: other } }) =>
        other - one || a[1] - b[1],
    )
    for (const {
      box: [x, y, width, height],
      item,
    } of sorted) {
      const number = format(item.value)
      // Words at the last column stand on its left, because the card ends
      // there.
      const isLeft = room > 0 && x > edge - 0.5
      const space = (room > 0 ? room : across - width) - offset - 4
      const tail = item.name ? ` ${number}` : number
      const words = text
        ? Text.fit(Round.wordsOf(scene, item, mark, text), type, space)
        : Text.shorten(item.name, tail, type, space)
      // Without one letter of its name, a number would belong to any node.
      const isBare = words === ` ${number}` || Text.width(words, type) > space
      // Nodes without a gap leave no space for every name.
      if (!words || isBare || type[1] > height + nodeGap) continue
      const left = isLeft ? x - offset : x + width + offset
      const shapes = Round.writeLines(
        scene,
        [{ text: words, type }],
        left + dx,
        y + height / 2 + dy,
        isLeft ? 'end' : undefined,
        undefined,
        item,
      )
      for (const shape of shapes) optional.add(shape)
    }
  }
}

export declare namespace flow {
  type Options = {
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /** The distance from the node in pixels. @default 6 */
    readonly offset?: number | undefined
    /** Returns the words. Without it, a node has its name and its amount. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Places the words of a label. The words then stay, also when they cover
 * another text.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', revenue: 41200 },
 *   { month: 'Feb', revenue: 38900 },
 * ]
 * const label = Label.create({
 *   place: Label.place({ position: 'inside_top' }),
 * })
 * const marks = [Bar.create({ label, x: 'month', y: 'revenue' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param options - The place of the words, and how they look.
 * @returns A place for `place` of `Label.create` and of `Label.note`.
 */
export function place(options: place.Options = {}): Place {
  return {
    isFixed: options.position !== undefined,
    write(scene, text, preset, box, entry) {
      const {
        anchor = 'start',
        background,
        dx = 0,
        dy = 0,
        maxWidth,
        position,
        rotate,
      } = options
      const type = typeOf(scene)
      const spot = position ? spotOf(box, position, anchor, type) : preset
      const isBoxed = background !== undefined
      const ink = (() => {
        if (isBoxed || !spot.isInside || !entry) return undefined
        const { ink, series, slot } = entry
        return slot === undefined ? ink : inkOf(scene, series)
      })()
      const lines = maxWidth ? Text.wrap(text, type, maxWidth) : [text]
      return lines.map((line, i) => {
        const x = spot.x + dx
        const y = spot.y + (dy + (i - (lines.length - 1) / 2) * type[1])
        const shape = add(
          scene,
          line,
          { ...spot, x, y },
          {
            transform: rotate ? Text.turn(rotate, x, y) : undefined,
            ...(isBoxed || ink ? {} : haloOf(scene)),
            fill: options.fill ?? ink ?? scene.theme.label,
          },
        )
        if (isBoxed) addBox(scene, shape, background)
        return shape
      })
    },
  }
}

export declare namespace place {
  /** A side of a mark. */
  type Edge = 'bottom' | 'left' | 'right' | 'top'
  type Options = {
    /**
     * The part of the words that lies at a place in pixels.
     * @default 'start'
     */
    readonly anchor?: 'end' | 'middle' | 'start' | undefined
    /**
     * The opacity of a box behind the words, from 0 to 1. It has the color of
     * the card. Without it, the words have no box.
     */
    readonly background?: number | undefined
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /** The color of the words. Without it, their background decides. */
    readonly fill?: Theme.Paint | undefined
    /**
     * The width in pixels at which the words continue on a new line. Without
     * it, they stay on one line.
     */
    readonly maxWidth?: number | undefined
    /**
     * A side of the mark, or pixels from its top left corner. Without it, the
     * mark decides.
     */
    readonly position?:
      | Edge
      | `inside_${Edge | `${'bottom' | 'top'}_${'left' | 'right'}`}`
      | 'center'
      | readonly [x: number, y: number]
      | undefined
    /** Turns the words by degrees, clockwise. @default 0 */
    readonly rotate?: number | undefined
  }
}

/**
 * Writes the words on each stage, or at one of its sides.
 *
 * @example
 * ```ts
 * import { Chart, Funnel, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { people: 4210, stage: 'Visited' },
 *   { people: 1830, stage: 'Signed up' },
 * ]
 * const label = Label.funnelInside()
 * const marks = [Funnel.create({ label, names: 'stage', value: 'people' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="144" …'
 * ```
 *
 * @param options - The words, and their side.
 * @returns A label for `label` of `Funnel.create`.
 */
export function funnelInside(options: funnelInside.Options = {}): Funnel.Label {
  return (scene, _, mark) => ({
    wide: 0,
    write({ height, item, lower, middle, upper, y }) {
      const {
        anchor = 'start',
        dx = 0,
        dy = 0,
        offset = 5,
        position = 'center',
        text,
      } = options
      const { format = Numbers.plain } = mark
      const type = typeOf(scene)
      const words = text
        ? Round.wordsOf(scene, item, mark, text)
        : format(item.value)
      // A place in pixels counts from the corner at the top left.
      const isNamed = typeof position === 'string'
      const [across, down] = isNamed ? sideOf(position) : ([-1, -1] as const)
      const mean = (upper + lower) / 2
      // Words beside a stage start at its slanted edge, and not at its widest
      // point.
      const level = across ? mean : Math.max(upper, lower)
      const edge = down < 0 ? upper : lower
      const wide = down ? edge : level
      const box: Scene.Rect = [middle - wide / 2, y, wide, height]
      const spot = spotOf(box, position, anchor, type)
      const way = isNamed && position.startsWith('inside') ? -1 : 1
      const away = isNamed ? (offset - 5) * way : 0
      // Words that are wider than the stage need a color for the card as well.
      const steep = (Math.abs(upper - lower) * type[1]) / height / 2
      const isWide = Text.width(words, type) > mean - steep
      const ink =
        isWide || !spot.isInside ? undefined : inkOf(scene, item.series)
      add(
        scene,
        words,
        {
          ...spot,
          x: spot.x + across * away + dx,
          y: spot.y + down * away + dy,
        },
        styleOf(scene, ink),
      )
    },
  })
}

export declare namespace funnelInside {
  type Options = Pick<place.Options, 'anchor' | 'dx' | 'dy' | 'position'> & {
    /** The distance from the edge of the stage in pixels. @default 5 */
    readonly offset?: number | undefined
    /** Returns the words. Without it, a stage has its value. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes the stages in a column. A thin line leads from a narrow stage to its
 * words.
 *
 * @example
 * ```ts
 * import { Chart, Funnel, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { people: 4210, stage: 'Visited' },
 *   { people: 1830, stage: 'Signed up' },
 * ]
 * const label = Label.funnel()
 * const marks = [Funnel.create({ label, names: 'stage', value: 'people' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="144" …'
 * ```
 *
 * @param options - The words, and their place.
 * @returns A label for `label` of `Funnel.create`.
 */
export function funnel(options: funnel.Options = {}): Funnel.Label {
  const { dx = 0, dy = 0, text } = options
  return (scene, parts, mark) => {
    const { format = Numbers.plain } = mark
    const linesOf = (part: Round.Part) =>
      Round.linesOf(scene, part, format(part.value), mark, text)
    return {
      wide: parts.reduce(
        (most, part) => Math.max(most, Round.widthOf(linesOf(part))),
        0,
      ),
      write({ height, item, lower, middle, upper, y: top }, room) {
        const {
          plot: [left, , across],
        } = scene
        const lines = linesOf(item)
        if (Round.heightOf(lines) > height + 6) return
        const y = top + height / 2
        const edge = middle + (upper + lower) / 4
        const column = left + across - room
        if (column - edge > funnelSpace)
          Round.open(scene).lines.push([
            'line',
            {
              x1: edge + 6,
              y1: y,
              x2: column - 6,
              y2: y,
              ...Round.gridPen(scene),
            },
          ])
        const short = lines.map((line) => ({
          ...line,
          text: Text.fit(line.text, line.type, room + 0.5),
        }))
        Round.writeLines(scene, short, column + dx, y + dy, undefined)
      },
    }
  }
}

export declare namespace funnel {
  type Options = {
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /** Returns the words. Without it, the value stands above the name. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes the value of each bar. The words on a ring follow its direction.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Label, PolarBar } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', revenue: 41200 },
 *   { month: 'Feb', revenue: 38900 },
 * ]
 * const label = Label.polar()
 * const marks = [PolarBar.create({ label, x: 'month', y: 'revenue' })]
 *
 * Chart.toSvg({ axes: Axes.polar(), data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="380" …'
 * ```
 *
 * @param options - The words, and their place.
 * @returns A label for `label` of `PolarBar.create`.
 */
export function polar(options: polar.Options = {}): PolarBar.Label {
  return (scene, source) => {
    const { dx = 0, dy = 0, offset = 6, within } = options
    const type = typeOf(scene)
    const wordsOf = wordsReader(scene, source, options)
    return (entry, slice, isRing) => {
      const words = wordsOf(entry)
      if (!words) return
      const ink = within && inkOf(scene, entry.series)
      const style = styleOf(scene, ink)
      const { center, end, inner, outer, start } = slice
      const middle = (inner + outer) / 2
      if (!isRing) {
        const far = within ? middle : outer + offset + type[1] / 2
        const [x, y] = Circle.polar(center, far, Circle.middleOf(slice))
        const lines = [{ text: words, type }]
        Round.writeLines(scene, lines, x + dx, y + dy, 'middle', style)
        return
      }
      const far = Math.max(middle, 1)
      const half = Text.width(words, type) / 2
      const turn =
        ((((offset + half) / far) * 180) / Math.PI) * (end >= start ? 1 : -1)
      const angle = {
        end: end - turn,
        middle: Circle.middleOf(slice),
        past: end + turn,
        start: start + turn,
      }[within ?? 'past']
      // The words lie on the tangent, and they never stand on their heads.
      const lean = Circle.upright(90 - angle)
      writeTurned(
        scene,
        words,
        Circle.polar(center, far, angle),
        lean,
        options,
        style,
      )
    }
  }
}

export declare namespace polar {
  type Options = {
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /** Writes the values. Without it, they have the format of their axis. */
    readonly format?: Format.Format | undefined
    /** The distance from the end of the bar in pixels. @default 6 */
    readonly offset?: number | undefined
    /**
     * Returns other words, such as `({ category }) => category`. Without it,
     * the words are the value.
     */
    readonly text?: ((words: Words) => string) | undefined
    /** The place inside a bar. Without it, the words stand past its end. */
    readonly within?: 'end' | 'middle' | 'start' | undefined
  }
}

/**
 * Writes the name of a slice when one direction has the space for it.
 *
 * @example
 * ```ts
 * import { Chart, Label, Sunburst } from '@wevm/sanguine'
 *
 * const files = {
 *   children: [
 *     { name: 'dom', value: 130 },
 *     { name: 'events', value: 45 },
 *   ],
 * }
 * const marks = [Sunburst.create({ data: files, label: Label.sunburst() })]
 *
 * Chart.toSvg({ data: [], marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" …'
 * ```
 *
 * @param options - The words, and their place.
 * @returns A label for `label` of `Sunburst.create`.
 */
export function sunburst(options: sunburst.Options = {}): Sunburst.Label {
  const { text } = options
  return (scene, part, slice, shade, { format }) => {
    const words = text
      ? Round.wordsOf(scene, part, { format }, text)
      : part.name
    if (!words) return
    const type = typeOf(scene)
    const [, line] = type
    const middle = Circle.middleOf(slice)
    // Level words are the easiest to read. A long name follows its ring, or its
    // radius.
    const turn = [0, Circle.upright(90 - middle), Circle.upright(-middle)].find(
      (turn) => Circle.holds(slice, Text.width(words, type), line, turn),
    )
    if (turn === undefined) return
    const style = styleOf(scene, inkOf(scene, part.series, shade))
    writeTurned(scene, words, Circle.heartOf(slice), turn, options, style)
  }
}

export declare namespace sunburst {
  type Options = {
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /** Returns the words. Without it, a slice has its name. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes the name of a node in its corner, with the value below it.
 *
 * @example
 * ```ts
 * import { Chart, Label, Treemap } from '@wevm/sanguine'
 *
 * const files = {
 *   children: [
 *     { name: 'dom', value: 130 },
 *     { name: 'events', value: 45 },
 *   ],
 * }
 * const marks = [Treemap.create({ data: files, label: Label.treemap() })]
 *
 * Chart.toSvg({ data: [], marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" …'
 * ```
 *
 * @param options - The words, and their place.
 * @returns A label for `label` of `Treemap.create`.
 */
export function treemap(options: treemap.Options = {}): Treemap.Label {
  const { dx = 0, dy = 0, text } = options
  return (scene, part, [left, top, width, height], mark) => {
    const { format = Numbers.plain } = mark
    const type = typeOf(scene)
    const [size, line] = type
    const room = width - 12
    if (room < 18 || height < line + 6) return
    const words = text
      ? [Round.wordsOf(scene, part, { format: mark.format }, text)]
      : [part.name, format(part.value)]
    const style = styleOf(scene, inkOf(scene, part.series))
    let y = top + 5 + dy
    for (const [i, word] of words.entries()) {
      if (!word) continue
      if (y + line > top + height - 2) return
      const short = Text.fit(word, type, room)
      // A few letters say less than an empty rectangle, and a part of a number
      // is wrong.
      const isLong = new TextEncoder().encode(short).length >= 6
      if (short !== word && (i || !isLong)) return
      Text.write(
        scene,
        short,
        left + 6 + dx,
        y + line / 2 + size * 0.35,
        type,
        style,
      )
      y += line + 1
    }
  }
}

export declare namespace treemap {
  type Options = {
    /** Moves the words to the right in pixels. @default 0 */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. @default 0 */
    readonly dy?: number | undefined
    /** Returns the words. Without it, a node has its name and its value. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes words at the start of a level rule, or on top of an upright one.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Label, Rule } from '@wevm/sanguine'
 *
 * const data = [
 *   { month: 'Jan', revenue: 41200 },
 *   { month: 'Feb', revenue: 38900 },
 * ]
 * const marks = [
 *   Bar.create({ x: 'month', y: 'revenue' }),
 *   Rule.create({ label: Label.note('Goal'), y: 40000 }),
 * ]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="384" …'
 * ```
 *
 * @param words - The words, or a function that returns them. Without it, the
 *   label is the value of the rule.
 * @param options - The format of the value, and the place of the words.
 * @returns A label for `label` of `Rule.create`.
 */
export function note(
  words?: string | ((words: Words) => string),
  options: note.Options = {},
): NonNullable<Rule.create.Options['label']> {
  const { format: own, place } = options
  return (scene, { isLevel, row, value = NaN, x1, x2, y1, y2 }, values) => {
    const format = own ?? formatOf(values)
    // A rule at a name has no value.
    const number = Number.isNaN(value) ? '' : format(value, 2)
    const text =
      typeof words === 'function'
        ? words({
            category: '',
            format,
            name: '',
            places: 2,
            row,
            scene,
            value,
          })
        : (words ?? number)
    if (!text) return
    const box: Scene.Rect = [
      Math.min(x1, x2),
      Math.min(y1, y2),
      Math.abs(x2 - x1),
      Math.abs(y2 - y1),
    ]
    const spot: Spot = isLevel
      ? { anchor: 'start', isInside: false, x: box[0] + 2, y: y1 - 5 }
      : { anchor: 'middle', isInside: false, x: x1, y: box[1] - 6 }
    const shapes = place?.write(scene, text, spot, box) ?? [
      add(scene, text, spot),
    ]
    for (const shape of shapes)
      if (!place?.isFixed && !shape[1]['transform']) keepInside(scene, shape)
  }
}

export declare namespace note {
  type Options = {
    /** Writes the value. Without it, the value has the format of its axis. */
    readonly format?: Format.Format | undefined
    /**
     * Another place or paint, such as `Label.place({ position: 'right' })`.
     * Without it, the words stand above the line.
     */
    readonly place?: Place | undefined
  }
}

/**
 * Fills a pattern such as `{name}: {value}` with the values of a label. A name
 * in braces is `category`, `name`, `percent`, `value`, or a column of the data.
 * A format can follow it, as in `{orders:$,.0f}`.
 *
 * @example
 * ```ts
 * import { Arc, Chart, Label } from '@wevm/sanguine'
 *
 * const data = [
 *   { method: 'Card', revenue: 41200 },
 *   { method: 'Bank', revenue: 18900 },
 * ]
 * const label = Label.arc({ text: Label.template('{category}: {value:$,}') })
 * const marks = [Arc.create({ label, names: 'method', value: 'revenue' })]
 *
 * Chart.toSvg({ data, marks })
 * // '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" …'
 * ```
 *
 * @param pattern - The words, with names in braces.
 * @returns A function for `text` of a label.
 */
export function template(pattern: string): (words: Words) => string {
  const share = Format.number(',.0%')
  const parts = pattern
    .split(/\{([^}]*)\}/)
    .map((part, i): ((words: Words) => string) => {
      if (i % 2 === 0) return () => part
      const [key = '', ...rest] = part.split(':')
      const own =
        rest[0] === undefined ? undefined : Format.number(rest.join(':'))
      return (words) => {
        const { format, places } = words
        const cell = cellOf(words, key)
        if (typeof cell !== 'number') return `${cell ?? ''}`
        if (Number.isNaN(cell)) return ''
        if (own) return own(cell)
        if (key === 'percent') return share(cell)
        return format(cell, key === 'value' ? places : undefined)
      }
    })
  return (words) => parts.map((part) => part(words)).join('')
}

/** Returns what a name in the braces of a template means. */
function cellOf(words: Words, key: string): unknown {
  const { category, name, row, value } = words
  if (key === 'category') return category
  if (key === 'name') return name
  if (key === 'percent') return shareOf(words)
  return key === 'value' ? value : row[key]
}

/** Makes the circles smaller, so that words have space on each side of them. */
function reserveAround(scene: Scene.Scene, wide: number): void {
  const disc = Round.open(scene)
  const {
    axis: [, line],
  } = sizesOf(scene)
  const side = Math.max(disc.side ?? 0, wide)
  disc.side = side
  disc.area = ([x, y, width, height]) => {
    const across = Math.min(side, width * 0.36)
    const down = Math.min(line + leader, height * 0.2)
    return [x + across, y + down, width - across * 2, height - down * 2]
  }
}

/** Returns whether words touch the last ones, or leave the plot. */
function isCrowded(scene: Scene.Scene, tags: readonly Tag[]): boolean {
  const {
    plot: [, top, , down],
  } = scene
  return tags.some(({ height, isRight, want: [, y] }, i) => {
    const last = tags[i - 1]
    return (
      y - height / 2 < top - drift ||
      y + height / 2 > top + down + drift ||
      (last?.isRight === isRight &&
        Math.abs(last.want[1] - y) < (last.height + height) / 2)
    )
  })
}

/** Returns a function that gives the words of a bar around a circle. */
function wordsReader(
  scene: Scene.Scene,
  source: Scene.Source,
  options: polar.Options,
): (entry: Scene.Entry) => string {
  const [base, values, entries] = source
  const { format = formatOf(values), text } = options
  const places = entries.reduce(
    (most, { value }) => Math.max(most, placesOf(value)),
    0,
  )
  return (entry) => {
    const { at, row, series, value } = entry
    if (!text) return format(value, places)
    const category = base.scale.name(base, at)
    const name = scene.series[series]?.name ?? ''
    return text({ category, entry, format, name, places, row, scene, value })
  }
}

/** Returns the side of a box that a position such as `inside_top` names. */
function sideOf(position: string): Side {
  const has = (edge: place.Edge) => Number(position.includes(edge))
  return [has('right') - has('left'), has('bottom') - has('top')]
}

/** Returns the place that an author chose: a side of a box, or pixels in it. */
function spotOf(
  box: Scene.Rect,
  position: NonNullable<place.Options['position']>,
  anchor: Spot['anchor'],
  type: Theme.Type,
): Spot {
  if (typeof position === 'string')
    return beside(box, sideOf(position), type, position.startsWith('inside'))
  const [left, top, width, height] = box
  const [x, y] = position
  const isInside = x >= 0 && x <= width && y >= 0 && y <= height
  return { anchor, isInside, x: left + x, y: top + y }
}

/**
 * Writes words in the middle of a point after a turn. The letters stand on
 * their place, so it moves by half of their height.
 */
function writeTurned(
  scene: Scene.Scene,
  words: string,
  point: Point,
  turn: number,
  options: Pick<place.Options, 'dx' | 'dy'>,
  style: Scene.Attributes,
): void {
  const { dx = 0, dy = 0 } = options
  const type = typeOf(scene)
  const [left, top] = point
  const [cosine, sine] = Circle.turnOf(turn)
  const x = left - sine * type[0] * 0.35 + dx
  const y = top + cosine * type[0] * 0.35 + dy
  Text.write(scene, words, x, y, type, {
    'text-anchor': 'middle',
    transform: turn ? Text.turn(turn, x, y) : undefined,
    ...style,
  })
}

/**
 * Adds a box behind a text. A text can still move, so its box comes after every
 * mark.
 */
function addBox(scene: Scene.Scene, text: Scene.Shape, opacity: number): void {
  // The texts settle first.
  optionalOf(scene)
  const boxes = (scene.boxes ??= openBoxes(scene))
  boxes.set(text, opacity)
}

/** Returns an empty list of boxes, and draws them after every mark. */
function openBoxes(scene: Scene.Scene): Map<Scene.Shape, number> {
  const boxes = new Map<Scene.Shape, number>()
  runLate(scene, () => {
    const { texts } = scene
    const all = texts.flatMap((own) => {
      const opacity = boxes.get(own)
      return opacity === undefined ? [own] : [boxOf(scene, own, opacity), own]
    })
    texts.splice(0, texts.length, ...all)
  })
  return boxes
}

/** Returns the box behind a text. */
function boxOf(
  scene: Scene.Scene,
  text: Scene.Shape,
  opacity: number,
): Scene.Shape {
  const [, { transform }, words] = text
  const type = typeOf(scene)
  const { left, low } = extentOf(text, type)
  const [x, y] = [left - 4, low - riseOf(type) - 4]
  const [width, height] = [
    Text.width(words as string, type) + 8,
    riseOf(type) + 8,
  ]
  const fill = veil(scene.theme.background, opacity)
  return ['rect', { x, y, width, height, rx: 3, transform, fill }]
}

/**
 * Returns the share of a value in its stack. Values below zero count with their
 * size.
 */
function shareOf(words: Words): number {
  const { entry, scene } = words
  if (!entry) return NaN
  if (entry.share !== undefined) return entry.share
  return sharesOf(scene).get(entry) ?? NaN
}

/** Returns the share of each value of a chart. */
function sharesOf(scene: Scene.Scene): ReadonlyMap<Scene.Entry, number> {
  const { sources } = scene
  const totals = new Map<string, number>()
  const keys = new Map<Scene.Entry, string>()
  for (const [mark, [base, , entries]] of sources.entries()) {
    const names = [...base.slots.keys()]
    const axis = sources.findIndex(([own]) => own === base)
    for (const entry of entries) {
      const {
        at,
        field,
        isRange,
        series,
        slot,
        stack = names[slot ?? -1],
        value,
      } = entry
      if (isRange) continue
      const key = `${axis} ${at} ${stack ?? `${mark} ${field} ${series}`}`
      totals.set(key, (totals.get(key) ?? 0) + Math.abs(value))
      keys.set(entry, key)
    }
  }
  return new Map(
    [...keys].map(([entry, key]) => [
      entry,
      entry.value / (totals.get(key) || 1),
    ]),
  )
}
