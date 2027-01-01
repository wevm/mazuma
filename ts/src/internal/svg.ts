/**
 * @module A scene as SVG text. The output holds no scripts and no external
 * references.
 */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import * as Numbers from './numbers.js'

const entities: Readonly<Record<string, string>> = {
  '"': '&quot;',
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
}

/** Makes a text safe inside an element. XML forbids most control characters. */
export function escape(text: string): string {
  return text.replace(
    /[\0-\x1f"&<>\ufffe\uffff]/g,
    (letter) => entities[letter] ?? ' ',
  )
}

/** Writes a scene as one document. */
export function write(
  scene: Scene.Scene,
  appearance: Chart.Appearance = 'auto',
): string {
  const { height, shapes, theme, title, width, writeServers } = scene
  const isAuto = appearance === 'auto'
  const isDark = appearance === 'dark'
  const rules = new Set<string>()
  const classFor = namerOf(rules)

  /**
   * Writes the start of an element. A color needs an opacity and a class beside
   * it.
   */
  const open = ([name, attributes]: Scene.Shape) => {
    const colors: string[] = []
    let text = `<${name}`
    for (const key in attributes) {
      const value = attributes[key]
      if (typeof value === 'object') {
        const [light, dark, day = 1, night = 1] = value
        const opacity = isDark ? night : day
        text += ` ${key}="${colorOf(isDark ? dark : light)}"`
        if (opacity < 1)
          text += ` ${kindOf(key)}-opacity="${Numbers.px(opacity)}"`
        colors.push(key)
      } else if (value !== undefined)
        text += ` ${key}="${typeof value === 'number' ? Numbers.px(value) : escape(value)}"`
    }
    // The rules have one order, and the classes have the order of the
    // attributes.
    for (const key of ['fill', 'stroke', 'stop-color'])
      if (colors.includes(key)) classFor(key, attributes[key] as Theme.Paint)
    if (!isAuto || !colors[0]) return text
    const names = colors.map((key) =>
      classFor(key, attributes[key] as Theme.Paint),
    )
    return `${text} class="${names.join(' ')}"`
  }

  const element = (shape: Scene.Shape): string => {
    const [name, , content] = shape
    const inside =
      typeof content === 'object'
        ? content.map(element).join('')
        : content && escape(content)
    return `${open(shape)}${inside === undefined ? '/>' : `>${inside}</${name}>`}`
  }
  const drawn = shapes.filter(([name]) => name !== 'defs')
  const body = drawn.map((shape) => `${element(shape)}\n`).join('')
  const [servers, shown] = writeServers?.(scene, open, body) ?? ['', body]
  const root = open([
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      width,
      height,
      viewBox: `0 0 ${Numbers.px(width)} ${Numbers.px(height)}`,
      role: 'img',
      'font-family': theme.font,
    },
  ])
  const style = `<style>@media (prefers-color-scheme: dark) {${[...rules].join('')} }</style>\n`
  const head = `${root}>\n<title>${escape(title)}</title>\n${isAuto ? style : ''}`
  return `${head}${servers}${shown}</svg>\n`
}

/**
 * Returns a function that names the class of a color for dark pages. It adds
 * the rules of each new class.
 */
function namerOf(
  rules: Set<string>,
): (key: string, paint: Theme.Paint) => string {
  // Many shapes share a color, and its class and its rules take long to write.
  const classes = new Map<string, string>()
  return (key, paint) => {
    const id = key + paint.join()
    let name = classes.get(id)
    if (name) return name
    // A rule in CSS wins over the attribute with the light color. A stop has a
    // rule of its own.
    for (const property of key === 'stop-color' ? [key] : ['fill', 'stroke'])
      rules.add(ruleOf(property, paint))
    name = classOf(key, paint)
    classes.set(id, name)
    return name
  }
}

/** Returns a color without its opacity. */
function colorOf(color: string) {
  return color.slice(0, 7).toUpperCase()
}

/** Returns the word for a property in the name of its opacity. */
function kindOf(property: string) {
  return property.replace('-color', '')
}

/** Names the class for a dark color. Charts on one page share their classes. */
function classOf(property: string, paint: Theme.Paint) {
  const [, dark, , opacity = 1] = paint
  return `mz-${kindOf(property)}-${colorOf(dark).slice(1)}-${Math.floor(opacity * 1000 + 0.5)}`
}

function ruleOf(property: string, paint: Theme.Paint) {
  const [, dark, , opacity = 1] = paint
  const pale = `${kindOf(property)}-opacity: ${Numbers.px(opacity)}`
  return ` .${classOf(property, paint)} { ${property}: ${colorOf(dark)}; ${pale} }`
}
