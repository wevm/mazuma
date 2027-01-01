// Compares the marks, the axes, and the tooltip of a chart with a recording.

import type { State } from '../recharts/gestures.js'

export type Drawn = Omit<State, 'marks' | 'plot'> & {
  /** The bars as rectangles, and the points of each line. */
  readonly shapes: readonly (readonly number[])[]
}

/** Returns the points that a line passes through. */
export function pointsOf(path: Element): readonly (readonly number[])[] {
  const steps = path.getAttribute('d')?.match(/[MLC][^MLCZ]*/g) ?? []
  return steps.map((step) =>
    (step.match(/-?[\d.]+/g) ?? []).slice(-2).map(Number),
  )
}

/**
 * Returns the recorded shapes in the plot that have no shape within `limit`
 * pixels.
 */
export function compare(
  drawn: Drawn,
  state: State,
  limit: number,
): readonly string[] {
  const { height, width, x, y } = state.plot
  const wanted = state.marks.flatMap(({ key, shapes }) =>
    shapes
      .filter(([, left = 0, top = 0]) => {
        const isLevel = left >= x - limit && left <= x + width + limit
        return isLevel && top >= y - limit && top <= y + height + limit
      })
      .map(([row, ...numbers]) => ({ key, numbers, row })),
  )
  const missed = wanted.filter(
    ({ numbers }) =>
      !drawn.shapes.some((shape) =>
        numbers.every(
          (number, i) => Math.abs(number - (shape[i] ?? Number.NaN)) <= limit,
        ),
      ),
  )
  const bars = wanted.filter(({ numbers }) => numbers.length > 2).length
  const extra = bars > 0 && bars !== drawn.shapes.length
  return [
    ...missed.map(
      ({ key, numbers, row }) => `${key} of row ${row} at ${numbers}`,
    ),
    ...(extra ? [`${drawn.shapes.length} bars for ${bars}`] : []),
  ]
}
