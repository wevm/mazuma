/** @module The shapes of a mark for the functions of an app. */
import type * as Chart from '../Chart.js'
import type * as Mark from '../Mark.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'

/**
 * A moment of a motion: whether the chart appears now, and the share of the way
 * from 0 to 1.
 */
export type Moving = { readonly isEntry: boolean; readonly progress: number }

/** A shape on its way. */
export type Moment = {
  /** The present numbers and the present path. */
  readonly attributes: Scene.Attributes
  readonly element: Element
  readonly isGone: boolean
  readonly motion: Moving
  /** The scene on the page. A shape that leaves comes from the last one. */
  readonly scene: Scene.Scene
}

/**
 * A shape in place of the one of a mark. A motion moves the numbers of that
 * one, and draws it.
 */
export type Own = Scene.Shape & {
  readonly own?:
    | {
        readonly base: Scene.Shape
        readonly draw: (moment: Moment) => Scene.Shape | undefined
      }
    | undefined
}

/**
 * Changes a shape, or keeps it with `undefined`. `place` is its place in the
 * picture, from 0.
 */
export type Change = (
  drawn: Mark.Drawn,
  shape: Scene.Shape,
  place: number,
  moment?: Moment,
) => Scene.Shape | undefined

/**
 * Runs a function for each shape of a mark, after the mark has drawn all of
 * them. `isOwn` states that it draws another shape, and not only another paint.
 * It then runs in each frame of a motion.
 */
export function each(
  mark: Mark.Mark,
  change: Change,
  isOwn = false,
): Mark.Mark {
  return (scene) => {
    const { shapes, sources } = scene
    const first = sources.length
    const draw = mark(scene)
    const own = sources.slice(first)
    return () => {
      const start = shapes.length
      draw()
      const entries = new Map(
        own.flatMap(([, , all]) => all.map((entry) => [entry.shape, entry])),
      )
      const rows = new Map(
        own.flatMap(([, , , , , data = scene.data]) =>
          data.map((row, i) => [row, i]),
        ),
      )
      for (const [i, shape] of shapes.entries()) {
        const entry = entries.get(i + 1)
        const values = entry ? [entry] : shape[4]
        // The area behind the bars shows no value, and a gradient is no shape.
        const isExtra =
          shape[0] === 'defs' || ((own[0] || scene.disc) && !values)
        if (i < start || isExtra) continue
        // A clipped path lies in a document of its own.
        const [inner = shape] =
          shape[0] === 'svg' ? (shape[2] as readonly Scene.Shape[]) : []
        const next = change(describe(scene, inner, values, rows), inner, i)
        if (!next) continue
        const [tag, base] = inner
        const draw = (moment: Moment) => {
          const shape = [tag, { ...base, ...moment.attributes }] as Scene.Shape
          const drawn = {
            ...describe(scene, shape, values, rows),
            motion: moment.motion,
          }
          return change(drawn, inner, i, moment)
        }
        const [name, attributes, content] =
          inner === shape ? next : [...shape.slice(0, 2), [next]]
        const outer = [
          name,
          attributes,
          content,
          undefined,
          shape[4],
        ] as Scene.Shape
        shapes[i] = outer
        if (isOwn)
          Object.assign(inner === shape ? outer : next, {
            own: { base: inner, draw },
          })
      }
    }
  }
}

function describe(
  scene: Scene.Scene,
  shape: Scene.Shape,
  values: readonly Scene.Entry[] = [],
  rows: ReadonlyMap<Chart.Row, number>,
): Mark.Drawn {
  const [type, attributes] = shape
  const [first, second] = values
  const entry = second ? undefined : first
  const [x, y, width, height] = entry?.box ?? boxOf(attributes) ?? scene.plot
  const paints = [attributes['fill'], attributes['stroke']]
  return {
    colors: paints.find((paint) => typeof paint === 'object') as
      | Theme.Paint
      | undefined,
    d: attributes['d'] as string | undefined,
    datum: entry?.row,
    from: entry?.from,
    height,
    label: entry?.index === undefined ? undefined : entry.field,
    // A cell without a number belongs to no series.
    name: first && scene.series[first.series]?.name,
    row: entry && (entry.index ?? rows.get(entry.row)),
    to: entry?.to,
    type,
    value: entry?.value,
    width,
    x,
    y,
    ...entry?.slice,
  }
}

/** Returns the box of a rule. */
function boxOf(attributes: Scene.Attributes) {
  const { x1, x2, y1, y2 } = attributes
  if (x1 === undefined) return undefined
  const [left, right, top, low] = [x1, x2, y1, y2] as [
    number,
    number,
    number,
    number,
  ]
  const [width, height] = [Math.abs(right - left), Math.abs(low - top)]
  return [Math.min(left, right), Math.min(top, low), width, height] as const
}
