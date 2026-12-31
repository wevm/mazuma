/** @module An angle and a radius in place of straight axes. */
import { type axes, optionsOf } from './axes.js'
import type { Axes } from './chart.js'
import * as Circle from './internal/circle.js'
import { optionalOf } from './internal/extent.js'
import { sizesOf } from './internal/frame.js'
import { haloOf } from './internal/beside.js'
import * as Round from './internal/round.js'
import * as Text from './internal/text.js'
import type { Attributes, Frame, Rect, Scene, Track } from './internal/types.js'
import * as Wheel from './internal/wheel.js'
/** The space between the rim and the names around it. */
const rim = 9

/** The largest share of the width that the names take on each side. */
const share = 0.28

/**
 * Turns the two axes into an angle and a radius, such as `axes: polar({ y: { ticks: 4 } })`. The
 * marks of such a chart are `polarArea`, `polarBar`, and `polarLine`. Rings leave a quarter of the
 * circle to their names.
 */
export function polar(
  options: axes.Options = {},
  space: polar.Options = {},
): Axes {
  const { angle = 'x', isLevel, margin, start = 90 } = space
  const ring = angle === 'y' ? { end: start - 270, inner: 0.25 } : {}
  const known = Object.entries(space).filter(
    ([, option]) => option !== undefined,
  )
  const circle: polar.Options = { ...ring, ...Object.fromEntries(known) }
  const frame: Frame = (scene, heading) => {
    const disc = Round.open(scene)
    disc.heights = [(width) => Math.min(width, 340)]
    disc.circle = circle
    disc.isSingle = space.isSingle
    scene.title = titleOf(
      scene,
      heading.title,
      angle === 'x' ? 'Radar chart' : 'Radial bar chart',
    )
    const drawCard = Round.frame(scene, heading)
    const { x, y } = scene.tracks as Record<'x' | 'y', Track>
    const [around, along] = angle === 'x' ? [x, y] : [y, x]
    for (const [name, track] of [
      ['x', x],
      ['y', y],
    ] as const)
      track.extra?.labels?.(scene, {
        extra: track.extra,
        isExact: track === scene.sources[0]?.[1],
        isLevel: name === 'x',
        name,
        offset: 0,
        side: 'bottom',
        space: 0,
        track,
      })
    // Words in the middle of the circle find it in the same space.
    disc.area = (plot) =>
      circle.outer === undefined ? areaOf(scene, around, plot) : plot
    const [center, reach] = Circle.fit(circle, disc.area(scene.plot))
    const [from, to] = Circle.endsOf(circle)
    const outer = (circle.outer ?? 1) * reach
    disc.wheel = {
      angle: around,
      bars: disc.bars ?? new Set(),
      center,
      end: to,
      inner: (circle.inner ?? 0) * reach,
      outer,
      radius: along,
      start: from,
    }
    disc.center = [...center, outer]
    // A pale area under a line fades from the top, also when the values lie on the level axis.
    Object.assign(scene, { isLevel: false })
    return () => {
      drawCard()
      drawGrid(scene, disc.wheel!, circle.labelAngle)
    }
  }
  return {
    ...optionsOf(options, { margin }),
    frame,
    isLevel,
    polar: frame,
  } as Axes
}

export declare namespace polar {
  type Options = Circle.Circle &
    axes.Space & {
      /**
       * The axis that runs around the circle: `x` for a radar or a rose, `y` for rings.
       * @default 'x'
       */
      readonly angle?: 'x' | 'y' | undefined
      /** Whether a reader points at one value, and not at each one of an angle or of a ring. */
      readonly isSingle?: boolean | undefined
      /** Whether `x` holds the values. Without it, `y` does. */
      readonly isLevel?: boolean | undefined
      /** The angle of the values on the radius. Without it, they stand at the start. */
      readonly labelAngle?: number | undefined
    }
}

/** Returns one sentence that says what the chart holds. */
function titleOf(
  scene: Scene,
  title: string | undefined,
  kind: string,
): string {
  const { series } = scene
  return `${title ? `${title}, ${kind.toLowerCase()}` : kind} with ${series.length} series`
}

/** Returns the plot without the space of the names around the rim. */
function areaOf(scene: Scene, track: Track, plot: Rect): Rect {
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
function drawGrid(scene: Scene, wheel: Wheel.Wheel, labelAngle?: number): void {
  const { shapes, sources, theme } = scene
  const { angle, bars, center, end, inner, outer, radius, start } = wheel
  const pen = Round.gridPen(scene)
  const angles = angle.labels.map(([, at]) => Wheel.placeOf(wheel, angle, at))
  // The names of an axis already lead the eye to their marks.
  const hasGrid = (track: Track) =>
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
  scene: Scene,
  text: string,
  x: number,
  y: number,
  anchor: string | undefined,
  more?: Attributes,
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
  scene: Scene,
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

/** Writes the values of the rings along one spoke. `room` is the degrees between two bars there. */
function nameRadius(
  scene: Scene,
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

/** Writes the name of each ring in front of its first end. A closed circle has no space there. */
function nameRings(scene: Scene, wheel: Wheel.Wheel): void {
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
