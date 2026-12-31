/** @module Keeps a chart on the page, and follows the width of its element. */
import type { Chart } from './chart.js'
import type { Stage } from './chart.js'
import * as Dom from './internal/dom.js'
import { place } from './internal/layout.js'

export declare namespace mount {
  type View = {
    /** Leaves the picture alone, without the parts and their listeners. */
    readonly destroy: () => void
    /** Draws new data. The parts stay the ones of the first chart. */
    readonly update: (chart: Chart) => void
  }
}

/**
 * Draws a chart in an element, and draws it again at each new width. Its colors follow the property
 * `color-scheme` of the page: with `light dark`, the setting of the reader decides.
 */
export function mount(host: HTMLElement, chart: Chart): mount.View {
  const root = document.createElement('div')
  const draw = (next = chart) => {
    chart = next
    stage.scene = place(chart, root.clientWidth || 640)
    root.lastChild!.replaceWith(Dom.draw(stage.scene))
    for (const refresh of parts ?? []) refresh?.()
  }
  const stage = { draw, root } as unknown as Stage
  root.append('')
  host.replaceChildren(root)
  const parts = chart.parts?.map((part) => part(stage))
  draw()
  let frame = 0
  // A drawing changes the height too. A browser reports an error for a change inside the observer.
  const observer = new ResizeObserver(() => {
    frame = requestAnimationFrame(() => root.clientWidth === stage.scene.width || draw())
  })
  observer.observe(root)
  return {
    destroy() {
      observer.disconnect()
      cancelAnimationFrame(frame)
      root.replaceChildren(root.lastChild!)
    },
    update: draw,
  }
}
