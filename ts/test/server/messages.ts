// Writes requests for the chart server, and reads its replies.

import * as crypto from 'node:crypto'
import * as zlib from 'node:zlib'
import type { Reply } from './send.js'

/** A chart with one bar. */
export const small =
  '{"data":[{"month":"Jan","sales":4}],"marks":[{"type":"bar","x":"month","y":"sales"}]}'

/**
 * Encodes a text as the guide of the server describes it, and without the code
 * of the server.
 */
export const encode = (text: string) =>
  `/${zlib.deflateSync(text).toString('base64url')}.svg`

/** Returns a chart with an exact count of values. */
export function count(values: number, options: object = {}): string {
  const data = Array.from({ length: values }, (_, i) => ({
    day: i,
    visits: (i * 7) % 101,
  }))
  return JSON.stringify({
    data,
    marks: [{ type: 'line', x: 'day', y: 'visits', ...options }],
  })
}

/** Fills a text with spaces, which JSON ignores. */
export const pad = (value: string, length: number) => value.padEnd(length, ' ')

/**
 * Returns every part of a reply in a short form, so a difference is easy to
 * read.
 */
export function describe(reply: Reply) {
  const { body, headers, status } = reply
  const hash = crypto.createHash('sha256').update(body).digest('hex')
  return { bytes: body.length, hash, headers, status }
}

/** Returns the place and the message of a refusal. */
export function readProblem(reply: Reply): {
  readonly message: string
  readonly path: string
} {
  return JSON.parse(reply.body.toString())
}
