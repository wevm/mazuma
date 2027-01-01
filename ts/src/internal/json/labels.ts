/** @module The labels of marks in chart files. */
import type * as Chart from '../../Chart.js'
import * as Format from '../../Format.js'
import * as Label from '../../Label.js'
import * as Reader from './reader.js'
import * as Rows from './rows.js'

/** The keys of a place, for a label and for a text. */
export const keys = 'anchor background dx dy position rotate'

const positions = [
  'bottom',
  'center',
  'inside_bottom',
  'inside_bottom_left',
  'inside_bottom_right',
  'inside_left',
  'inside_right',
  'inside_top',
  'inside_top_left',
  'inside_top_right',
  'left',
  'right',
  'top',
] as const

/** What the pattern of a number looks like. */
const sample = 'expected a pattern such as "$,.2f", ".0%", or "~s"'
/** What a place in pixels takes. */
export const pixels = 'expected pixels from -4096 to 4096'
const near = 'expected a place such as top, center, or inside_top'

/** Reads the place of words, or nothing when the file does not change it. */
export function placeOf(own: Reader.Reader): Label.place.Options | undefined {
  const { place, value } = own
  if (!keys.split(' ').some((key) => value[key] !== undefined)) return undefined
  const isSpot = Array.isArray(value['position'])
  if (value['anchor'] !== undefined && !isSpot)
    throw new Reader.FileError({
      path: place('anchor'),
      reason: 'an anchor needs a position in pixels',
    })
  const background = boxOf(own)
  return {
    anchor: Reader.name(own, 'anchor', ['end', 'middle', 'start']),
    background,
    dx: Reader.number(own, 'dx', -4096, 4096),
    dy: Reader.number(own, 'dy', -4096, 4096),
    position: isSpot
      ? Reader.pair(own, 'position', -4096, 4096, pixels)
      : Reader.name(own, 'position', positions, near),
    rotate: Reader.number(own, 'rotate', -360, 360),
  }
}

/**
 * Reads the words of a template, or nothing for an empty one. The first label
 * reports a mistake, because only a label needs the columns of `rows`. `path`
 * is the place of the template.
 */
export function wordsOf(
  own: Reader.Reader,
  key: string,
  rows: readonly Chart.Row[],
  path = own.place(key),
): ((words: Label.Words) => string) | undefined {
  const text = Reader.text(own, key)
  if (!text) return undefined
  let write: ((words: Label.Words) => string) | undefined
  return (words) => {
    // A wrong pattern of the mark is a mistake, also when no word of the
    // template needs it.
    if (!write) words.format(0)
    return (write ??= fill(text, rows, path))(words)
  }
}

/** The names of a template that are no columns. */
const known = ['category', 'name', 'percent', 'value']

/**
 * Reads the pattern for the numbers of a mark. The first number reports a wrong
 * one, because a chart that writes no number of the mark does not need it.
 */
export function formatOf(own: Reader.Reader): Format.Format | undefined {
  const pattern = Reader.text(own, 'format')
  if (pattern === undefined) return undefined
  let format: Format.Format | undefined
  return (...input) => (format ??= parse(own, pattern))(...input)
}

/**
 * Reads `true`, a template, or an object. It returns nothing for a mark without
 * a label.
 */
export function optionsOf(
  own: Reader.Reader,
  rows: readonly Chart.Row[],
): Label.create.Options | undefined {
  const { label } = own.value
  if (label === undefined || label === false) return undefined
  const format = formatOf(own)
  if (label === null || typeof label === 'number' || Array.isArray(label))
    throw new Reader.FileError({
      path: own.place('label'),
      reason: 'expected true, text, or an object',
    })
  if (typeof label !== 'object')
    return {
      format,
      text: label === true ? undefined : wordsOf(own, 'label', rows),
    }
  const inside = Reader.open(label, own.place('label'), `${keys} text`)
  const spot = placeOf(inside)
  return {
    format,
    place: spot && Label.place(spot),
    text: wordsOf(inside, 'text', rows, inside.path),
  }
}

/** Returns the label of a mark with the `format` of the mark. */
export function labelOf(
  own: Reader.Reader,
  rows: readonly Chart.Row[],
): Label.Label | undefined {
  const options = optionsOf(own, rows)
  return options && Label.create(options)
}

/** Reads the opacity of the box behind the words, or nothing without a box. */
function boxOf(own: Reader.Reader): number | undefined {
  const { background } = own.value
  if (
    !background ||
    typeof background !== 'object' ||
    Array.isArray(background)
  )
    return Reader.flag(own, 'background') ? 1 : undefined
  const inside = Reader.open(background, own.place('background'), 'opacity')
  return Reader.number(inside, 'opacity', 0, 1) ?? 1
}

/**
 * Turns a template into a function. A name that is no word of the template is a
 * column.
 */
function fill(
  text: string,
  rows: readonly Chart.Row[],
  path: string,
): (words: Label.Words) => string {
  for (const [, name = '', end] of text.matchAll(/\{([^:}]*)[^}]*(\}?)/g)) {
    if (!end)
      throw new Reader.FileError({
        path,
        reason: 'a brace opens and does not close',
      })
    if (!known.includes(name)) Rows.find(rows, name, path)
  }
  try {
    return Label.template(text)
  } catch {
    throw new Reader.FileError({ path, reason: sample })
  }
}

function parse(own: Reader.Reader, pattern: string): Format.Format {
  try {
    return Format.number(pattern)
  } catch {
    throw new Reader.FileError({ path: own.place('format'), reason: sample })
  }
}
