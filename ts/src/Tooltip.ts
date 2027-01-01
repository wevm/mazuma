/** @module Shows the values at the position that a reader points at. */
import type * as Chart from './Chart.js'
import * as Numbers from './internal/numbers.js'
import { entriesOf } from './internal/scene.js'
import * as Track from './internal/track.js'

/**
 * Shows a panel on top of the card with the active values, and makes the other
 * bars pale.
 */
export function create(): Chart.Part {
  return (stage) => {
    const { root } = stage
    const panel = document.createElement('div')
    let active = -1
    root.style.cssText = 'position:relative;touch-action:pan-y;user-select:none'
    root.prepend(panel)

    stage.select = (index) => {
      // A chart of words alone has no source.
      const { isLevel, series, sources, width } = stage.scene
      const at = stage.positions[(active = index)]
      const lines: string[] = []
      for (const [, { format = Numbers.plain }, entries] of sources)
        for (const entry of entries) {
          if (entry.shape)
            (
              (root.lastChild as Element).children[entry.shape] as SVGElement
            ).style.cssText =
              `transition:opacity .2s;opacity:${entry.at === (at ?? entry.at) ? 1 : 0.32}`
          // A dot or a cell without a number has its place alone.
          if (entry.at === at && entry.value === entry.value)
            lines.push(
              `${series[entry.series]?.name ?? ''}  ${format(entry.value)}`,
            )
        }
      panel.style.opacity = lines[0] ? '1' : '0'
      if (!lines[0]) return ''

      const [base] = sources[0]!
      panel.textContent = [base.scale.name(base, at!), ...lines].join('\n')
      // The panel moves along its own width, so it never leaves the card. Level
      // bars start on the left, and the panel lies on the right.
      const x = isLevel ? width : Track.px(base, at!)
      panel.style.translate = `calc(${x}px - 100% * ${x / width})`
      return panel.textContent
    }

    root.onpointermove = root.onpointerdown = ({ offsetX, offsetY }) => {
      const { isLevel, sources } = stage.scene
      const far = (i: number) =>
        Math.abs(
          Track.px(sources[0]![0], stage.positions[i]!) -
            (isLevel ? offsetY : offsetX),
        )
      stage.select!(
        stage.scene.find?.(stage, offsetX, offsetY) ??
          stage.positions.reduce(
            (near, _, i) => (far(i) < far(near) ? i : near),
            0,
          ),
      )
    }
    root.onpointerleave = ({ pointerType }) => {
      const leave = () => stage.select!(-1)
      // A finger leaves the screen, and the value stays to read it until the
      // next touch.
      if (pointerType === 'touch')
        addEventListener('pointerdown', leave, { capture: true, once: true })
      else leave()
    }

    return () => {
      const { background, font, label } = stage.scene.theme
      stage.positions = [
        ...new Set(entriesOf(stage.scene).map(({ at }) => at)),
      ].sort((a, b) => a - b)
      panel.style.cssText =
        'position:absolute;pointer-events:none;transition:opacity .2s;' +
        'white-space:pre;padding:8px 12px;' +
        `font:13px/18px ${font};color:light-dark(${background});background:light-dark(${label})`
      stage.select!(active)
    }
  }
}
