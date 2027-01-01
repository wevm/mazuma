/**
 * @module Moves the active position with the keyboard, and speaks its values.
 */
import type * as Chart from './Chart.js'

/**
 * Adds a slider without a look. The browser brings the keys, and a screen
 * reader speaks the values.
 *
 * @example
 * ```ts
 * import { Bar, Chart, Keys, Tooltip } from '@wevm/sanguine'
 *
 * Chart.mount(document.body, {
 *   data: [
 *     { month: 'Jan', revenue: 41200 },
 *     { month: 'Feb', revenue: 38900 },
 *   ],
 *   marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *   parts: [Tooltip.create(), Keys.create()],
 * })
 * ```
 *
 * @returns A part for `parts` of a chart. It comes after a tooltip.
 */
export function create(): Chart.Part {
  return (stage) => {
    const { root } = stage
    const input = document.createElement('input')
    input.type = 'range'
    input.style.cssText =
      'position:absolute;pointer-events:none;width:100%;opacity:0'
    root.prepend(input)
    input.oninput = input.onfocus = () => {
      input.ariaValueText = stage.select?.(Number(input.value)) ?? null
    }
    input.onblur = () => stage.select?.(-1)
    input.onkeydown = (event) => {
      if (event.key === 'Escape') stage.select?.(-1)
      stage.scene.press?.(event)
    }
    return () => {
      input.ariaLabel = stage.scene.title
      input.max = `${stage.positions.length - 1}`
    }
  }
}
