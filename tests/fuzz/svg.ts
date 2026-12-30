// Checks a drawing without a renderer.

/** Returns what is wrong with an SVG, or null. It checks its elements, names, and numbers. */
export function check(svg: string): string | null {
  if (!svg.startsWith('<svg') || !svg.endsWith('</svg>\n')) return 'the answer is not one SVG'
  const known = ['circle', 'line', 'path', 'rect', 'style', 'svg', 'text', 'title']
  const open: string[] = []
  let end = 0
  for (const found of svg.matchAll(/<(\/?)([a-z]*)((?: [a-zA-Z0-9:-]+="[^"<]*")*)(\/?)>/g)) {
    const [whole, close, name = '', attributes = '', empty] = found
    const text = svg.slice(end, found.index)
    if (/[<>]|&(?!(amp|lt|gt|quot);)/.test(text)) return `bad text: ${text.slice(0, 80)}`
    end = found.index + whole.length
    if (!known.includes(name)) return `unknown element ${name}`
    // A color such as #0383E5 looks like an exponent.
    const numbers = attributes.replace(/ (class|fill|font-family|stroke)="[^"]*"/g, '')
    if (/nan|inf|undefined|\de\+?\d{2}/i.test(numbers)) return `bad number: ${whole.slice(0, 160)}`
    // A renderer keeps coordinates in single precision, and loses pixels past about a million.
    const largest = Math.max(0, ...(numbers.match(/\d+/g) ?? []).map(Number))
    if (largest > 1_000_000) return `far away: ${whole.slice(0, 160)}`
    if (close && open.pop() !== name) return `${name} closes another element`
    if (!close && !empty) open.push(name)
  }
  if (svg.slice(end).trim() !== '' || open.length > 0) return 'an element stays open'
  // XML 1.0 forbids control characters.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: The check looks for them.
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(svg)) return 'a control character'
  return null
}
