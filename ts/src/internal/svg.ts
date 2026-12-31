/** @module A scene as SVG text. The output holds no scripts and no external references. */
import type { Paint } from '../theme.js'
import * as Numbers from './numbers.js'
import type { Scene, Shape } from './scene.js'

/** The surroundings that the colors suit. With `auto`, the setting of the reader decides. */
export type Appearance = 'auto' | 'dark' | 'light'

const entities: Readonly<Record<string, string>> = {
  '"': '&quot;',
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
}

/** Makes a text safe inside an element. XML forbids most control characters. */
export const escape = (text: string): string =>
  text.replace(/[\0-\x1f"&<>\ufffe\uffff]/g, (letter) => entities[letter] ?? ' ')

/** Returns a color without its opacity. */
const colorOf = (color: string) => color.slice(0, 7).toUpperCase()

/** Names the class for a dark color. Charts on one page share their classes. */
const classOf = (property: string, [, dark, , opacity = 1]: Paint) =>
  `sg-${property}-${colorOf(dark).slice(1)}-${Math.floor(opacity * 1000 + 0.5)}`

const ruleOf = (property: string, paint: Paint) => {
  const [, dark, , opacity = 1] = paint
  const color = `${property}: ${colorOf(dark)}; ${property}-opacity: ${Numbers.px(opacity)}`
  return ` .${classOf(property, paint)} { ${color} }`
}

/** Writes a scene as one document. */
export function write(scene: Scene, appearance: Appearance = 'auto'): string {
  const { height, shapes, theme, title, width } = scene
  const isAuto = appearance === 'auto'
  const place = appearance === 'dark' ? 1 : 0
  const rules = new Set<string>()

  /** Writes the start of an element. A color needs an opacity and a class beside it. */
  const open = ([name, attributes]: Shape) => {
    const classes: string[] = []
    let text = `<${name}`
    for (const key in attributes) {
      const value = attributes[key]
      if (typeof value === 'object') {
        const opacity = value[place + 2] as number | undefined
        text += ` ${key}="${colorOf(value[place] as string)}"`
        if (opacity! < 1) text += ` ${key}-opacity="${Numbers.px(opacity!)}"`
        classes.push(classOf(key, value))
        // A rule in CSS wins over the attribute with the light color.
        for (const property of ['fill', 'stroke'])
          rules.add(ruleOf(property, value))
      } else if (value !== undefined)
        text += ` ${key}="${typeof value === 'number' ? Numbers.px(value) : escape(value)}"`
    }
    return isAuto && classes[0] ? `${text} class="${classes.join(' ')}"` : text
  }

  const body = shapes.map((shape) => {
    const [name, , content] = shape
    if (content === undefined) return `${open(shape)}/>\n`
    const inside = typeof content === 'object' ? `${open(content)}/>` : escape(content)
    return `${open(shape)}>${inside}</${name}>\n`
  })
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
  return `${root}>\n<title>${escape(title)}</title>\n${isAuto ? style : ''}${body.join('')}</svg>\n`
}
