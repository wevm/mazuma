/** @module The errors of the package. */

/** A chart that the core refuses. */
export class ChartError extends Error {
  override readonly name = 'ChartError'
  /** The place in the chart, such as `marks[0].y`. It is empty for the whole chart. */
  readonly path: string
  constructor(options: { readonly message: string; readonly path: string }) {
    super(options.path ? `${options.path}: ${options.message}` : options.message)
    this.path = options.path
  }
}

/** The core did not load. */
export class LoadError extends Error {
  override readonly name = 'LoadError'
}

/** The core stopped in the middle of a chart. The next call starts a new instance. */
export class CrashError extends Error {
  override readonly name = 'CrashError'
}
