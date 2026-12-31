/** @module Shows the values at the position that a reader points at. */
import * as Numbers from './internal/numbers.js'
import { entriesOf } from './internal/scene.js'
import * as Track from './internal/track.js'
import type { Part } from './internal/stage.js'

/** Shows a panel above the active values, and makes the other bars pale. */
export const tooltip = (): Part => (stage) => {
  const { root } = stage
  const panel = document.createElement('div')
  let active = -1
  root.style.cssText = 'position:relative;touch-action:pan-y;user-select:none'
  root.append(panel)

  stage.select = (index) => {
    const { scene } = stage
    const { direction, plot, series, sources: [source], width } = scene
    const { base, values: { format = Numbers.plain } } = source!
    const { children } = root.firstChild as Element
    const at = stage.positions[(active = index)]
    const found = entriesOf(scene).filter((entry) => {
      const opacity = entry.at === (at ?? entry.at) ? 1 : 0.32
      if (entry.shape)
        (children[entry.shape + 1] as SVGElement).style.cssText =
          `transition:opacity .2s;opacity:${opacity}`
      return entry.at === at
    })
    panel.style.opacity = found[0] ? '1' : '0'
    if (!found[0]) return ''

    const words = [base.scale.name(base, at!), '']
    for (const { series: i, value } of found) words.push(series[i]!.name, format(value))
    panel.replaceChildren(
      ...words.map((text) => {
        const cell = document.createElement('div')
        cell.textContent = text
        return cell
      }),
    )
    // The panel moves along its own width, so it never leaves the card. It lies above the plot, or
    // above a level bar.
    const [left, top, wide] = found[0].box!
    const x = left + wide / 2
    const y = Math.max((direction ? top : plot[1]) - 8, panel.offsetHeight)
    panel.style.transform = `translate(${x}px,${y}px)translate(${(-x / width) * 100}%,-100%)`
    return words.join()
  }

  root.onpointermove = root.onpointerdown = ({ offsetX, offsetY }) => {
    const { direction, sources: [source] } = stage.scene
    const pointer = direction ? offsetY : offsetX
    const far = (i: number) => Math.abs(Track.px(source!.base, stage.positions[i]!) - pointer)
    stage.select!(stage.positions.reduce((near, _, i) => (far(i) < far(near) ? i : near), 0))
  }
  root.onpointerleave = ({ pointerType }) => {
    const leave = () => stage.select!(-1)
    // A finger leaves the screen, and the value stays to read it until the next touch.
    if (pointerType === 'touch')
      addEventListener('pointerdown', leave, { capture: true, once: true })
    else leave()
  }

  return () => {
    const { background, font, label } = stage.scene.theme
    const all = entriesOf(stage.scene).map(({ at }) => at)
    stage.positions = [...new Set(all)].sort((a, b) => a - b)
    panel.style.cssText =
      'position:absolute;top:0;left:0;pointer-events:none;transition:opacity .2s;' +
      'display:grid;grid:auto/auto auto;gap:4px 20px;padding:8px 12px;' +
      `font:13px/18px ${font};color:light-dark(${background});background:light-dark(${label})`
    stage.select!(active)
  }
}
