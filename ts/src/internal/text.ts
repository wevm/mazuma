/** @module Text in the system font: its width, and its place in the picture. */
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { px } from './numbers.js'

/**
 * Widths of San Francisco from the space to the tilde. A browser on macOS
 * measured them at 11 pixels. The digits of a number have equal widths.
 */
export const regular = /*#__PURE__*/ read(
  '7z8tdfhohopvjx8fasasdaho8fda8f8nhohohohohohohohohoho8f8fhohohoefpoiwifk2kcgqg2kwks7lf4ihfy' +
    'ogksllhtllibhvhskniwr2j1idikas8nashofbe2fih8fph8g1a8h3gi7170f977ocgdglh4h3b0ega9gdf8loeqf9' +
    'f5as7dasho',
)

/** The same widths for semibold and bold text, at 17 pixels. */
export const semibold = /*#__PURE__*/ read(
  '6o8se9hkhkr1jo8hasascnhk8hcn8h8bhtd2gthihzhbhvgbi2hv8h8hhkhkhkedozj4i8jnjvgcfokako7offijfk' +
    'o6kel0hnl0i7hphek7iwqyj3ihhyas8bashkf9d7fch2fdh2fqaagwgg6w6wfg74omgbg9gxgxb2edaegbf4m6ewfe' +
    'esas78ashk',
)

/** Returns the width of a line in pixels. */
export function width(line: string, type: Theme.Type): number {
  const [size, , letters = regular] = type
  let total = 0
  for (const letter of line) total += advance(letter, letters)
  return (total * size) / 1000
}

/** Returns the line, or as much of it as fits with an ellipsis. */
export function fit(line: string, type: Theme.Type, limit: number): string {
  const [size, , letters = regular] = type
  let used = 0
  let start = ''
  for (const letter of line) {
    used += advance(letter, letters)
    // The ellipsis needs space too.
    if (used <= (limit * 1000) / size - letters(0x2026)) start += letter
  }
  if ((used * size) / 1000 <= limit) return line
  return start && `${start.trim()}…`
}

/**
 * Returns a text with its tail. A long text loses its end, and the tail stays
 * whole.
 */
export function shorten(
  line: string,
  tail: string,
  type: Theme.Type,
  limit: number,
): string {
  return fit(line, type, Math.max(limit - width(tail, type), 1)) + tail
}

/**
 * Returns the lines of a text that continues below when it is too wide. A word
 * stays whole.
 */
export function wrap(
  text: string,
  type: Theme.Type,
  limit: number,
): readonly string[] {
  const lines: string[] = []
  let line = ''
  for (const [i, word] of text.split(' ').entries()) {
    const longer = i ? `${line} ${word}` : word
    // The start of a line is never empty.
    if (line && width(longer, type) > limit) {
      lines.push(line)
      line = word
    } else line = longer
  }
  return [...lines, line]
}

/** Turns a text around its place. */
export function turn(angle: number, x: number, y: number): string {
  return `rotate(${[angle, x, y].map(px).join(' ')})`
}

/** Adds a text to the picture. */
export function write(
  scene: Scene.Scene,
  text: string,
  x: number,
  y: number,
  type: Theme.Type,
  more: Scene.Attributes,
): void {
  scene.texts.push([
    'text',
    { x, y, 'font-size': type[0], ...type[3], ...more },
    text,
    type,
  ])
}

/**
 * Reads a table with two digits in base 36 for each letter from the space to
 * the tilde.
 */
function read(table: string): Theme.Letters {
  return (code) =>
    parseInt(table.slice(code * 2 - 64, code * 2 - 62), 36) || 680
}

/**
 * Returns the width of one letter. Letters outside the table are squares, or as
 * wide as an A.
 */
function advance(letter: string, letters: Theme.Letters): number {
  // A letter of a text has at least one unit.
  const code = letter.codePointAt(0)!
  if (code < 32) return 0
  return (code < 0x1e00 ? code >= 0x1100 : code >= 0x2e80)
    ? 1050
    : letters(code)
}
