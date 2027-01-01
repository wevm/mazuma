/** @module Lets a reader change the range of a chart. */
import type * as Axes from './Axes.js'
import type * as Chart from './Chart.js'
import type * as Controls from './Controls.js'
import { zoomingOf } from './internal/cut.js'
import { describe, renew, reset, seek } from './internal/explorer.js'
import type { Explorer } from './internal/explorer.js'

/**
 * Lets a reader move the range of `Axes.zoom` with some controls. It comes
 * after a tooltip, and before `Parts.keys`. Without a control, the chart only
 * follows `stage.zoom` and its brush.
 *
 * @example
 * ```ts
 * import { Axes, Chart, Controls, Marks, Parts } from 'mazuma'
 *
 * const chart = Chart.mount(document.body, {
 *   axes: Axes.zoom({ range: ['Feb', 'Mar'] }),
 *   data: [
 *     { month: 'Jan', visits: 1204 },
 *     { month: 'Feb', visits: 1377 },
 *     { month: 'Mar', visits: 1291 },
 *   ],
 *   marks: [Marks.line({ x: 'month', y: 'visits' })],
 *   parts: [Parts.explore([Controls.drag, Controls.pinch, Controls.wheel])],
 * })
 * ```
 *
 * @param controls - What a reader can do, such as `Controls.drag`.
 * @param options - What hears each new range.
 * @returns A part for `parts` of a chart. Each chart takes its own.
 */
export function create(
  controls: readonly Controls.Control[],
  options: create.Options = {},
): Chart.Part {
  const { onZoom } = options
  return (stage) => {
    const explorer = open(stage, onZoom)
    const { layer } = explorer
    keepPosition(explorer)
    stage.zoom = (range, isMoving) => {
      if (range !== undefined) seek(explorer, range, isMoving)
      return describe(explorer)
    }
    /** What runs after each drawing. The brush brings its handles. */
    let paints: readonly ((() => void) | void)[] | undefined
    stage.root.addEventListener('dblclick', () => {
      if (controls.length && layer.isConnected) reset(explorer)
    })
    return () => {
      const { brush } = zoomingOf<Axes.Brush>(stage.scene)?.options ?? {}
      renew(explorer)
      paints ??= [...controls, ...(brush ? [brush.hold] : [])].map((control) =>
        control(explorer),
      )
      for (const paint of paints) paint?.()
      const { isBusy, row } = explorer
      if (isBusy || row === undefined) return
      explorer.row = undefined
      stage.select?.(stage.positions.indexOf(row))
    }
  }
}

export declare namespace create {
  type Options = {
    /** Hears each new range, from the reader or from the application. */
    readonly onZoom?: ((visible: Chart.Visible) => void) | undefined
  }
}

/** Adds the element of the controls, and returns a range that stands still. */
function open(stage: Chart.Stage, onZoom: create.Options['onZoom']): Explorer {
  const { root } = stage
  const layer = document.createElement('div')
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none'
  Object.assign(root.style, {
    position: 'relative',
    touchAction: 'pan-y',
    userSelect: 'none',
  })
  root.prepend(layer)
  // The controls are no part of the plot, so no tooltip belongs to them.
  layer.onpointerdown = layer.onpointermove = (event) => {
    event.stopPropagation()
    stage.select?.(-1)
  }
  const voice = layer.appendChild(document.createElement('div'))
  voice.ariaLive = 'polite'
  voice.style.cssText =
    'position:absolute;width:1px;height:1px;overflow:hidden;opacity:0'
  return {
    axes: [],
    echoes: [],
    frame: 0,
    goal: [],
    isBusy: false,
    isFollowing: false,
    isHeld: false,
    last: 0,
    layer,
    onZoom,
    position: [],
    rate: 0,
    said: '',
    shown: {},
    speed: [],
    stage,
    voice,
  }
}

/** Keeps the active position during a gesture. A frame shows none. */
function keepPosition(explorer: Explorer): void {
  const { stage } = explorer
  const { root, select } = stage
  if (!select) return
  stage.select = (index, ...rest) => {
    const { isBusy } = explorer
    if (!isBusy) explorer.active = stage.positions[index]
    // The slider of `Parts.keys` continues at the active value, also when a
    // range moved it.
    const input = root.querySelector<HTMLInputElement>('input[type=range]')
    if (!isBusy && index >= 0 && input) {
      input.max = `${stage.positions.length - 1}`
      input.value = `${index}`
    }
    return select(isBusy ? -1 : index, ...rest)
  }
}
