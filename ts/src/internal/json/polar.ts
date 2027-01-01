/** @module Polar axes in chart files. */
import * as Axes_ from '../../Axes.js'
import type * as Chart from '../../Chart.js'
import * as Label from '../../Label.js'
import * as Look from '../../Look.js'
import * as Mark from '../../Mark.js'
import * as PolarArea from '../../PolarArea.js'
import * as PolarBar from '../../PolarBar.js'
import * as PolarLine from '../../PolarLine.js'
import * as Scale from '../../Scale.js'
import type * as Theme from '../../Theme.js'
import * as Entries from '../entries.js'
import * as Axes from './axes.js'
import {
  checkRim,
  circleOf,
  labelOf,
  refuseValues,
  refuseZoom,
} from './disc.js'
import type { Label as Words } from './disc.js'
import { formatOf } from './labels.js'
import * as Lines from './lines.js'
import * as Marks from './marks.js'
import * as Reader from './reader.js'
import type { Context, Found, Kind, Registration } from './registry.js'
import * as Rows from './rows.js'
import * as Stacks from './stacks.js'
import * as Ways from './ways.js'
import { wordsOf } from './words.js'

const kinds: Readonly<Record<string, Kind>> = {
  area: {
    isSeries: true,
    keys: `${Lines.keys} line`,
    read: (found, context) =>
      PolarArea.create({
        ...loopOf(found, context),
        line: Reader.flag(found.own, 'line'),
      }),
  },
  bar: {
    isNamed: true,
    isSeries: true,
    keys: `${Marks.shaped} background gap group label min_length radius size stack width`,
    read(found, context) {
      const { own } = found
      return PolarBar.create({
        ...Marks.seriesOf(found, context),
        background: Reader.flag(own, 'background'),
        corners: Look.corners(Reader.number(own, 'radius', 0, 4096)),
        format: formatOf(own),
        gap: Reader.number(own, 'gap', 0, 4096),
        label: barLabelOf(found),
        minLength: Reader.number(own, 'min_length', 0, 4096),
        size: Reader.number(own, 'size', 0.1, 4096),
        stack: Stacks.read(own, Reader.text(own, 'group')),
        width: Reader.number(own, 'width', 0.01, 1),
      })
    },
  },
  line: {
    isSeries: true,
    keys: Lines.keys,
    read: (found, context) => PolarLine.create(loopOf(found, context)),
  },
}

/** Reads a file with polar axes. */
export const polar: Registration = {
  file: {
    claims: (file) => file?.['coordinates'] !== undefined,
    keys: 'coordinates',
    read: (own, theme, scales) => ({
      chart: read(own, theme, scales),
      finish: () => ({}),
    }),
  },
}

/**
 * Returns the options that lines and areas share. Two points have a straight
 * line between them.
 */
function loopOf(found: Found, context: Context) {
  const { own } = found
  Lines.curveOf(own)
  const { curve } = own.value
  if (curve !== undefined && curve !== 'linear')
    throw new Reader.FileError({
      path: own.place('curve'),
      reason: 'polar axes join points with straight lines',
    })
  return {
    ...Marks.seriesOf(found, context),
    connect: Reader.flag(own, 'connect'),
    format: formatOf(own),
    points: Reader.flag(own, 'points'),
    stack: Stacks.read(own),
  }
}

/** The places of a label inside its bar. */
const insides: {
  readonly [
    position in NonNullable<Words['position']>
  ]?: Label.polar.Options['within']
} = {
  center: 'middle',
  inside: 'middle',
  inside_end: 'end',
  inside_start: 'start',
}

/** Reads the words of a bar. */
function barLabelOf(found: Found) {
  const { data, own } = found
  const label =
    own.value['label'] === undefined ? undefined : labelOf(own, data)
  if (!label) return undefined
  const { dx, dy, offset, position, text } = label
  return Label.polar({
    dx,
    dy,
    format: formatOf(own),
    offset,
    text,
    within: position && insides[position],
  })
}

/** Reads a mark on the two axes. */
function markOf(
  mark: unknown,
  path: string,
  data: () => readonly Chart.Row[],
  typeOf: (axis: string) => Scale.Scale | undefined,
): Found {
  const type = Reader.kindOf(mark)
  if (!Object.hasOwn(kinds, type))
    throw new Reader.FileError({
      path: `${path}.type`,
      reason: `'${type}' has no polar form, use area, bar, line, or text`,
    })
  const found = Marks.open(data, mark, path, kinds, typeOf)
  refuseValues(found.own)
  labelOf(found.own)
  return found
}

/** Checks what the angle and the radius permit. */
function check(
  found: readonly Found[],
  names: ReadonlySet<string>,
  angle: 'x' | 'y',
): void {
  if (!names.has('x') || !names.has('y') || names.size > 2)
    throw new Reader.FileError({
      path: 'marks',
      reason: 'polar axes are x and y, and there are no others',
    })
  for (const { isUpright, own } of found) {
    const isAround = isUpright === (angle === 'x')
    if (own.value['type'] !== 'bar' && !isAround)
      throw new Reader.FileError({
        path: own.path,
        reason: 'a line runs around the circle, so its names lie on the angle',
      })
    if (isAround && own.value['size'] !== undefined)
      throw new Reader.FileError({
        path: own.place('size'),
        reason:
          'a bar that grows from the center takes width, a share of its angle',
      })
  }
}

/** Reads the marks and the axes. */
function read(
  own: Reader.Reader,
  theme: Theme.Theme,
  scales: Readonly<Record<string, Scale.Scale>>,
): Pick<Chart.Chart, 'axes' | 'data' | 'marks'> {
  const { data, marks } = own.value
  const inside = openCircle(own)
  const angle = Reader.name(inside, 'angle', ['x', 'y']) ?? 'x'
  const circle = circleOf(inside)
  checkRim(inside, circle)

  const opened = Axes.open(own)
  const typeOf = (name: string) => Axes.typeOf(opened, scales, name)
  let table: readonly Chart.Row[] | undefined
  const rows = () =>
    (table ??= data === undefined ? Rows.absent : Rows.open(data))
  const all = (marks as readonly unknown[]).map((mark, i) => {
    const path = `marks[${i}]`
    return Reader.kindOf(mark) === 'text'
      ? wordsOf(mark, path, theme)
      : markOf(mark, path, rows, typeOf)
  })
  if (table === Rows.absent)
    throw new Reader.FileError({ path: 'data', reason: 'a chart needs data' })
  refuseZoom(own)
  const found = all.filter((mark): mark is Found => 'kind' in mark)
  Axes.check(opened, found)
  // Words in the middle count for both axes, and they alone draw a chart
  // without marks.
  const hasWords = found.length < all.length
  const names = new Set([
    ...found.flatMap(({ axis }) => [axis.x, axis.y]),
    ...(hasWords ? ['x', 'y'] : []),
  ])
  const scaleOf = Axes.scalesOf(found, names, typeOf)
  for (const mark of found) Rows.check(mark, scaleOf)
  Marks.checkBars(found)
  const isLevel = Marks.isLevel(found)
  const axes = Axes.readAll(opened, scaleOf)
  check(found, names, angle)

  const context: Context = { found, isLevel, options: {}, theme }
  const layers = all.map((mark) =>
    'kind' in mark ? layerOf(mark, context) : mark,
  )
  const { mode } = Object(own.value['tooltip']) as { readonly mode?: unknown }
  return {
    axes: Axes_.polar(axes, {
      ...circle,
      angle,
      isLevel,
      isSingle: mode === 'mark',
      labelAngle: Reader.number(inside, 'label_angle', -720, 720),
      margin: Axes.marginOf(own),
    }),
    data: table ?? [],
    marks: [
      ...(hasWords ? [openAxes(!found[0])] : []),
      ...(layers[1]
        ? [Mark.layered(...layers)]
        : layers.map(({ mark }) => mark)),
    ],
  }
}

/** Opens the options of the circle. */
function openCircle(own: Reader.Reader): Reader.Reader {
  const { coordinates } = own.value
  const inside = Reader.open(
    coordinates,
    'coordinates',
    'angle center end inner label_angle outer start type',
  )
  if (Reader.text(inside, 'type') === 'polar') return inside
  throw new Reader.FileError({
    path: 'coordinates.type',
    reason: 'expected polar',
  })
}

/** Reads a mark with its layer. */
function layerOf(found: Found, context: Context): Mark.layered.Layer {
  return {
    layer: Reader.number(found.own, 'layer', -1e6, 1e6),
    mark: Ways.read(found, context),
  }
}

/**
 * Draws nothing, and adds the two axes around the words in the middle. Words
 * alone also have a grid.
 */
function openAxes(isAlone: boolean): Mark.Mark {
  return (scene) => {
    for (const name of ['x', 'y']) {
      const track = Entries.trackOf(scene, name, Scale.linear)
      if (isAlone) Object.assign(track, { grid: track.grid ?? true })
    }
    return () => {}
  }
}
