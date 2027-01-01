// Reads what a picture shows, so that two pictures with another markup compare
// as equal.

/**
 * A shape as the browser paints it. Numbers have two decimals, and colors have
 * their opacity.
 */
export type Painted = {
  readonly fill: string
  readonly name: string
  readonly numbers: Readonly<Record<string, number>>
  readonly stroke: string
  readonly text: string
}

const paints = ['fill', 'stop', 'stroke'] as const
const skipped = new Set([
  'class',
  'd',
  'fill',
  'fill-opacity',
  'font-family',
  'role',
  'stop-color',
  'stop-opacity',
  'stroke',
  'stroke-opacity',
  'style',
  'viewBox',
  'xmlns',
])

/**
 * Returns a color with its opacity, from the attributes and the rules of the
 * page.
 */
function colorOf(element: Element, property: (typeof paints)[number]): string {
  const style = getComputedStyle(element)
  const color = property === 'stop' ? style.stopColor : style[property]
  // A gradient or a pattern shows what it holds. Its name depends on the way to
  // write a color.
  const id = /url\("#(.+)"\)/.exec(color)?.[1]
  if (id !== undefined)
    return JSON.stringify(shapesOf(document.getElementById(id)!))
  const [red, green, blue, alpha = 1] = (color.match(/[\d.]+/g) ?? []).map(
    Number,
  )
  if (red === undefined) return 'none'
  const opacity = alpha * Number(style[`${property}Opacity`])
  return `${red} ${green} ${blue} ${opacity.toFixed(2)}`
}

/** Rounds as the text of a picture does. */
const round = (value: number) =>
  (Math.sign(value) * Math.round(Math.abs(value) * 100)) / 100

/**
 * Returns every shape of a picture, without the parts that a reader never sees.
 */
export const read = (picture: Element): readonly Painted[] => shapesOf(picture)

function shapesOf(root: Element): readonly Painted[] {
  // A shape inside a gradient or a pattern counts at the shape that uses it.
  const home = root.closest('defs')
  const shapes = [...root.querySelectorAll('*')].filter(
    (element) =>
      !element.closest('style, title') && element.closest('defs') === home,
  )
  return shapes.map((element) => {
    const numbers = [...element.attributes]
      .filter(({ name, value }) => !skipped.has(name) && Number(value) !== 0)
      .map(({ name, value }) => [name, round(Number(value)) || value] as const)
    return {
      fill: colorOf(element, element.tagName === 'stop' ? 'stop' : 'fill'),
      name: `${element.tagName} ${element.getAttribute('d') ?? ''}`,
      numbers: Object.fromEntries(numbers.sort()) as Record<string, number>,
      stroke: colorOf(element, 'stroke'),
      // A browser shows a tab as a space.
      text: element.children.length
        ? ''
        : (element.textContent ?? '').replaceAll('\t', ' '),
    }
  })
}
