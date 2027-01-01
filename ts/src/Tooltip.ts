/** @module Shows the values at the position that a reader points at. */
import type * as Chart from './Chart.js'
import * as Numbers from './internal/numbers.js'
import { entriesOf } from './internal/scene.js'
import * as Track from './internal/track.js'

/**
 * Shows a panel on top of the card with the active values, and makes the other
 * bars pale.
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
 * @returns A part for `parts` of a chart. It comes before `Keys.create()`.
 */
export function create(): Chart.Part {
  return (stage) => {
    const { root } = stage
    const panel = document.createElement('div')
    let active = -1
    root.style.cssText = 'position:relative;touch-action:pan-y;user-select:none'
    root.prepend(panel)

    stage.select = (index) => {
      const { isLevel, series, sources, theme, width } = stage.scene
      const at = stage.positions[(active = index)] ?? NaN
      let lines = ''
      for (const [, { format = Numbers.plain }, entries] of sources)
        for (const entry of entries) {
          if (entry.shape)
            (
              (root.lastChild as Element).children[entry.shape] as SVGElement
            ).style.cssText =
              // Without a position, the distance is NaN, and no bar is pale.
              `transition:opacity .2s;opacity:${entry.at - at ? 0.32 : 1}`
          // A dot or a cell without a number has its place alone.
          if (entry.at === at && Number.isFinite(entry.value))
            lines += `\n${series[entry.series]?.name ?? ''}  ${format(entry.value)}`
        }
      if (!lines) {
        panel.style.opacity = '0'
        return ''
      }

      // The lines come from a source, and the first one names the position.
      const [base] = sources[0]!
      // The panel moves along its own width, so it never leaves the card. Level
      // bars start on the left, and the panel lies on the right.
      const x = isLevel ? width : Track.px(base, at)
      panel.style.cssText =
        'position:absolute;pointer-events:none;transition:opacity .2s;' +
        'opacity:1;white-space:pre;padding:8px 12px;' +
        `font:13px/18px ${theme.font};color:light-dark(${theme.background});` +
        `translate:calc(${x}px - 100% * ${x / width});` +
        `background:light-dark(${theme.label})`
      return (panel.textContent = base.scale.name(base, at) + lines)
    }

    root.onpointermove = root.onpointerdown = ({ offsetX, offsetY }) =>
      stage.select?.(
        stage.scene.find?.(stage, offsetX, offsetY) ??
          nearestOf(stage, offsetX, offsetY),
      )
    root.onpointerleave = ({ pointerType }) => {
      if (pointerType !== 'touch') stage.select?.(-1)
      // A finger leaves the screen, and the value stays to read it until the
      // next touch.
      else
        addEventListener('pointerdown', () => stage.select?.(-1), {
          capture: true,
          once: true,
        })
    }

    return () => {
      stage.positions = [
        ...new Set(entriesOf(stage.scene).map(({ at }) => at)),
      ].sort((a, b) => a - b)
      stage.select?.(active)
    }
  }
}

/** Returns the place of the position that is nearest to a pointer. */
function nearestOf(stage: Chart.Stage, x: number, y: number): number {
  const { isLevel, sources } = stage.scene
  const far = stage.positions.map((at) =>
    // A position comes from a source.
    Math.abs(Track.px(sources[0]![0], at) - (isLevel ? y : x)),
  )
  return far.indexOf(far.reduce((a, b) => Math.min(a, b), Infinity))
}
