/** @module Lets a reader change the range of a chart. */
import type * as Chart from './Chart.js'
import type * as Control from './Control.js'
import { zoomingOf } from './internal/cut.js'
import { describe, renew, reset, seek } from './internal/explorer.js'
import type { Explorer } from './internal/explorer.js'

/**
 * Lets a reader move the range of `Axes.zoom` with some controls, such as
 * `Explore.create([Control.drag, Control.pinch, Control.wheel])`. It comes
 * after a tooltip, and before `Keys.create`. Without a control, the chart only
 * follows `stage.zoom` and its brush.
 */
export function create(
  controls: readonly Control.Control[],
  options: create.Options = {},
): Chart.Part {
  const { onZoom } = options
  return (stage) => {
    const { root, select } = stage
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
    const explorer: Explorer = {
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

    if (select)
      stage.select = (index, ...rest) => {
        const { isBusy } = explorer
        if (!isBusy) explorer.active = stage.positions[index]
        // The slider of `Keys.create` continues at the active value, also when
        // a range moved it.
        const input = root.querySelector<HTMLInputElement>('input[type=range]')
        if (!isBusy && index >= 0 && input) {
          input.max = `${stage.positions.length - 1}`
          input.value = `${index}`
        }
        return select(isBusy ? -1 : index, ...rest)
      }
    stage.zoom = (range, isMoving) => {
      if (range !== undefined) seek(explorer, range, isMoving)
      return describe(explorer)
    }
    /** What runs after each drawing. The brush brings its handles. */
    let paints: readonly ((() => void) | void)[] | undefined
    root.addEventListener('dblclick', () => {
      if (controls[0] && layer.isConnected) reset(explorer)
    })
    return () => {
      const { brush } = zoomingOf<Control.Brush>(stage.scene)?.options ?? {}
      renew(explorer)
      paints ??= [...controls, ...(brush ? [brush.hold] : [])].map((control) =>
        control(explorer),
      )
      for (const paint of paints) paint?.()
      const { isBusy, row } = explorer
      if (isBusy || row === undefined) return
      explorer.row = undefined
      stage.select!(stage.positions.indexOf(row))
    }
  }
}

export declare namespace create {
  type Options = {
    /** Hears each new range. */
    readonly onZoom?: ((visible: Chart.Visible) => void) | undefined
  }
}
