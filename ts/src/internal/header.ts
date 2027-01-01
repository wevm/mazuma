/** @module The title, the key number, and its caption. */
import type * as Chart from '../Chart.js'
import type * as Scene from '../Scene.js'
import type * as Summary from '../Summary.js'
import type * as Theme from '../Theme.js'
import * as Text from './text.js'

/**
 * Places the texts above the plot, and leaves `below` under them. It returns
 * the space it uses.
 */
export function placeHeader(
  scene: Scene.Scene,
  heading: Chart.Heading,
  pad: number,
  below: number,
  large: Theme.Type,
  small: Theme.Type,
): number {
  const { theme, width } = scene
  const { label, quiet } = theme
  const { subtitle, summary, title } = heading
  let y = pad
  const push: Summary.Push = (text, type, fill) => {
    if (!text) return
    const [size, line] = type
    Text.write(
      scene,
      Text.fit(text, type, width - pad * 2),
      pad,
      y + line / 2 + size * 0.35,
      type,
      { fill },
    )
    y += line
  }
  const show = summary?.(scene)
  push(title, large, show ? quiet : label)
  const caption = show?.(push)
  push(subtitle || caption, small, quiet)
  return y + (y > pad ? below : 0)
}
