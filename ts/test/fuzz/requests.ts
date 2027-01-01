// Makes strange requests for the chart server, and sends them to its hosts.
import * as http from 'node:http'
import * as net from 'node:net'
import * as zlib from 'node:zlib'
import type { Handler } from '@wevm/sanguine/server'
import * as Charts from './charts.js'
import type { Random } from './random.js'

/**
 * A request. `raw` replaces the other keys, and holds every byte of the
 * connection as Latin-1.
 */
export type Input = {
  readonly body?: string | undefined
  readonly method: string
  readonly path: string
  readonly raw?: string | undefined
}

export type Reply = {
  readonly body: string
  readonly head: string
  readonly status: number
}

const kept = [
  'allow',
  'cache-control',
  'content-length',
  'content-security-policy',
  'content-type',
]
const files = Charts.readSeeds().filter((item) => item.name.endsWith('.json'))

/**
 * Compresses a text in one of the forms that zlib permits, and sometimes
 * damages it.
 */
function makePayload(random: Random, text: string): string {
  const level = random.below(10)
  const strategy = random.pick([
    zlib.constants.Z_DEFAULT_STRATEGY,
    zlib.constants.Z_FIXED,
    zlib.constants.Z_HUFFMAN_ONLY,
    zlib.constants.Z_RLE,
  ])
  const bytes = zlib.deflateSync(text, { level, strategy })
  for (
    let count = random.below(3) === 0 ? 1 + random.below(3) : 0;
    count > 0;
    count -= 1
  )
    bytes[random.below(bytes.length)] = random.below(256)
  const payload = bytes.toString('base64url')
  if (random.below(8) > 0) return payload
  const at = random.below(payload.length)
  const part = random.pick([
    '',
    '=',
    '+',
    '-',
    '_',
    '%2F',
    '.',
    '~',
    'AAAA',
    payload.slice(at),
  ])
  return payload.slice(0, at) + part + payload.slice(at + random.below(6))
}

function makeQuery(random: Random, text: string): string {
  const form = String(new URLSearchParams([['', text]])).slice(1)
  const source = random.below(2) === 0 ? encodeURIComponent(text) : form
  const broken = random.pick([
    '%',
    '%0',
    '%FF',
    '%00',
    '+',
    '&',
    '=',
    '&source=',
    '%F0%9F',
  ])
  const at = random.below(source.length + 1)
  const value =
    random.below(4) > 0
      ? source
      : source.slice(0, at) + broken + source.slice(at)
  const name = random.pick([
    'source',
    'source',
    'source',
    'sourc%65',
    'Source',
    'a=b&source',
  ])
  return `${name}=${value}`
}

/** Breaks a request that is valid HTTP. */
function makeRaw(random: Random, body: string): string {
  const length = random.pick([
    body.length,
    body.length + 1,
    0,
    -1,
    '0x10',
    2 ** 53,
    '1, 1',
    '',
  ])
  const framing = random.pick([
    `Content-Length: ${length}\r\n\r\n${body}`,
    `Transfer-Encoding: chunked\r\n\r\n${body.length.toString(16)}\r\n${body}\r\n0\r\n\r\n`,
    `Transfer-Encoding: chunked\r\n\r\nFFFFFFFFFFFFFFFF\r\n${body}`,
    `Content-Length: 3\r\nTransfer-Encoding: chunked\r\n\r\n${body}`,
    `Expect: 100-continue\r\nContent-Length: ${length}\r\n\r\n${body}`,
  ])
  const line = random.pick([
    'POST /svg HTTP/1.1',
    'GET /svg HTTP/1.0',
    'POST http://a/svg HTTP/1.1',
  ])
  const text = `${line}\r\nHost: a\r\n${framing}`
  return random.below(3) === 0 ? text : Charts.scramble(random, text)
}

export function make(random: Random): Input {
  // A long chart does not fit in an address, so the small ones come more often.
  const item = random.pick(files)
  const text =
    random.below(20) === 0
      ? ' '.repeat(random.below(400_000))
      : Charts.make(random, item, files)
  // Each of these requests needs its own connection, so they are rare.
  if (random.below(20) === 0)
    return {
      method: 'POST',
      path: '/svg',
      raw: makeRaw(random, text.slice(0, 2_000)),
    }
  return wrap(
    random,
    random.below(15) === 0 ? Charts.scramble(random, text) : text,
  )
}

/** Puts a chart in the path, in the query, or in the body of a request. */
export function wrap(random: Random, text: string): Input {
  const method =
    random.below(12) === 0
      ? random.pick(['HEAD', 'PUT', 'DELETE', 'POST'])
      : 'GET'
  // JavaScript removes a path such as `/./` from an address, so none of these
  // has one.
  const front =
    random.below(6) === 0
      ? random.pick(['/a', '/a/b', '/svg', '/%2F', '/x.svg'])
      : ''
  switch (random.below(5)) {
    case 0:
    case 1:
      return { method, path: `${front}/${makePayload(random, text)}.svg` }
    case 2:
      return { method, path: `${front}/svg?${makeQuery(random, text)}` }
    default:
      return { body: text, method: 'POST', path: `${front}/svg` }
  }
}

const agent = new http.Agent({ keepAlive: true, maxSockets: 32 })

/** Sends a request to a server. */
export function send(
  address: string,
  input: Input,
  timeout: number,
): Promise<Reply> {
  const { body, method } = input
  const { hostname, port } = new URL(address)
  const length =
    body === undefined ? {} : { 'content-length': Buffer.byteLength(body) }
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        agent,
        headers: length,
        hostname,
        method,
        path: input.path,
        port,
        timeout,
      },
      (response) => {
        const parts: Buffer[] = []
        response.on('data', (part: Buffer) => parts.push(part))
        response.on('error', reject)
        response.on('end', () => {
          const head = kept
            .map((name) => `${name}: ${response.headers[name] ?? ''}`)
            .join('\n')
          const status = response.statusCode ?? 0
          resolve({ body: Buffer.concat(parts).toString(), head, status })
        })
      },
    )
    request.on('timeout', () =>
      request.destroy(new Error(`no answer within ${timeout} ms`)),
    )
    request.on('error', reject)
    request.end(body)
  })
}

/** Sends a request to a handler in this process. */
export async function answer(
  input: Input,
  handler: Pick<Handler.Handler, 'fetch'>,
): Promise<Reply> {
  const { body, method } = input
  const url = `http://localhost${input.path}`
  const request = new Request(
    url,
    body === undefined ? { method } : { body, method },
  )
  const reply = await handler.fetch(request)
  const head = kept
    .map((name) => `${name}: ${reply.headers.get(name) ?? ''}`)
    .join('\n')
  return { body: await reply.text(), head, status: reply.status }
}

/**
 * Sends bytes, and reads what comes back at once. The server can also wait for
 * the rest of the request. The next requests then show that it still answers.
 */
export function sendRaw(
  address: string,
  bytes: string,
): Promise<string | null> {
  const { hostname, port } = new URL(address)
  return new Promise((resolve) => {
    const socket = net.connect({ host: hostname, port: Number(port) })
    let received = ''
    socket.on('data', (part) => {
      received += part.toString('latin1')
    })
    socket.on('error', () => {})
    socket.on('connect', () => {
      socket.write(Buffer.from(bytes, 'latin1'))
      // A reset frees the connection in the kernel at once. A normal end holds
      // it for two minutes, and the table of a small machine is then full.
      setTimeout(() => socket.resetAndDestroy(), 100)
    })
    socket.on('close', () => {
      const isHttp = received === '' || /^HTTP\/1\.1 [1-5]\d\d /.test(received)
      resolve(isHttp ? null : `not HTTP: ${received.slice(0, 80)}`)
    })
  })
}

/** Closes the connections that wait for another request. */
export const close = () => agent.destroy()
