/** @module Keeps a chart on the page, and follows the width of its element. */
import type { Chart } from './chart.js'
import * as Dom from './internal/dom.js'
import { layout } from './internal/layout.js'
import type { Stage } from './internal/stage.js'

export declare namespace mount {
  type View = {
    /** Leaves the picture alone, without the parts and their listeners. */
    readonly destroy: () => void
    /** Draws new data. */
    readonly update: (chart: Chart) => void
  }
}

/**
 * Draws a chart in an element, and draws it again at each new width. Its colors follow the property
 * `color-scheme` of the page: with `light dark`, the setting of the reader decides.
 */
export function mount(host: HTMLElement, chart: Chart): mount.View {
  const root = document.createElement('div')
  const stage = { root } as unknown as Stage
  root.append('')
  host.replaceChildren(root)
  const parts = [chart.tooltip, chart.cursor, chart.keys].map((part) => part?.(stage))
  const draw = () => {
    stage.scene = layout(chart, root.clientWidth || 640)
    root.firstChild!.replaceWith(Dom.draw(stage.scene))
    for (const refresh of parts) refresh?.()
  }
  draw()
  const follow = () => root.clientWidth === stage.scene.width || draw()
  // A drawing changes the height too. A browser reports an error for a change inside the observer.
  const observer = new ResizeObserver(() => requestAnimationFrame(follow))
  observer.observe(root)
  return {
    destroy() {
      observer.disconnect()
      root.replaceChildren(root.firstChild!)
    },
    update(next) {
      chart = next
      draw()
    },
  }
}
