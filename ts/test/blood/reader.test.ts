import { expect, test } from 'vite-plus/test'
import * as Command from '../command.js'

/** Draws a chart file with these texts in it. */
const draw = (title: string, more = '') =>
  Command.draw(
    ['-', '--appearance', 'light'],
    `{${more}"title": ${title}, "data": [{ "x": "a", "y": 1 }],
      "marks": [{ "type": "bar", "x": "x", "y": "y" }]}`,
  )

test('the last value wins when a chart file repeats a key', () => {
  expect(draw('"Second"', '"title": "First", ')).toBe(draw('"Second"'))
})

test.each([
  ['a slash', '"a\\/b"', '"a/b"'],
  ['a letter by its number', '"caf\\u00e9"', '"café"'],
  ['a letter in two halves', '"\\ud83d\\ude00"', '"😀"'],
  ['a half of a letter', '"\\ud83d!"', '"\ufffd!"'],
])('a title holds %s', (_, escaped, plain) => {
  expect(draw(escaped)).toBe(draw(plain))
})

test.each([
  ['a number with a zero in front', '01', 1, 11],
  ['an escape that JSON does not have', '"\\x"', 1, 11],
  ['a text that ends too late', '"Sales', 1, 20],
  ['a word that JSON does not have', '\n  yes', 2, 3],
])('a chart file with %s names the place', (_, title, line, column) => {
  expect(() => draw(title)).toThrow(
    `invalid JSON at line ${line}, column ${column}`,
  )
})
