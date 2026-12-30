/** @module Finds the place on a drawn line. A point then never leaves the line that it marks. */

/** The four points of a cubic curve, as pairs of the base axis and the other axis. */
type Piece = readonly number[]

/** The lines that a chart already read. */
export type Cache = Map<Element, readonly Piece[]>

/** Reads the outline of a line. Without `isLevel`, the base axis runs from top to bottom. */
function read(shape: Element, isLevel: boolean): readonly Piece[] {
  const pieces: Piece[] = []
  let from: readonly number[] = []
  // An application can replace the line. The element around its shape then keeps the outline.
  const outline = (shape.getAttribute('d') ?? shape.firstElementChild!.getAttribute('d'))!
  for (const command of outline.match(/[MLC][^MLCZ]*/g) ?? []) {
    const found = command.match(/-?[\d.]+/g)!.map(Number)
    const points = isLevel ? found : found.map((_, i) => found[i ^ 1]!)
    const to = points.slice(-2)
    // A straight line is a curve with its control points on the thirds.
    const at = (share: number) => from.map((value, i) => value + (to[i]! - value) * share)
    if (command[0] === 'C') pieces.push([...from, ...points])
    if (command[0] === 'L') pieces.push([...from, ...at(1 / 3), ...at(2 / 3), ...to])
    from = to
  }
  return pieces
}

/** Returns the place on the other axis, or `undefined` in a gap of the line. */
export function find(
  cache: Cache,
  shape: Element,
  base: number,
  isLevel: boolean,
): number | undefined {
  if (!cache.has(shape)) cache.set(shape, read(shape, isLevel))
  const piece = cache
    .get(shape)!
    .find((p) => (p[0]! - base) * (p[6]! - base) <= 0 && p[0] !== p[6])
  if (!piece) return undefined
  const at = (share: number, axis: number) =>
    [1, 3, 3, 1].reduce(
      (sum, weight, i) =>
        sum + weight * share ** i * (1 - share) ** (3 - i) * piece[axis + i * 2]!,
      0,
    )
  let low = 0
  let high = 1
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2
    if (at(middle, 0) < base === piece[6]! > piece[0]!) low = middle
    else high = middle
  }
  return at(low, 1)
}
