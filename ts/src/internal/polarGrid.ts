/** @module The rings, the spokes, and the labels of an angle and a radius. */
import type * as Axis from '../Axis.js'
import type * as Scene from '../Scene.js'
import { haloOf } from './beside.js'
import * as Circle from './circle.js'
import { optionalOf } from './extent.js'
import { sizesOf } from './frame.js'
import * as Round from './round.js'
import * as Text from './text.js'
import * as Wheel from './wheel.js'

/** The space between the rim and the names around it. */
const rim = 9

/** The largest share of the width that the names take on each side. */
const share = 0.28

/** Returns one sentence that says what the chart holds. */
export function titleOf(
  scene: Scene.Scene,
  title: string | undefined,
  kind: string,
): string {
  const { series } = scene
  return `${title ? `${title}, ${kind.toLowerCase()}` : kind} with ${series.length} series`
}

/** Returns the plot without the space of the names around the rim. */
export function areaOf(
  scene: Scene.Scene,
  track: Axis.Track,
  plot: Scene.Rect,
): Scene.Rect {
  const { hidden, labels } = track
  if (hidden) return plot
  const { axis } = sizesOf(scene)
  const [x, y, width, height] = plot
  const most = labels.reduce(
    (most, [text]) => Math.max(most, Text.width(text, axis)),
    0,
  )
  const side = Math.min(most, width * share) + rim
  const rise = Math.min(axis[1] + rim - 3, height * 0.2)
  return [
    x + side,
    y + rise,
    Math.max(width - side * 2, 1),
    Math.max(height - rise * 2, 1),
  ]
}

/** Draws the spokes, the rings, and the labels of both axes. */
export function drawGrid(
  scene: Scene.Scene,
  wheel: Wheel.Wheel,
  labelAngle?: number,
): void {
  const { shapes, sources, theme } = scene
  const { angle, bars, center, end, inner, outer, radius, start } = wheel
  const pen = Round.gridPen(scene)
  const angles = angle.labels.map(([, at]) => Wheel.placeOf(wheel, angle, at))
  // The names of an axis already lead the eye to their marks.
  const hasGrid = (track: Axis.Track) =>
    track.grid ?? (!track.scale.isBand && track === sources[0]?.[1])
  if (hasGrid(angle))
    for (const at of angles) {
      const [[x1, y1], [x2, y2]] = [inner, outer].map((far) =>
        Circle.polar(center, far, at),
      ) as [[number, number], [number, number]]
      shapes.push(['line', { x1, y1, x2, y2, ...pen }])
    }
  const isWhole = Wheel.isWhole(wheel)
  const isRound =
    bars.has(angle) || bars.has(radius) || !angle.scale.isBand || !isWhole
  if (!radius.scale.isBand && hasGrid(radius))
    for (const [, value] of radius.labels) {
      const far = Wheel.placeOf(wheel, radius, value)
      if (far <= 0.5 || (!isRound && angles.length < 3)) continue
      const pointAt = (command: string, at: number) =>
        Circle.write(command, Circle.polar(center, far, at))
      const d = !isRound
        ? `${angles.map((at, i) => pointAt(i ? 'L' : 'M', at)).join('')}Z`
        : isWhole
          ? Circle.ring(center, far)
          : pointAt('M', start) + Circle.arc(center, far, start, end)
      const style = {
        fill: 'none',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
      }
      shapes.push(['path', { d, ...pen, ...style }])
    }

  if (!angle.hidden) nameRim(scene, wheel, angles)
  if (radius.hidden) return
  if (radius.scale.isBand) return nameRings(scene, wheel)
  // The values stand between the first bar and the last one.
  const band = bars.has(angle) ? Wheel.bandOf(wheel, angle) : 0
  const { share: filled = 0.68 } = theme.sizes?.bar ?? {}
  nameRadius(
    scene,
    wheel,
    labelAngle ?? start - (Wheel.wayOf(wheel) * band) / 2,
    band * (1 - filled),
  )
}

/** Adds a label. It leaves when it would cover another text. */
function write(
  scene: Scene.Scene,
  text: string,
  x: number,
  y: number,
  anchor: string | undefined,
  more?: Scene.Attributes,
): void {
  if (!text) return
  Text.write(scene, text, x, y, sizesOf(scene).axis, {
    'text-anchor': anchor,
    style: 'font-variant-numeric: tabular-nums',
    ...more,
    fill: scene.theme.quiet,
  })
  optionalOf(scene).add(scene.texts.at(-1)!)
}

/** Writes the names or the values around the rim. */
function nameRim(
  scene: Scene.Scene,
  wheel: Wheel.Wheel,
  angles: readonly number[],
): void {
  const { axis } = sizesOf(scene)
  const [size, line] = axis
  const { labels } = wheel.angle
  for (const [i, [text]] of labels.entries()) {
    // The two ends of a whole circle are one place, and the first label has it.
    const isClosed = i > 0 && i + 1 === labels.length && Wheel.isWhole(wheel)
    if (isClosed && Math.abs(angles[i]! - angles[0]!) >= Circle.full) continue
    const [x, y] = Circle.polar(wheel.center, wheel.outer + rim, angles[i]!)
    const [across, down] = Circle.polar([0, 0], 1, angles[i]!)
    const anchor = across > 0.1 ? undefined : across < -0.1 ? 'end' : 'middle'
    const short = Text.fit(text, axis, scene.plot[2] * share)
    write(scene, short, x, y + down * line * 0.35 + size * 0.35, anchor)
  }
}

/**
 * Writes the values of the rings along one spoke. `room` is the degrees between
 * two bars there.
 */
function nameRadius(
  scene: Scene.Scene,
  wheel: Wheel.Wheel,
  angle: number,
  room: number,
): void {
  const { axis } = sizesOf(scene)
  const { center, radius } = wheel
  // Marks of any color can lie behind these labels.
  const { fill: _, ...halo } = haloOf(scene)
  for (const [text, value] of radius.labels) {
    const far = Wheel.placeOf(wheel, radius, value)
    if (far < axis[0]) continue
    const [x, y] = Circle.polar(center, far, angle)
    if (!room) write(scene, text, x + 4, y - 3, undefined, halo)
    // Between two bars, a value needs the space that they leave at its ring.
    else if ((far * room * Math.PI) / 180 >= Text.width(text, axis) + 6)
      write(scene, text, x, y + axis[0] * 0.35, 'middle', halo)
  }
}

/**
 * Writes the name of each ring in front of its first end. A closed circle has
 * no space there.
 */
function nameRings(scene: Scene.Scene, wheel: Wheel.Wheel): void {
  const { center, end, radius, start } = wheel
  if (360 - Math.abs(end - start) < 40) return
  const { axis } = sizesOf(scene)
  for (const [text, value] of radius.labels) {
    const far = Wheel.placeOf(wheel, radius, value)
    // The words lie on the tangent, on the side where no bar is.
    const [x, y] = Circle.aside(center, far, start, -Wheel.wayOf(wheel) * 7)
    const lean = x - Circle.polar(center, far, start)[0]
    const anchor = lean > 1 ? undefined : lean < -1 ? 'end' : 'middle'
    const room = lean < 0 ? x - 4 : scene.width - x - 4
    write(
      scene,
      Text.fit(text, axis, Math.max(room, 1)),
      x,
      y + axis[0] * 0.35,
      anchor,
    )
  }
}
