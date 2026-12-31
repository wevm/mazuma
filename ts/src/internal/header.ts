/** @module The title, the key number, and its caption. */
import * as Text from './text.js'
import type { Heading, Push, Scene } from './types.js'

/** Places the texts above the plot, and leaves `below` under them. It returns the space it uses. */
export function placeHeader(
  scene: Scene,
  heading: Heading,
  pad: number,
  below: number,
  large: Text.Type,
  small: Text.Type,
): number {
  const { subtitle, summary, title } = heading
  const {
    theme: { label, quiet },
    width,
  } = scene
  let y = pad
  const push: Push = (text, type, fill) => {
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
