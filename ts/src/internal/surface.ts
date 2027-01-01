/** @module The look of a panel, and the words in it. */
import type * as Chart from '../Chart.js'
import type * as Mode from '../Mode.js'
import type * as Scene from '../Scene.js'
import type * as Theme from '../Theme.js'
import { make } from './dom.js'
import { sizeOf } from './sizes.js'

/** Returns a color for CSS. */
export function colorOf(paint: Theme.Paint): string {
  return `light-dark(${paint.slice(0, 2)})`
}

/** Gives the panel the look of the theme. */
export function dress(board: Mode.Board): void {
  const {
    isCallout,
    layer,
    stage: { scene },
    surface,
  } = board
  const { height, theme, width } = scene
  const {
    background,
    edge,
    highlight,
    radius = sizeOf(scene, 'card').radius,
    shadow,
  } = sizeOf(scene, 'tooltip')
  const over =
    'position:absolute;left:0;top:0;pointer-events:none;opacity:0;' +
    `transition:opacity ${sizeOf(scene, 'motion').fade}s;`
  const shade = `rgb(0 0 0/${shadow * 0.13})`
  const back = colorOf(highlight)
  surface.style.cssText =
    `${over}z-index:1;will-change:transform;padding:10px 6px 6px;border-radius:${radius}px;` +
    `color:${colorOf(theme.label)};${fontOf(scene, sizeOf(scene, 'tooltipText'))}background:` +
    (isCallout
      ? `linear-gradient(${back},${back}) ${colorOf(theme.background)};white-space:nowrap;`
      : `${colorOf(background)};`) +
    // The callout of the default theme lies flat on the card.
    (isCallout && !theme.sizes
      ? ''
      : `box-shadow:0 8px 28px ${shade},0 1px 3px ${shade},` +
        `inset 0 0 0 ${edge}px ${theme.sizes ? colorOf(theme.baseline) : back}`)
  layer.style.cssText = `${over}overflow:visible;width:${width}px;height:${height}px;font-family:${theme.font}`
}

/**
 * Writes the values. One is large, a few stand side by side, and others make a
 * list.
 */
export function write(
  board: Mode.Board,
  active: Chart.Active,
  readings: readonly Scene.Reading[],
): void {
  const {
    isCallout,
    stage: { scene },
    surface,
    target: [, chosen],
  } = board
  const { items, title, total } = active
  const { series, theme } = scene
  const isOne = !items[1] && (!!scene.round || !series[1])
  const isLarge = isCallout || isOne
  const type = sizeOf(scene, 'tooltipText')
  const heading = isLarge ? type : sizeOf(scene, 'tooltipTitle')
  const quiet = isLarge ? `color:${colorOf(theme.quiet)};` : ''
  const row = 'display:flex;justify-content:space-between;gap:20px;'
  const number = `font-variant-numeric:tabular-nums;font-family:${theme.numbers ?? 'inherit'};`

  surface.replaceChildren()
  if (isLarge) surface.style.padding = '6px 12px 7px'
  if (title) {
    const style = quiet || `padding:0 8px 6px;${fontOf(scene, heading)}`
    const line = add(surface, row + style, title, heading)
    if (total) add(line, number, total, heading)
  }
  const list = add(
    surface,
    isLarge ? 'display:flex;gap:20px' : 'min-width:148px',
  )
  for (const [i, { name, series: place = -1, text }] of items.entries()) {
    const back = chosen === i ? colorOf(sizeOf(scene, 'tooltip').highlight) : ''
    const line = add(
      list,
      row +
        (isLarge
          ? 'flex-direction:column-reverse;gap:0;'
          : 'padding:4px 8px;') +
        `background:${back}`,
    )
    if (!isOne) {
      const style = `display:flex;align-items:center;gap:6px;${quiet}`
      const label = add(line, style, name, type)
      // A value with a word of its own shows no series.
      if (readings[i]?.name === undefined) {
        const style = 'width:10px;height:10px;overflow:visible'
        label.prepend(
          make([
            'svg',
            { style, viewBox: '-6 -6 12 12' },
            [sampleOf(series[place])],
          ]),
        )
      }
    }
    const large = isOne
      ? 'font-size:20px;line-height:25px;'
      : 'font-size:17px;line-height:22px;'
    const style = number + (isLarge ? `${large}font-weight:600` : '')
    add(line, style, text, type)
  }
}

/** Returns the point of a series. A series without a symbol has a box. */
export function sampleOf(
  series?: Scene.Series,
  more?: Scene.Attributes,
): Scene.Shape {
  const { fill, symbol } = series ?? {}
  const side = 8.86
  const style = { ...more, fill }
  return (
    symbol?.(0, 0, 10, style) ?? [
      'rect',
      { x: -side / 2, y: -side / 2, width: side, height: side, ...style },
    ]
  )
}

/** Adds an element with some words. `type` has the case of their letters. */
function add(
  parent: Element,
  style: string,
  words = '',
  type?: Theme.Type,
): HTMLElement {
  const [, , , , toCase = String] = type ?? []
  const element = document.createElement('div')
  element.style.cssText = style
  element.append(toCase(words))
  parent.append(element)
  return element
}

/** Returns the font of a text for CSS. */
function fontOf(scene: Scene.Scene, type: Theme.Type): string {
  const { theme } = scene
  const [size, line, , style = {}] = type
  const { 'font-family': family = theme.font, 'font-weight': weight = 400 } =
    style
  return `font:${weight} ${size}px/${line}px ${family};`
}
