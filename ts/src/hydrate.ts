/** @module Takes over a chart that a server drew. */
import type { Chart, Stage } from './chart.js'
import * as Dom from './internal/dom.js'
import { place } from './internal/layout.js'
import type { Scene } from './internal/types.js'
import type { mount } from './mount.js'

/** Returns the width of a picture from `renderHtml`, or of one that a browser drew. */
function widthOf(picture: Element | null) {
  return Number(
    picture?.getAttribute('viewBox')?.split(' ')[2] ??
      picture?.getAttribute('width'),
  )
}

/** Writes everything that a reader sees. */
function textOf(scene: Scene) {
  const { height, shapes, title } = scene
  return JSON.stringify([
    height,
    title,
    shapes.map((shape) => shape.slice(0, 3)),
  ])
}

/**
 * Makes a chart from `renderHtml` respond to a reader, without a new drawing. An element without a
 * chart receives one, as from `mount`. `update` keeps the picture when nothing in it changes.
 */
export function hydrate(host: HTMLElement, chart: Chart): mount.View {
  const root = (host.firstElementChild ??
    host.appendChild(document.createElement('div'))) as HTMLElement
  const width = () => root.clientWidth || 640
  const picture = root.lastElementChild
  let isKept = widthOf(picture) === width()
  if (!picture) root.append('')
  let frame: number | undefined
  const stage = {
    destroy() {
      observer.disconnect()
      cancelAnimationFrame(frame!)
      // The listeners of the parts leave with the old element, and another start finds the picture.
      const rest = document.createElement('div')
      rest.append(root.lastChild!)
      root.replaceWith(rest)
    },
    draw(next = chart) {
      stage.scene = place((chart = next), width())
      root.lastChild!.replaceWith(Dom.draw(stage.scene))
      refresh()
    },
    // A part that moves the marks lets the ones of the server rest, also at another width.
    isDrawn: !!picture,
    root,
  } as unknown as Stage
  const parts = chart.parts?.map((part) => part(stage))
  const refresh = () => {
    for (const run of parts ?? []) run?.()
  }
  if (isKept) {
    stage.scene = place(chart, width())
    refresh()
  } else stage.draw(chart)
  // A drawing changes the height too. A browser reports an error for a change inside the observer.
  const observer = new ResizeObserver(() => {
    frame = requestAnimationFrame(
      () => root.clientWidth === stage.scene.width || stage.draw(),
    )
  })
  observer.observe(root)
  return {
    destroy: () => stage.destroy(),
    update(next) {
      const scene = place(next, width())
      if (textOf(scene) !== textOf(stage.scene)) return stage.draw(next)
      // The rows and the functions of the chart can be new behind the same picture.
      chart = next
      Object.assign(stage.scene, scene)
      refresh()
    },
  }
}
