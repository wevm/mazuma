/** @module Scans Blood source into items, functions, tests, and comments. Names stay unresolved. */

import * as assert from 'node:assert/strict'

/** A function or a test, with the text of its body. */
export type Block = { body: string; end: number; line: number; name: string; signature: string }

/** A top-level declaration. */
export type Item = { bare: boolean; hidden: boolean; kind: string; line: number; name: string }

/** One paragraph of comment lines. */
export type Comment = { line: number; text: string }

export type Source = {
  /** The text with strings and comments blanked, on the same lines and columns. */
  code: string
  comments: readonly Comment[]
  functions: readonly Block[]
  items: readonly Item[]
  tests: readonly Block[]
  text: string
}

/** Scans one file. */
export function read(text: string): Source {
  const { code, comments } = blank(text)
  const lineOf = lines(code)
  const functions: Block[] = []
  const items: Item[] = []
  const tests: Block[] = []

  const attributes = String.raw`(?:@[\w.]+(?:\([^)\n]*\))?\s+)*`
  const modifiers = String.raw`(?:(?:linear|shareable|extern)\s+)*`
  const kinds = '(fn|struct|enum|const|type|trait|service|layer|test)'
  const declaration = new RegExp(
    String.raw`^( *)${attributes}(?:(pub|priv)\s+)?${modifiers}${kinds}\b[ ]*([\w.#]*)`,
    'gm',
  )
  for (const match of code.matchAll(declaration)) {
    const [whole, indent = '', visibility, kind = '', name = ''] = match
    const line = lineOf(match.index + indent.length)

    if (kind === 'test' || kind === 'fn') {
      const open = bodyStart(code, match.index + whole.length)
      if (open === undefined) continue
      const close = blockEnd(code, open)
      const title =
        kind === 'test'
          ? (/"((?:[^"\\]|\\.)*)"/.exec(text.slice(match.index, open))?.[1] ?? '')
          : name
      const block = {
        body: code.slice(open, close + 1),
        end: lineOf(close),
        line,
        name: title,
        signature: code.slice(match.index, open),
      }
      ;(kind === 'test' ? tests : functions).push(block)
    }
    // Members of a trait, a service, or an `impl` are indented and take no visibility.
    if (!indent && kind !== 'test')
      items.push({ bare: !visibility, hidden: visibility === 'priv', kind, line, name })
  }

  return { code, comments, functions, items, tests, text }
}

/** Counts the assertions and contracts of a function. */
export function asserts(fn: Block): number {
  const count = (part: string, pattern: RegExp) => part.match(pattern)?.length ?? 0
  return count(fn.body, /(?<![\w.])assert\b/g) + count(fn.signature, /\b(?:requires|ensures)\b/g)
}

/** Reports whether a body calls a function by its bare name, or a method through a receiver. */
export function calls(body: string, name: string): boolean {
  const last = name.split('.').at(-1)
  if (!last) return false
  const receiver = name.includes('.')
    ? `(?:\\b${name.replaceAll('.', '\\.')}|\\bself\\.${last})`
    : `(?<![\\w.])${last}`
  return new RegExp(`${receiver}(?:<[^()]*>)?\\(`).test(body)
}

/** Replaces strings and comments with spaces, so that a scan reads only code. */
function blank(text: string): { code: string; comments: Comment[] } {
  const code = [...Array(text.length).keys()].map((index) => text[index] ?? '')
  const comments: Comment[] = []
  const erase = (from: number, to: number) => {
    for (let i = from; i < to; i++) if (code[i] !== '\n') code[i] = ' '
  }
  let line = 1
  let last = 0

  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '\n') line++
    else if (text.startsWith('//', i)) {
      const end = text.indexOf('\n', i) < 0 ? text.length : text.indexOf('\n', i)
      const words = text
        .slice(i, end)
        .replace(/^\/+\s?/, '')
        .trim()
      const previous = comments.at(-1)
      const alone = !text.slice(text.lastIndexOf('\n', i - 1) + 1, i).trim()
      if (previous && alone && last === line - 1 && words) previous.text += ` ${words}`
      else if (words) comments.push({ line, text: words })
      last = words ? line : 0
      erase(i, end)
      i = end - 1
    } else if (char === '"') {
      const end = stringEnd(text, i)
      line += text.slice(i, end).split('\n').length - 1
      erase(i, end)
      i = end - 1
    } else if (char === "'") {
      const literal = /^'(?:\\.[^']*|[^\\'])'/.exec(text.slice(i, i + 12))
      if (!literal) continue
      erase(i, i + literal[0].length)
      i += literal[0].length - 1
    }
  }

  // Positions in the code are positions in the file, which every reported line depends on.
  const blanked = code.join('')
  assert.equal(blanked.length, text.length)
  return { code: blanked, comments }
}

/** Finds the end of a string, through interpolations that hold strings of their own. */
function stringEnd(text: string, start: number): number {
  assert.equal(text[start], '"')
  const raw = text[start - 1] === 'r'
  if (text.startsWith('"""', start)) {
    const end = text.indexOf('"""', start + 3)
    return end < 0 ? text.length : end + 3
  }

  // Each entry is a string, or the depth of braces in an interpolation.
  const open: (number | 'string')[] = ['string']
  for (let i = start + 1; i < text.length; i++) {
    const top = open.at(-1)
    if (top === 'string') {
      if (text[i] === '\\' && !raw) i++
      else if (text[i] === '"') open.pop()
      else if (text.startsWith('${', i) && !raw) {
        open.push(1)
        i++
      }
    } else if (typeof top === 'number') {
      if (text[i] === '"') open.push('string')
      else if (text[i] === '{') open[open.length - 1] = top + 1
      else if (text[i] === '}') {
        if (top === 1) open.pop()
        else open[open.length - 1] = top - 1
      }
    }
    if (!open.length) return i + 1
  }
  return text.length
}

/** Finds the brace that opens a body, past those of `needs`, `fails`, `from`, and `ensures`. */
function bodyStart(code: string, from: number): number | undefined {
  let depth = 0
  for (let i = from; i < code.length; i++) {
    const char = code[i]
    if (char === '(' || char === '[') depth++
    else if (char === ')' || char === ']') depth--
    else if (char === '{' && !depth) {
      if (!/\b(?:needs|fails|from|ensures)\s*$/.test(code.slice(from, i))) return i
      i = blockEnd(code, i)
    } else if (char === '\n' && !depth) {
      // A declaration without a body, such as a trait method, ends before the next item.
      const next = /^\s*(\w*)/.exec(code.slice(i))?.[1] ?? ''
      if (
        /^(?:fn|pub|priv|test|struct|enum|const|type|trait|service|layer|impl|namespace)$/.test(
          next,
        )
      )
        return undefined
    }
  }
  return undefined
}

function blockEnd(code: string, open: number): number {
  assert.equal(code[open], '{')
  let depth = 0
  for (let i = open; i < code.length; i++) {
    if (code[i] === '{') depth++
    else if (code[i] === '}' && !--depth) return i
  }
  return code.length - 1
}

/** Returns a function that maps an offset to its line. */
function lines(code: string): (offset: number) => number {
  const starts = [0]
  for (let i = 0; i < code.length; i++) if (code[i] === '\n') starts.push(i + 1)

  return (offset) => {
    let [low, high] = [0, starts.length - 1]
    while (low < high) {
      const middle = (low + high + 1) >> 1
      if (starts[middle]! <= offset) low = middle
      else high = middle - 1
    }
    return low + 1
  }
}
