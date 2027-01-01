/**
 * @module The place on a drawn line. A point then never leaves the line that it
 * marks.
 */

/** A place on a curve: its base axis, and then the other axis. */
type Point = readonly number[]

/**
 * Returns the place on the other axis where an outline passes `base`, or
 * `undefined` in a gap. With `isLevel`, the base axis runs from top to bottom.
 */
export function trail(
  outline: string,
  base: number,
  isLevel?: boolean,
): number | undefined {
  let last: Point = []
  for (const [command, kind] of outline.matchAll(/([MLC])[^MLCZ]*/g)) {
    const points = command.match(/-?[\d.]+ -?[\d.]+/g)!.map((pair): Point => {
      const point = pair.split(' ').map(Number)
      return isLevel ? point.reverse() : point
    })
    const from = last
    const to = (last = points.at(-1)!)
    if (
      kind === 'M' ||
      from[0] === to[0] ||
      (from[0]! - base) * (to[0]! - base) > 0
    )
      continue

    // A line is a curve, too. Each step cuts it in the middle, and keeps the
    // half with the place.
    const middle = middleOf(from, to)
    const [first, second] =
      kind === 'L' ? [middle, middle] : (points as [Point, Point])
    let [a, b, c, d] = [from, first, second, to]
    for (let i = 0; i < 20; i++) {
      const [start, top, end] = [middleOf(a, b), middleOf(b, c), middleOf(c, d)]
      const [left, right] = [middleOf(start, top), middleOf(top, end)]
      const middle = middleOf(left, right)
      if (middle[0]! < base === to[0]! > from[0]!)
        [a, b, c] = [middle, right, end]
      else [b, c, d] = [start, left, middle]
    }
    return a[1]
  }
  return undefined
}

function middleOf(a: Point, b: Point): Point {
  return a.map((value, i) => (value + b[i]!) / 2)
}
