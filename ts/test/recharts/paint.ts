// Makes charts of the TypeScript package from examples whose marks hold
// functions.
import { ChartFile, Mark } from '@wevm/sanguine'
import type { Chart, Scene } from '@wevm/sanguine'
import type { Chart as File } from '../file.js'

type Json = Readonly<Record<string, unknown>>
type Styled = Parameters<typeof Mark.styled>[1]

/**
 * Reads elements from the text of an SVG. The examples write no text between
 * two tags.
 */
export function parse(text: string): readonly Scene.Shape[] {
  const root: Scene.Shape[] = []
  const open: Scene.Shape[][] = [root]
  for (const [, end, name = '', rest = '', isClosed] of text.matchAll(
    /<(\/?)([\w-]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g,
  )) {
    if (end) {
      open.pop()
      continue
    }
    const attributes = Object.fromEntries(
      [...rest.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [
        key,
        value,
      ]),
    )
    const inside: Scene.Shape[] = []
    open.at(-1)!.push([name, attributes, inside])
    if (!isClosed) open.push(inside)
  }
  return root
}

/**
 * Describes a shape as the other package does. Its dots and its slices have
 * their middle in x.
 */
function describe(drawn: Mark.Drawn, type: string) {
  const { center, end = 0, height, outer = 0, type: tag, width } = drawn
  const isPoint = type === 'dot' || (tag !== 'path' && !width)
  const kind = isPoint
    ? 'dot'
    : center
      ? type === 'needle'
        ? type
        : 'slice'
      : type
  const [x, y] = center ?? [drawn.x + width / 2, drawn.y + height / 2]
  const turn = (end * Math.PI) / 180
  return {
    ...drawn,
    ...(isPoint || center
      ? {
          x,
          y,
        }
      : {}),
    tip_x: x + outer * Math.cos(turn),
    tip_y: y - outer * Math.sin(turn),
    type: kind === 'line' || kind === 'area' ? 'path' : kind,
  }
}

/** Puts the functions of a mark around it. */
function wrap(mark: Mark.Mark, { shape, style, type }: Json): Mark.Mark {
  let own = mark
  if (style)
    own = Mark.styled(own, (drawn) => {
      const paint = (style as (drawn: object) => Json | undefined)(
        describe(drawn, type as string),
      )
      const {
        fill_opacity: fillOpacity,
        stroke_width: strokeWidth,
        ...rest
      } = paint ?? {}
      return { ...rest, fillOpacity, strokeWidth } as ReturnType<Styled>
    })
  if (!shape) return own
  return Mark.shaped(own, (drawn) => {
    const text = (shape as (drawn: object) => string | null)(
      describe(drawn, type as string),
    )
    return typeof text === 'string'
      ? [['g', { fill: drawn.colors }, parse(text)]]
      : undefined
  })
}

/**
 * Reads the marks one by one, and the axes together. A file cannot hold the
 * functions.
 */
export function read(file: File): Chart.Chart {
  const marks = file.marks as unknown as readonly Json[]
  const bare = marks.map(
    ({ layer: _, motion: __, shape: ___, style: ____, ...own }) => own,
  )
  const chart = ChartFile.parse({ ...file, marks: bare })
  const all = bare.map((mark, i) => {
    const [own] = ChartFile.parse({ ...file, marks: [mark] }).marks
    const isFixed = !['x', 'y', 'value'].some(
      (key) => typeof mark[key] === 'string',
    )
    return {
      isFixed,
      layer: (marks[i]!['layer'] ?? 0) as number,
      mark: wrap(own!, marks[i]!),
    }
  })
  // Equal layers keep the order of the file, and a constant can name a category
  // of the data.
  const ranks = [...all].sort((a, b) => a.layer - b.layer)
  const sorted = [...all].sort((a, b) => Number(a.isFixed) - Number(b.isFixed))
  const layers = sorted.map((own) => ({
    layer: ranks.indexOf(own),
    mark: own.mark,
  }))
  return { ...chart, marks: [Mark.layered(...layers)] }
}
