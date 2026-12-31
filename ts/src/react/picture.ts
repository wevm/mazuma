/** @module The first picture of a chart from a server. The bundle of a browser holds no copy. */
import type { Chart } from '../chart.js'
import * as Markup from '../internal/markup.js'
import { layout } from '../layout.js'
import type * as Browser from './picture.browser.js'
import { slotsOf } from './shaped.js'
import { toText } from './to_text.js'

/** Draws a chart as HTML, with the elements of the app inside. */
export const picture: typeof Browser.picture = (chart: Chart) => {
  const scene = layout(chart)
  const slots = new Map(
    [...slotsOf(scene)].map(([place, { node }]) => [scene.shapes[place], node]),
  )
  return Markup.write(scene, (shape) =>
    slots.has(shape) ? toText(slots.get(shape)) : undefined,
  )
}
