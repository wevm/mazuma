/** @module Text in the system font: its width, and its place in the picture. */
import type { Scene, Shape } from './scene.js'

/**
 * Widths of San Francisco from the space to the tilde, in thousandths of the font size. Each letter
 * has two digits in base 36. A browser on macOS measured them at 11 pixels. The digits of a number
 * have equal widths.
 */
export const regular =
  '7z8tdfhohopvjx8fasasdaho8fda8f8nhohohohohohohohohoho8f8fhohohoefpoiwifk2kcgqg2kwks7lf4ihfy' +
  'ogksllhtllibhvhskniwr2j1idikas8nashofbe2fih8fph8g1a8h3gi7170f977ocgdglh4h3b0ega9gdf8loeqf9' +
  'f5as7dasho'

/** The same widths for semibold and bold text, at 17 pixels. */
export const semibold =
  '6o8se9hkhkr1jo8hasascnhk8hcn8h8bhtd2gthihzhbhvgbi2hv8h8hhkhkhkedozj4i8jnjvgcfokako7offijfk' +
  'o6kel0hnl0i7hphek7iwqyj3ihhyas8bashkf9d7fch2fdh2fqaagwgg6w6wfg74omgbg9gxgxb2edaegbf4m6ewfe' +
  'esas78ashk'

/** Returns the width of one letter. Letters outside the table are squares, or as wide as an A. */
function advance(letter: string, widths: string): number {
  const code = letter.codePointAt(0)!
  if (code < 32) return 0
  if (code >= 0x1100 && (code < 0x1e00 || code >= 0x2e80)) return 1050
  const at = code * 2 - 64
  return parseInt(widths.slice(at, at + 2), 36) || 680
}

/** Returns the width of a line in pixels. */
export function width(line: string, size: number, widths = regular): number {
  let total = 0
  for (const letter of line) total += advance(letter, widths)
  return (total * size) / 1000
}

/** Returns the line, or as much of it as fits with an ellipsis. */
export function fit(line: string, size: number, limit: number, widths = regular): string {
  if (width(line, size, widths) <= limit) return line
  let room = (limit * 1000) / size - 680
  let start = ''
  for (const letter of line) {
    room -= advance(letter, widths)
    if (room >= 0) start += letter
  }
  return start && `${start.trim()}…`
}

/** Adds a text to the picture. */
export function write(
  { texts }: Scene, text: string, x: number, y: number, size: number, style: Shape[1],
): void {
  texts.push(['text', { x, y, 'font-size': size, ...style }, text])
}
