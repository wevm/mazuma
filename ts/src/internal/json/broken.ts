/**
 * Finds the first mistake in a text that is no JSON. Each engine describes it
 * in its own words.
 * @module
 */

/**
 * A value without parts. The place of a mistake inside a text is the start of
 * the text.
 */
const word =
  /"(?:[^"\\\0-\x1f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"|[^\s",[\]{}][^ \t\n\r,\]}]*/y
const plain =
  /^(?:null|true|false|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|".*)$/s

/**
 * Returns the line and the column of the first mistake, from 1. A column counts
 * bytes.
 */
export function find(text: string): readonly [line: number, column: number] {
  const before = text.slice(0, placeOf(text))
  const last = before.slice(before.lastIndexOf('\n') + 1)
  return [before.split('\n').length, new TextEncoder().encode(last).length + 1]
}

function placeOf(text: string): number {
  const open: string[] = []
  let at = 0
  /** Moves past spaces, and returns the letter there. */
  const next = () => {
    while (/[ \t\n\r]/.test(text[at] ?? '')) at++
    return text[at]
  }
  /** Moves past a word. It returns false when there is none. */
  const pass = (isKey: boolean) => {
    word.lastIndex = at
    const [own = ''] = word.exec(text) ?? []
    if (!plain.test(own) || (isKey && own[0] !== '"')) return false
    at += own.length
    return true
  }
  const passKey = () => {
    next()
    if (!pass(true) || next() !== ':') return false
    at++
    return true
  }
  for (;;) {
    const first = next()
    if (first === '{' || first === '[') {
      const end = first === '{' ? '}' : ']'
      at++
      if (next() !== end) {
        open.push(end)
        if (first === '{' && !passKey()) return at
        continue
      }
      at++
    } else if (!pass(false)) return at
    // The value can be the last one of its list, and that list can end another
    // one.
    while (open[0] && next() === open.at(-1)) {
      at++
      open.pop()
    }
    if (next() !== ',' || !open[0]) return at
    at++
    if (open.at(-1) === '}' && !passKey()) return at
  }
}
