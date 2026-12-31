/** @module The paint of single shapes, from a function. */
import type { Mark } from './chart.js'
import { type Drawn, each } from './internal/drawn.js'
import { veil } from './internal/paint.js'
import type { Paint } from './internal/types.js'

export type { Drawn } from './internal/drawn.js'

/** A color for light and for dark pages, or one color as text for CSS. */
type Color = Paint | string

/**
 * Paints each shape of a mark with the result of a function, such as
 * `styled(bar({ x: 'month', y: 'profit' }), ({ value }) => value! < 0 ? { fill: 'red' } : {})`. A
 * shape without a result keeps its paint.
 */
export function styled(
  mark: Mark,
  by: (drawn: Drawn) => styled.Style | undefined,
): Mark {
  return each(mark, (drawn, shape) => {
    const {
      dash,
      fill,
      fillOpacity = 1,
      opacity = 1,
      stroke,
      strokeWidth,
    } = by(drawn) ?? {}
    const [name, own, content] = shape
    const attributes = { ...own }
    // The opacity is a part of the color, because a tooltip changes the one of the element.
    const paint = (key: string, share: number, color = own[key]) => {
      if (typeof color === 'object') attributes[key] = veil(color, share)
      else if (color !== undefined) {
        attributes[key] = color
        if (share < 1) attributes[`${key}-opacity`] = `${share}`
      }
    }
    paint('fill', opacity * fillOpacity, fill)
    paint('stroke', opacity, stroke)
    if (dash) attributes['stroke-dasharray'] = dash.join(' ')
    if (strokeWidth !== undefined) attributes['stroke-width'] = strokeWidth
    return [name, attributes, content]
  })
}

export declare namespace styled {
  type Style = {
    /** The lengths of a dash and of the space after it. */
    readonly dash?: readonly number[] | undefined
    readonly fill?: Color | undefined
    readonly fillOpacity?: number | undefined
    readonly opacity?: number | undefined
    readonly stroke?: Color | undefined
    readonly strokeWidth?: number | undefined
  }
}
