/** @module Polar axes in chart files. */
import type { Chart } from '../chart.js'
import { corners } from '../corners.js'
import type { Row, Scale, Theme } from '../internal/types.js'
import { layered } from '../layered.js'
import { polarBar } from '../marks/polar_bar.js'
import { polarLabel } from '../marks/polar_label.js'
import { polarArea, polarLine } from '../marks/polar_line.js'
import { polar as frame } from '../polar.js'
import { number } from '../number.js'
import * as Axes from './axes.js'
import { circleOf, labelOf, refuseValues } from './disc.js'
import * as Lines from './lines.js'
import * as Marks from './marks.js'
import * as Reader from './reader.js'
import type { Context, Found, Kind, Registration } from './registry.js'
import * as Stacks from './stacks.js'
import { wordsOf } from './words.js'

const formatOf = (own: Reader.Reader) => {
  const format = Reader.text(own, 'format')
  return format === undefined ? undefined : number(format)
}

/** Returns the options that lines and areas share. Two points have a straight line between them. */
const loopOf = ({ own, ...found }: Found, context: Context) => {
  const { curve } = own.value
  if (curve !== undefined && curve !== 'linear')
    throw new Reader.FileError(own.place('curve'), 'polar axes join points with straight lines')
  const { connect, points } = Lines.optionsOf({ ...found, own }, context)
  return {
    ...Marks.seriesOf({ ...found, own }, context), connect, format: formatOf(own), points,
    stack: Stacks.read(own),
  }
}

/** Reads the words of a bar. */
function barLabelOf(own: Reader.Reader) {
  const label = own.value['label'] === undefined ? undefined : labelOf(own)
  if (!label) return undefined
  const { dx, dy, offset, position, text } = label
  const insides = {
    center: 'middle', inside: 'middle', inside_end: 'end', inside_start: 'start',
  } as const
  const within = position && Object.hasOwn(insides, position)
    ? insides[position as keyof typeof insides]
    : undefined
  return polarLabel({
    dx, dy, format: formatOf(own), offset, text, within,
  })
}

const kinds: Readonly<Record<string, Kind>> = {
  area: {
    isSeries: true,
    keys: `${Lines.keys} line`,
    read: (found, context) =>
      polarArea({ ...loopOf(found, context), line: Reader.flag(found.own, 'line') }),
  },
  bar: {
    isNamed: true,
    isSeries: true,
    keys: 'background gap group label min_length offset radius size stack width',
    read(found, context) {
      const { own } = found
      return polarBar({
        ...Marks.seriesOf(found, context),
        background: Reader.flag(own, 'background'),
        corners: corners(Reader.number(own, 'radius', 0, 4096)),
        format: formatOf(own),
        gap: Reader.number(own, 'gap', 0, 4096),
        label: barLabelOf(own),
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
    read: (found, context) => polarLine(loopOf(found, context)),
  },
}

/** Reads the marks and the axes. */
function read(
  own: Reader.Reader, theme: Theme, scales: Readonly<Record<string, Scale>>,
): Pick<Chart, 'axes' | 'data' | 'marks'> {
  const { coordinates, data = [], marks } = own.value
  if (!Array.isArray(data)) throw new Reader.FileError('data', 'expected a list of objects')
  const inside = Reader.open(
    coordinates, 'coordinates', 'angle center end inner label_angle outer start type',
  )
  if (inside.value['type'] !== 'polar')
    throw new Reader.FileError('coordinates.type', 'expected polar')
  const opened = Axes.open(own)
  const typeOf = (name: string) => Axes.typeOf(opened, scales, name)
  const all = (marks as readonly unknown[]).map((mark, i) => {
    const path = `marks[${i}]`
    return (mark as Reader.Json | undefined)?.['type'] === 'text'
      ? wordsOf(Reader.open(mark, path, 'dx dy fill layer text type'), theme)
      : Marks.open(data as readonly Row[], mark, path, kinds, typeOf)
  })
  const found = all.filter((mark): mark is Found => 'kind' in mark)
  const isLevel = Marks.isLevel(found)
  const axes = Object.fromEntries(
    ['x', 'y'].map((name) => [
      name, Axes.read(opened.get(name), typeOf(name) ?? Axes.detect(found, name)),
    ]),
  )
  for (const { own } of found) refuseValues(own)
  const context: Context = { found, isLevel, options: {}, theme }
  const layers = all.map((mark) =>
    'kind' in mark
      ? {
          layer: Reader.number(mark.own, 'layer', -1e6, 1e6),
          mark: mark.kind.read(mark, context),
        }
      : mark,
  )
  return {
    axes: frame(axes, {
      ...circleOf(inside),
      angle: Reader.name(inside, 'angle', ['x', 'y']),
      isLevel,
      isSingle: (own.value['tooltip'] as { mode?: string } | undefined)?.mode === 'mark',
      labelAngle: Reader.number(inside, 'label_angle', -720, 720),
      margin: Axes.marginOf(own),
    }),
    data: data as readonly Row[],
    marks: layers[1] ? [layered(...layers)] : [layers[0]!.mark],
  }
}

export const polar: Registration = {
  file: {
    claims: (own) => own.value['coordinates'] !== undefined,
    read: (own, theme, scales) => ({ chart: read(own, theme, scales), finish: () => ({}) }),
  },
}
