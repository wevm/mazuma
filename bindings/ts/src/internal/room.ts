/**
 * Finds the marks below a pointer, the next mark, and the free space around it. Charts that answer
 * with one mark share it.
 * @module
 */
import { clamp } from './dom.js'
import { readings, type Stage, scale, shape, stop } from './stage.js'
import { nearest } from './target.js'

/** Returns the places of the shapes below a point of the window, the topmost one first. */
export function findShapes(
  { svg }: Pick<Stage, 'svg'>, clientX: number, clientY: number,
): readonly number[] {
  const host = svg.getRootNode() as Document
  const places = [...svg.children]
  return host.elementsFromPoint(clientX, clientY).flatMap((element) => {
    let shape: Element | null = element
    while (shape && shape.parentElement !== (svg as Element)) shape = shape.parentElement
    return shape ? [places.indexOf(shape)] : []
  })
}

/** Returns the next mark in one direction. A near mark aside is better than a far one ahead. */
export function neighbor(stage: Stage, dx: number, dy: number): number {
  const [x, y] = stop(stage)
  const measure = (s: readonly [number, number, ...unknown[]]) => {
    const ahead = (s[0] - x) * dx + (s[1] - y) * dy
    const aside = Math.abs((s[0] - x) * dy + (s[1] - y) * dx)
    return ahead > 0.5 ? ahead + aside * 4 : 1e9
  }
  const best = nearest(stage.data.stops, measure)
  return measure(stage.data.stops[best]!) < 1e9 ? best : stage.at!
}

type Place = readonly [left: number, top: number]

/** The space between a mark and the panel, in pixels. */
const gap = 8
/** The largest number of points that stand for a mark, in each direction. */
const pointsMax = 48

/** Returns places in CSS pixels that the active marks fill. */
function sample(stage: Stage): readonly Place[] {
  const k = scale(stage)
  return readings(stage).flatMap(([, , , , x, y, at]) => {
    if (at <= 0) return [[x * k, y * k] as const]
    const mark = shape(stage, at) as SVGGraphicsElement & Partial<SVGGeometryElement>
    const box = mark.getBBox()
    const point = stage.svg.createSVGPoint()
    const count = (size: number) => clamp(Math.ceil((size * k) / 3), 1, pointsMax)
    const [columns, rows] = [count(box.width), count(box.height)]
    const points: Place[] = [[x * k, y * k]]
    for (let row = 0; row <= rows; row++)
      for (let column = 0; column <= columns; column++) {
        point.x = box.x + (box.width * column) / columns
        point.y = box.y + (box.height * row) / rows
        // The shape of an application can be a group, and a group has no inside of its own.
        if (mark.isPointInFill?.(point) ?? true) points.push([point.x * k, point.y * k])
      }
    return points
  })
}

/**
 * Finds a place in the card for the panel: a side of the active marks, or else the nearest place
 * that covers none of them. Without such a place, it covers as little as possible. `isRight` tells
 * which side has more space, and `first` is the place beside the rim of a circle.
 */
export function findRoom(stage: Stage, isRight: boolean, first?: Place): Place {
  const { panel, root } = stage
  const { offsetHeight: height, offsetWidth: width } = panel
  const k = scale(stage)
  const [x, y] = [stop(stage)[0] * k, stop(stage)[1] * k]
  const points = sample(stage)
  const [lefts, tops] = [points.map((point) => point[0]), points.map((point) => point[1])]
  const beside: Place[] = [
    [Math.max(...lefts) + gap, y - height / 2],
    [Math.min(...lefts) - gap - width, y - height / 2],
  ]
  if (!isRight) beside.reverse()
  const above: Place = [x - width / 2, Math.min(...tops) - gap - height]
  const below: Place = [x - width / 2, Math.max(...tops) + gap]
  // The inner side of a circle comes last, because the other marks lie there.
  const [outer, inner] = beside as [Place, Place]
  const sides = first ? [first, outer, above, below, inner] : [outer, inner, above, below]

  const right = Math.max(0, root.clientWidth - width)
  const low = Math.max(0, root.clientHeight - height)
  // A place that leaves the card moves back into it, and can then lie on the marks.
  const near = sides.map(
    ([left, top]): Place => [clamp(left, 0, right), clamp(top, 0, low)],
  )
  const count = ([left, top]: Place) =>
    points.filter(
      (at) =>
        Math.abs(at[0] - left - width / 2) < width / 2 + 2 &&
        Math.abs(at[1] - top - height / 2) < height / 2 + 2,
    ).length
  const free = near.find((place) => !count(place))
  if (free) return free

  const others: Place[] = []
  for (let top = 0; top < low + 6; top += 6)
    for (let left = 0; left < right + 6; left += 6)
      others.push([Math.min(left, right), Math.min(top, low)])
  const far = (place: Place) => Math.hypot(place[0] + width / 2 - x, place[1] + height / 2 - y)
  const places = [...near, ...others.sort((a, b) => far(a) - far(b))]
  return places[nearest(places, count)]!
}
