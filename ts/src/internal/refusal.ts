/**
 * @module A request that the server does not answer with an image, and the
 * limits of each one.
 */

/**
 * The limits of a request. A chart of the application has the one for pixels
 * alone.
 */
export const limits = {
  /** The largest path with its query, in bytes. */
  address: 8_192,
  /** The largest body, in bytes. */
  body: 1_048_576,
  /** The largest chart that a payload can expand to, in bytes. */
  chart: 262_144,
  /** The largest image, in bytes. */
  image: 4_194_304,
  /**
   * The largest payload that an address takes. The path of an application needs
   * space too.
   */
  payload: 8_000,
  /** The most pixels of a PNG or a WebP. */
  pixels: 2_500_000,
  /** The largest number of values that the marks of one chart read. */
  points: 5_000,
} as const

/** A request with a mistake, or above a limit. */
export class Refusal extends Error {
  override readonly name = 'Handler.Refusal'
  /** The methods of the address, when the method is the mistake. */
  readonly allow: string | undefined
  /** The place in the chart, such as `marks[0].y`. */
  readonly path: string
  /** The status of the reply, such as 404. */
  readonly status: number
  constructor(options: Refusal.Options) {
    const { allow, message, path = '', status } = options
    super(message)
    this.allow = allow
    this.path = path
    this.status = status
  }
}

export declare namespace Refusal {
  type Options = {
    /** The methods of the address, when the method is the mistake. */
    readonly allow?: string | undefined
    /** What the request expects, for a person. */
    readonly message: string
    /** The place in the chart. @default '' */
    readonly path?: string | undefined
    /** The status of the reply. */
    readonly status: number
  }
}
