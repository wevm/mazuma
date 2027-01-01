/**
 * @module A chart inside an address: JSON, compressed with zlib, and then
 * written as base64url.
 */
import { Refusal, limits } from './refusal.js'

/** Refuses a chart that is too large for an address. */
export function refuseSize(): Refusal {
  return new Refusal({
    message: `a chart in an address holds ${limits.chart} bytes or fewer`,
    status: 413,
  })
}

/**
 * Reads a stream up to a limit, and one byte or more past it when the stream is
 * longer.
 */
export async function read(
  stream: ReadableStream<Uint8Array> | null,
  limit: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const parts: Uint8Array[] = []
  const reader = stream?.getReader()
  let length = 0
  while (reader && length <= limit) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    length += value.length
  }
  // The rest of the stream stays unread, and its error counts no more.
  if (length > limit) reader?.cancel().catch(() => {})
  const bytes = new Uint8Array(length)
  let at = 0
  for (const part of parts) {
    bytes.set(part, at)
    at += part.length
  }
  return bytes
}

/** Compresses the text of a chart for an address. */
export async function pack(text: Uint8Array<ArrayBuffer>): Promise<string> {
  const stream = streamOf(text).pipeThrough(new CompressionStream('deflate'))
  const bytes = await read(stream, Infinity)
  const letters = Array.from(bytes, (byte) => String.fromCharCode(byte)).join(
    '',
  )
  return btoa(letters)
    .replace(/=+$/, '')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
}

/**
 * Returns whether a payload starts with the header of zlib. See RFC 1950,
 * section 2.2.
 */
export function isPayload(name: string): boolean {
  if (name.length < 4) return false
  const [first = 0, second = 0] = decode(name.slice(0, 4)) ?? []
  return first % 16 === 8 && (first * 256 + second) % 31 === 0
}

/** Returns the text of a payload. The expansion stops at the limit. */
export async function unpack(
  payload: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = decode(payload)
  if (!bytes) throw damaged()
  const stream = streamOf(bytes).pipeThrough(new DecompressionStream('deflate'))
  const text = await read(stream, limits.chart).catch(() => {
    throw damaged()
  })
  if (text.length > limits.chart) throw refuseSize()
  return text
}

function damaged(): Refusal {
  return new Refusal({
    message: 'the payload of the address is damaged',
    status: 400,
  })
}

/**
 * Returns bytes in small parts, with the checksum in the last one. A damaged
 * part then does not hide that the parts before it are above the limit.
 */
function streamOf(
  bytes: Uint8Array<ArrayBuffer>,
): ReadableStream<Uint8Array<ArrayBuffer>> {
  let at = 0
  return new ReadableStream({
    pull(controller) {
      const end = Math.max(bytes.length - 4, at + 1)
      if (at < bytes.length)
        controller.enqueue(bytes.slice(at, (at = Math.min(at + 64, end))))
      else controller.close()
    },
  })
}

/** Reads base64url without padding. */
function decode(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (!/^[\w-]*$/.test(text) || text.length % 4 === 1) return undefined
  const letters = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(letters, (letter) => letter.charCodeAt(0))
}
