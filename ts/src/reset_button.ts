/** @module A button that shows all the data. */
import * as Explorer from './internal/explorer.js'
import { fade } from './internal/paint.js'

/** Shows a button while a part of the data is hidden. */
export function resetButton(words = 'Reset'): Explorer.Control {
  return (explorer) => {
    const { layer, stage } = explorer
    const button = layer.appendChild(document.createElement('button'))
    button.type = 'button'
    button.textContent = words
    button.onclick = () => {
      // The button leaves, and the keys stay in the chart. The slider shows a value with its focus.
      stage.root.querySelector('input')?.focus({ preventScroll: true })
      stage.select?.(-1)
      Explorer.reset(explorer)
      Explorer.say(explorer)
    }
    return () => {
      const {
        plot: [left, top, across],
        theme,
        width,
      } = stage.scene
      const { background, font, label, quiet } = theme
      const pale = Explorer.colorOf(fade(quiet, 0.12))
      // The button lies beside the title, or in the corner of the plot when nothing is above it.
      const [low, right] =
        top < 52 ? [top + 8, width - left - across + 8] : [17, 20]
      button.style.cssText =
        'position:absolute;pointer-events:auto;cursor:pointer;border:0;border-radius:99px;' +
        `padding:5px 12px;top:${low}px;right:${right}px;font:13px/18px ${font};` +
        `color:${Explorer.colorOf(label)};` +
        `background:linear-gradient(${pale},${pale}) ${Explorer.colorOf(background)}`
      button.hidden = Explorer.isWhole(explorer)
      if (button.hidden) button.style.display = 'none'
    }
  }
}
