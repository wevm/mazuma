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
  readonly row: Chart.Row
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
        if (text && entry.box) draw(scene, source, options, entry, text, preset)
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
     * `Label.place({ position: 'inside_top' })`.
     */
    readonly place?: Place | undefined
    /** Returns other words, such as `({ row }) => \`${row.orders} orders\``. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes words in the slices of a pie. A slice without space for them has none.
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
      const ink = inkOf(scene, item.series)
      const style = isCentered ? undefined : ink ? { fill: ink } : haloOf(scene)
      Round.writeLines(scene, shown, x + dx, y + dy, 'middle', style, item)
    }
  }
}

export declare namespace arcInside {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /**
     * `true` puts the words in the middle of the whole circle, as for one value
     * of a ring.
     */
    readonly isCentered?: boolean | undefined
    /** Returns the words. Without it, a slice has its percentage. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes words around a pie. The smallest slices lose them first when the space
 * ends.
 */
export function arc(options: arc.Options = {}): Arc.Label {
  return (scene, parts, mark) => {
    const { isFixed, offset = leader, text } = options
    const {
      axis: [, line],
      padding,
    } = sizesOf(scene)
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
    const disc = scene.disc!
    // A fixed radius leaves the space for its words to the author.
    if (typeof mark.outer !== 'number') {
      disc.side = Math.max(disc.side ?? 0, wide + leader)
      disc.area = ([x, y, width, height]) => {
        const across = Math.min(disc.side!, width * 0.36)
        const down = Math.min(line + leader, height * 0.2)
        return [x + across, y + down, width - across * 2, height - down * 2]
      }
    }

    return (pieces) => {
      const {
        plot: [, top, , down],
      } = scene
      const tags = pieces.map((piece): Tag => {
        const { item, slice } = piece
        const lines = linesOf(item)
        const want = Circle.polar(
          slice.center,
          slice.outer + offset,
          Circle.middleOf(slice),
        )
        const isRight = want[0] >= slice.center[0]
        return {
          height: Round.heightOf(lines),
          isRight,
          lines,
          piece,
          tail: '',
          want,
        }
      })
      const isCrowded = tags.some(({ height, isRight, want: [, y] }, i) => {
        const last = tags[i - 1]
        return (
          y - height / 2 < top - drift ||
          y + height / 2 > top + down + drift ||
          (last?.isRight === isRight &&
            Math.abs(last.want[1] - y) < (last.height + height) / 2)
        )
      })
      // Short words keep closer to their slices, and all of them have one form.
      const shown = isCrowded && !text ? tags.map((tag) => shortOf(tag)) : tags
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
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /**
     * `true` keeps the words also around a small pie. A legend then has no
     * other names.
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
        ? Text.fit(
            Round.linesOf(scene, item, '', mark, text)[0]!.text,
            type,
            space,
          )
        : Text.shorten(item.name, tail, type, space)
      // Without one letter of its name, a number would belong to any node.
      const isBare = words === ` ${number}` || Text.width(words, type) > space
      // Nodes without a gap leave no space for every name.
      if (!words || isBare || type[1] > height + nodeGap) continue
      const left = isLeft ? x - offset : x + width + offset
      const line = { text: words, type }
      Round.writeLines(
        scene,
        [line],
        left + dx,
        y + height / 2 + dy,
        isLeft ? 'end' : undefined,
        undefined,
        item,
      )
      optional.add(scene.texts.at(-1)!)
    }
  }
}

export declare namespace flow {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** The distance from the node in pixels. @default 6 */
    readonly offset?: number | undefined
    /** Returns the words. Without it, a node has its name and its amount. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Places the words of a label, such as
 * `Label.place({ background: 0.7, position: 'inside_top' })`.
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
      const spot = (() => {
        if (!position) return preset
        if (typeof position !== 'string') {
          const [x, y] = position
          const isInside = x >= 0 && x <= box[2] && y >= 0 && y <= box[3]
          return { anchor, isInside, x: box[0] + x, y: box[1] + y }
        }
        const has = (side: place.Edge) => Number(position.includes(side))
        const side: Side = [
          has('right') - has('left'),
          has('bottom') - has('top'),
        ]
        return beside(box, side, type, position.startsWith('inside'))
      })()
      const isBoxed = background !== undefined
      const isBare = isBoxed || !spot.isInside
      const ink =
        isBare || !entry
          ? undefined
          : entry.slot === undefined
            ? entry.ink
            : inkOf(scene, entry.series)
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
  type Edge = 'bottom' | 'left' | 'right' | 'top'
  type Options = {
    /**
     * The part of the words that lies at a place in pixels.
     * @default 'start'
     */
    readonly anchor?: 'end' | 'middle' | 'start' | undefined
    /**
     * The opacity of a box behind the words, from 0 to 1. It has the color of
     * the card.
     */
    readonly background?: number | undefined
    /** Moves the words to the right in pixels. */
    readonly dx?: number | undefined
    /** Moves the words down in pixels. */
    readonly dy?: number | undefined
    readonly fill?: Theme.Paint | undefined
    /** The width in pixels at which the words continue on a new line. */
    readonly maxWidth?: number | undefined
    /** A side of the mark, or pixels from its top left corner. */
    readonly position?:
      | Edge
      | `inside_${Edge | `${'bottom' | 'top'}_${'left' | 'right'}`}`
      | 'center'
      | readonly [x: number, y: number]
      | undefined
    /** Degrees, clockwise. */
    readonly rotate?: number | undefined
  }
}

/** Writes the words on each stage, or at one of its sides. */
export function funnelInside(options: funnelInside.Options = {}): Funnel.Label {
  return (scene, _, mark) => ({
    wide: 0,
    write({ height, item, lower, middle, upper, y: top }) {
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
      const [line] = Round.linesOf(scene, item, format(item.value), mark, text)
      const words = line!.text
      const isSpot = typeof position !== 'string'
      const has = (side: place.Edge) =>
        Number(!isSpot && position.includes(side))
      const side: Side = [
        has('right') - has('left'),
        has('bottom') - has('top'),
      ]
      const [across, down] = isSpot ? [-1, -1] : side
      const mean = (upper + lower) / 2
      // Words beside a stage start at its slanted edge, and not at its widest
      // point.
      const wide = [upper, across ? mean : Math.max(upper, lower), lower][
        down + 1
      ]!
      const box: Scene.Rect = [middle - wide / 2, top, wide, height]
      const isIn = isSpot || position.startsWith('inside')
      const spot = isSpot
        ? {
            anchor,
            isInside:
              position[0] >= 0 &&
              position[0] <= wide &&
              position[1] >= 0 &&
              position[1] <= height,
            x: box[0] + position[0],
            y: top + position[1],
          }
        : beside(box, side, type, isIn)
      const away = isSpot ? 0 : (offset - 5) * (isIn ? -1 : 1)
      // Words that are wider than the stage need a color for the card as well.
      const steep = (Math.abs(upper - lower) * type[1]) / height / 2
      const isWide = Text.width(words, type) > mean - steep
      const ink =
        isWide || !spot.isInside ? undefined : inkOf(scene, item.series)
      Text.write(
        scene,
        words,
        spot.x + across * away + dx,
        spot.y + down * away + dy,
        type,
        {
          'text-anchor': spot.anchor === 'start' ? undefined : spot.anchor,
          ...(ink ? { fill: ink } : haloOf(scene)),
        },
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
          disc,
          plot: [left, , across],
        } = scene
        const lines = linesOf(item)
        if (Round.heightOf(lines) > height + 6) return
        const y = top + height / 2
        const edge = middle + (upper + lower) / 4
        const column = left + across - room
        if (column - edge > funnelSpace)
          disc!.lines.push([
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
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** Returns the words. Without it, the value stands above the name. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/** Writes the value of each bar. The words on a ring follow its direction. */
export function polar(options: polar.Options = {}): PolarBar.Label {
  return (scene, [base, values, entries]) => {
    const {
      dx = 0,
      dy = 0,
      format = formatOf(values),
      offset = 6,
      text: say,
      within,
    } = options
    const type = typeOf(scene)
    const [size, line] = type
    const places = entries.reduce(
      (most, { value }) => Math.max(most, placesOf(value)),
      0,
    )
    return (entry, slice, isRing) => {
      const { at, row, series, value } = entry
      const words = say
        ? say({
            category: base.scale.name(base, at),
            entry,
            format,
            name: scene.series[series]!.name,
            places,
            row,
            scene,
            value,
          })
        : format(value, places)
      const ink = within && inkOf(scene, series)
      const style = ink ? { fill: ink } : haloOf(scene)
      const { center, end, inner, outer, start } = slice
      const middle = (inner + outer) / 2
      if (!words) return
      if (!isRing) {
        const far = within ? middle : outer + offset + line / 2
        const [x, y] = Circle.polar(center, far, Circle.middleOf(slice))
        Round.writeLines(
          scene,
          [{ text: words, type }],
          x + dx,
          y + dy,
          'middle',
          style,
        )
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
      const [cosine, sine] = Circle.turnOf(lean)
      const [left, top] = Circle.polar(center, far, angle)
      const x = left - sine * size * 0.35 + dx
      const y = top + cosine * size * 0.35 + dy
      Text.write(scene, words, x, y, type, {
        'text-anchor': 'middle',
        transform: lean ? Text.turn(lean, x, y) : undefined,
        ...style,
      })
    }
  }
}

export declare namespace polar {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** Writes the values. Without it, they have the format of their axis. */
    readonly format?: Format.Format | undefined
    /** The distance from the end of the bar in pixels. @default 6 */
    readonly offset?: number | undefined
    /** Returns other words, such as `({ category }) => category`. */
    readonly text?: ((words: Words) => string) | undefined
    /** The place inside a bar. Without it, the words stand past its end. */
    readonly within?: 'end' | 'middle' | 'start' | undefined
  }
}

/** Writes the name of a slice when one direction has the space for it. */
export function sunburst(options: sunburst.Options = {}): Sunburst.Label {
  const { dx = 0, dy = 0, text } = options
  return (scene, part, slice, shade, { format }) => {
    const words = text
      ? Round.linesOf(scene, part, '', { format }, text)[0]!.text
      : part.name
    if (!words) return
    const type = typeOf(scene)
    const [size, line] = type
    const middle = Circle.middleOf(slice)
    // Level words are the easiest to read. A long name follows its ring, or its
    // radius.
    const turn = [0, Circle.upright(90 - middle), Circle.upright(-middle)].find(
      (turn) => Circle.holds(slice, Text.width(words, type), line, turn),
    )
    if (turn === undefined) return
    const [left, top] = Circle.heartOf(slice)
    const [cosine, sine] = Circle.turnOf(turn)
    const x = left - sine * size * 0.35 + dx
    const y = top + cosine * size * 0.35 + dy
    const ink = inkOf(scene, part.series, shade)
    Text.write(scene, words, x, y, type, {
      'text-anchor': 'middle',
      transform: turn ? Text.turn(turn, x, y) : undefined,
      ...(ink ? { fill: ink } : haloOf(scene)),
    })
  }
}

export declare namespace sunburst {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** Returns the words. Without it, a slice has its name. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/** Writes the name of a node in its corner, with the value below it. */
export function treemap(options: treemap.Options = {}): Treemap.Label {
  const { dx = 0, dy = 0, text } = options
  return (scene, part, [left, top, width, height], mark) => {
    const { format = Numbers.plain } = mark
    const type = typeOf(scene)
    const [size, line] = type
    const room = width - 12
    if (room < 18 || height < line + 6) return
    const words = text
      ? [Round.linesOf(scene, part, '', { format: mark.format }, text)[0]!.text]
      : [part.name, format(part.value)]
    const ink = inkOf(scene, part.series)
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
        {
          ...(ink ? { fill: ink } : haloOf(scene)),
        },
      )
      y += line + 1
    }
  }
}

export declare namespace treemap {
  type Options = {
    /** Moves the words in pixels. */
    readonly dx?: number | undefined
    readonly dy?: number | undefined
    /** Returns the words. Without it, a node has its name and its value. */
    readonly text?: ((words: Words) => string) | undefined
  }
}

/**
 * Writes words at the start of a level rule, or on top of an upright one.
 * Without words, it writes the value of the rule.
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
    /** Another place or paint, such as `Label.place({ position: 'right' })`. */
    readonly place?: Place | undefined
  }
}

/**
 * Fills a pattern such as `{name}: {value}` with the values of a label. A name
 * in braces is `category`, `name`, `percent`, `value`, or a column of the data.
 * A format can follow it, as in `{orders:$,.0f}`.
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
        const { category, format, name, places, row, value } = words
        if (key === 'category') return category
        if (key === 'name') return name
        const cell =
          key === 'value'
            ? value
            : key === 'percent'
              ? shareOf(words)
              : row[key]
        if (typeof cell !== 'number') return `${cell ?? ''}`
        if (Number.isNaN(cell)) return ''
        if (own) return own(cell)
        return key === 'percent'
          ? share(cell)
          : format(cell, key === 'value' ? places : undefined)
      }
    })
  return (words) => parts.map((part) => part(words)).join('')
}

/**
 * Adds a box behind a text. A text can still move, so its box comes after every
 * mark.
 */
function addBox(scene: Scene.Scene, text: Scene.Shape, opacity: number): void {
  // The texts settle first.
  optionalOf(scene)
  if (!scene.boxes) {
    scene.boxes = new Map()
    runLate(scene, () => {
      const { boxes, texts } = scene
      const all = texts.flatMap((own) =>
        boxes!.has(own) ? [boxOf(scene, own), own] : [own],
      )
      texts.splice(0, texts.length, ...all)
    })
  }
  scene.boxes.set(text, opacity)
}

function boxOf(scene: Scene.Scene, text: Scene.Shape): Scene.Shape {
  const [, { transform }, words] = text
  const type = typeOf(scene)
  const { left, low } = extentOf(text, type)
  const [x, y] = [left - 4, low - riseOf(type) - 4]
  const [width, height] = [
    Text.width(words as string, type) + 8,
    riseOf(type) + 8,
  ]
  const fill = veil(scene.theme.background, scene.boxes!.get(text)!)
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
        stack = names[slot!],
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
