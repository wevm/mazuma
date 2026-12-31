/** @module Lines and areas around a circle. */
import type { Mark } from '../chart.js'
import { type Point, straight } from '../curve.js'
import * as Around from '../internal/around.js'
import * as Circle from '../internal/circle.js'
import * as Lines from '../internal/lines.js'
import { fade } from '../internal/paint.js'
import * as Round from '../internal/round.js'
import type { Format } from '../internal/numbers.js'
import { symbolOf } from '../internal/symbol.js'
import type { Attributes, Entry } from '../internal/types.js'
import * as Wheel from '../internal/wheel.js'
import { stack } from '../stack.js'

/** Draws one line for each series of a chart with `axes: polar()`. */
export function polarLine(options: polarLine.Options): Mark {
  return (scene) => {
    const known = scene.series.length
    const draw = loops(options, false)(scene)
    for (const [i, series] of scene.series.entries())
      if (i >= known) series.symbol ??= symbolOf(i)
    return draw
  }
}

export declare namespace polarLine {
  type Options = Omit<Lines.Options, 'curve' | 'label' | 'points'> & {
    /** Writes the values in a panel. Without it, they have the format of their axis. */
    readonly format?: Format | undefined
    /** Whether each value has a point. Without it, a line with 24 values or fewer has them. */
    readonly points?: boolean | undefined
  }
}

/** Fills the inside of each line, or the space between two of them in a stack. */
export function polarArea(options: polarArea.Options): Mark {
  const { line = true, ...rest } = options
  return loops({ ...rest, stack: rest.stack ?? stack() }, true, line)
}

export declare namespace polarArea {
  type Options = polarLine.Options & {
    /** Whether the area has a line at its edge. @default true */
    readonly line?: boolean | undefined
  }
}

/** The most values of a line that show a point each. */
const pointsMax = 24

/** Draws the lines and the areas of a mark, one loop for each series. */
function loops(
  options: polarLine.Options,
  isArea: boolean,
  hasEdge = true,
): Mark {
  return (scene) => {
    const disc = Round.open(scene)
    const [source, groupsOf] = Lines.read(scene, options, isArea)
    if (options.format) disc.formats.set(source, options.format)
    return () => {
      const { look = scene.look, points: shown } = options
      const {
        series: all,
        shapes,
        theme: { background, sizes },
      } = scene
      const wheel = disc.wheel!
      const pointOf = ({ at, from, to }: Entry, isEnd: boolean): Point => {
        const far = Wheel.placeOf(wheel, wheel.radius, isEnd ? to : from)
        return Circle.polar(
          wheel.center,
          far,
          Wheel.placeOf(wheel, wheel.angle, at),
        )
      }
      const isStacked = source[2].some(
        ({ from, stack }) => stack !== undefined && from,
      )
      for (const [series, raw] of groupsOf()) {
        const runs = raw.filter(([first]) => first)
        if (!runs[0]) continue
        // A loop without a gap returns to its first point.
        const end = Wheel.isWhole(wheel) && !raw[1] ? 'Z' : ''
        const tops = runs.map((run) =>
          run.map((entry) => {
            const point = pointOf(entry, true)
            entry.box = [...point, 0, 0]
            return point
          }),
        )
        const { fill, hue = series } = all[series]!
        const values = runs.flat()
        const add = (d: string, style: Attributes) =>
          shapes.push(['path', { d, ...style }, undefined, undefined, values])
        if (isArea) {
          const inside = tops.map((run, i) => {
            const lows = runs[i]!.map((entry) =>
              pointOf(entry, false),
            ).reverse()
            const isPoint = lows.every(
              ([x, y]) => x === lows[0]![0] && y === lows[0]![1],
            )
            // The base of a loop turns the other way, so that the middle stays open.
            const back = straight(lows)
            if (end) return `${straight(run)}Z${isPoint ? '' : `${back}Z`}`
            return `${straight(run)}${back.replace('M', 'L')}Z`
          })
          const plain = isStacked
            ? { 'stroke-width': 1, stroke: background, fill }
            : { fill: fade(fill, 0.16) }
          const style = look?.area(scene, series, isStacked) ?? plain
          add(inside.join(''), style)
        }
        if (hasEdge) {
          const d = tops.map((run) => straight(run) + end).join('')
          // The edge of an area has one color, and a gradient crosses the box of a line.
          const box = isArea ? undefined : tops.flat()
          add(d, Lines.penOf(scene, options, series, box))
        }
        if (shown ?? values.length <= pointsMax)
          for (const entry of values) {
            const [x, y] = entry.box!
            const diameter = (sizes?.dot?.size ?? 8) * 0.8
            const edge =
              diameter < 5 ? {} : { 'stroke-width': 1, stroke: background }
            const style = look?.dot(scene, fill, diameter) ?? { ...edge, fill }
            const dot = symbolOf(hue)(x, y, diameter, style)
            dot[4] = [entry]
            entry.dot = shapes.push(dot)
          }
      }
      Around.answer(scene)
    }
  }
}
