/** @module The labels of marks in chart files. */
import type { Words } from '../label.js'
import { type Label, label } from '../label.js'
import { number } from '../number.js'
import { place } from '../place.js'
import { template } from '../template.js'
import * as Reader from './reader.js'

/** The keys of a place, for a label and for a text. */
export const keys = 'anchor background dx dy position rotate'

const positions = [
  'bottom', 'center', 'inside_bottom', 'inside_bottom_left', 'inside_bottom_right', 'inside_left',
  'inside_right', 'inside_top', 'inside_top_left', 'inside_top_right', 'left', 'right', 'top',
] as const

/** Reads the place of words, or nothing when the file does not change it. */
export function placeOf(own: Reader.Reader): place.Options | undefined {
  const { place, value } = own
  if (!keys.split(' ').some((key) => value[key] !== undefined)) return undefined
  const isSpot = Array.isArray(value['position'])
  if (value['anchor'] !== undefined && !isSpot)
    throw new Reader.FileError(place('anchor'), 'an anchor needs a position in pixels')
  const { background } = value
  const box =
    typeof background === 'object'
      ? (Reader.number(
          Reader.open(background, place('background'), 'opacity'), 'opacity', 0, 1,
        ) ?? 1)
      : Reader.flag(own, 'background') ? 1 : undefined
  return {
    anchor: Reader.name(own, 'anchor', ['end', 'middle', 'start']),
    background: box,
    dx: Reader.number(own, 'dx', -4096, 4096),
    dy: Reader.number(own, 'dy', -4096, 4096),
    position: isSpot
      ? Reader.pair(own, 'position', -4096, 4096)
      : Reader.name(own, 'position', positions),
    rotate: Reader.number(own, 'rotate', -360, 360),
  }
}

/** Reads the words of a template, or nothing for an empty one. */
export function wordsOf(own: Reader.Reader, key: string): ((words: Words) => string) | undefined {
  const text = Reader.text(own, key)
  if (!text) return undefined
  if (/\{[^}]*$/.test(text))
    throw new Reader.FileError(own.place(key), 'a brace opens and does not close')
  try {
    return template(text)
  } catch (error) {
    throw new Reader.FileError(own.place(key), (error as Error).message)
  }
}

/** Reads `true`, a template, or an object. It returns nothing for a mark without a label. */
export function optionsOf(own: Reader.Reader): label.Options | undefined {
  const { label } = own.value
  if (label === undefined || label === false) return undefined
  const pattern = Reader.text(own, 'format')
  const format = pattern === undefined ? undefined : number(pattern)
  if (typeof label !== 'object')
    return { format, text: label === true ? undefined : wordsOf(own, 'label') }
  const inside = Reader.open(label, own.place('label'), `${keys} text`)
  const spot = placeOf(inside)
  return { format, place: spot && place(spot), text: wordsOf(inside, 'text') }
}

/** Returns the label of a mark with the `format` of the mark. */
export function labelOf(own: Reader.Reader): Label | undefined {
  const options = optionsOf(own)
  return options && label(options)
}
