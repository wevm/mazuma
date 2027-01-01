/**
 * @module Turns the loop of a radar into another one, when rows arrive or
 * leave.
 */

/** The corners of a loop by their names, in the order around the circle. */
export type Corners = readonly (readonly [
  name: string,
  point: readonly number[],
])[]

/**
 * Returns the place of each name on a loop. A corner that the loop lacks lies
 * on the side between its neighbors. `all` holds the name of every corner.
 */
export function spread(
  all: readonly string[],
  corners: Corners,
): readonly (readonly number[])[] {
  const places = new Map(corners)
  /** Finds the nearest corner of the loop in one direction. */
  const find = (from: number, step: -1 | 1) => {
    for (const far of all.keys()) {
      // A place below zero counts from the end.
      const name = all.at((from + step * far) % all.length) ?? ''
      const point = places.get(name)
      if (point) return { far, point }
    }
    return { far: 0, point: [] }
  }
  return all.map((_, i) => {
    const [left, right] = [find(i, -1), find(i, 1)]
    const share = left.far / (left.far + right.far || 1)
    return left.point.map(
      (value, side) => value + ((right.point[side] ?? value) - value) * share,
    )
  })
}

/**
 * Returns the names of both loops. A name that left keeps its place after the
 * name before it.
 */
export function join(
  olds: readonly string[],
  news: readonly string[],
): readonly string[] {
  const all = [...news]
  for (const [i, name] of olds.entries())
    if (!news.includes(name))
      all.splice(all.indexOf(olds[i - 1] ?? '') + 1, 0, name)
  return all
}
