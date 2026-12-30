// Feeds broken and strange requests to the chart server.
//
// Each run makes a payload, a query, or a body from a changed chart, and sometimes breaks its
// encoding. The built command and the packed WebAssembly library must then return the same reply.
// Other runs send bytes that are almost HTTP to the command alone. It must never stop or hang.
//
// Run `bun tests/fuzz/server.ts` after `bun run build` in `bindings/ts` and after `blood build
// sanguine.cli.main --release -o dist/sanguine`. Options: `--runs 100000` for a longer search,
// `--seed 7` for another one. A failure lands in `dist/fuzz`. Move it to `tests/fuzz/requests`,
// and every later run replays it.

import * as fs from 'node:fs'
import * as http from 'node:http'
import * as net from 'node:net'
import * as path from 'node:path'
import * as zlib from 'node:zlib'
import * as Hosts from '../server/hosts.js'
import * as Charts from './charts.js'
import * as Svg from './svg.js'

/** A request. `raw` replaces the other keys, and holds every byte of the connection as Latin-1. */
type Input = {
  readonly body?: string
  readonly method: string
  readonly path: string
  readonly raw?: string
}

type Reply = { readonly body: string; readonly head: string; readonly status: number }

const output = path.join(import.meta.dir, '../../dist/fuzz')
const timeout = 5_000
const statuses = [200, 400, 404, 405, 413, 414]
const kept = ['allow', 'cache-control', 'content-length', 'content-security-policy', 'content-type']

const runs = Charts.option('--runs', 5_000)
const seed = Charts.option('--seed', 1)
const seeds = Charts.readSeeds()
const files = seeds.filter((item) => item.name.endsWith('.json'))

Hosts.prepare()
const server = await Hosts.startNative()
const { hostname, port } = new URL(server.address)
const { Handler }: typeof import('@wevm/sanguine/server') = await import(
  path.join(Hosts.app, 'node_modules/@wevm/sanguine/dist/server.js')
)
const handler = Handler.create()
const agent = new http.Agent({ keepAlive: true, maxSockets: 32 })

/** Compresses a text in one of the forms that zlib permits, and sometimes damages it. */
function makePayload(random: Charts.Random, text: string): string {
  const level = random.below(10)
  const strategy = random.pick([
    zlib.constants.Z_DEFAULT_STRATEGY,
    zlib.constants.Z_FIXED,
    zlib.constants.Z_HUFFMAN_ONLY,
    zlib.constants.Z_RLE,
  ])
  const bytes = zlib.deflateSync(text, { level, strategy })
  for (let count = random.below(3) === 0 ? 1 + random.below(3) : 0; count > 0; count -= 1)
    bytes[random.below(bytes.length)] = random.below(256)
  const payload = bytes.toString('base64url')
  if (random.below(8) > 0) return payload
  const at = random.below(payload.length)
  const part = random.pick(['', '=', '+', '-', '_', '%2F', '.', '~', 'AAAA', payload.slice(at)])
  return payload.slice(0, at) + part + payload.slice(at + random.below(6))
}

function makeQuery(random: Charts.Random, text: string): string {
  const form = String(new URLSearchParams([['', text]])).slice(1)
  const source = random.below(2) === 0 ? encodeURIComponent(text) : form
  const broken = random.pick(['%', '%0', '%FF', '%00', '+', '&', '=', '&source=', '%F0%9F'])
  const at = random.below(source.length + 1)
  const value = random.below(4) > 0 ? source : source.slice(0, at) + broken + source.slice(at)
  const name = random.pick(['source', 'source', 'source', 'sourc%65', 'Source', 'a=b&source'])
  return `${name}=${value}`
}

/** Breaks a request that is valid HTTP. */
function makeRaw(random: Charts.Random, body: string): string {
  const length = random.pick([body.length, body.length + 1, 0, -1, '0x10', 2 ** 53, '1, 1', ''])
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

function makeInput(random: Charts.Random): Input {
  // A long chart does not fit in an address, so the small ones come more often.
  const item = random.pick(files)
  const text =
    random.below(20) === 0 ? ' '.repeat(random.below(400_000)) : Charts.make(random, item, files)
  const method = random.below(12) === 0 ? random.pick(['HEAD', 'PUT', 'DELETE', 'POST']) : 'GET'
  // JavaScript removes a path such as `/./` from an address, so none of these has one.
  const front = random.below(6) === 0 ? random.pick(['/a', '/a/b', '/svg', '/%2F', '/x.svg']) : ''
  // Each of these requests needs its own connection, so they are rare.
  if (random.below(20) === 0)
    return { method: 'POST', path: '/svg', raw: makeRaw(random, text.slice(0, 2_000)) }
  switch (random.below(5)) {
    case 0:
    case 1:
      return { method, path: `${front}/${makePayload(random, text)}.svg` }
    case 2:
      return { method, path: `${front}/svg?${makeQuery(random, text)}` }
    default: {
      const body = random.below(6) === 0 ? Charts.scramble(random, text) : text
      return { body, method: 'POST', path: `${front}/svg` }
    }
  }
}

/** Sends a request to the command. */
function send(input: Input): Promise<Reply> {
  const { body, method } = input
  const length = body === undefined ? {} : { 'content-length': Buffer.byteLength(body) }
  return new Promise((resolve, reject) => {
    const request = http.request(
      { agent, headers: length, hostname, method, path: input.path, port, timeout },
      (response) => {
        const parts: Buffer[] = []
        response.on('data', (part: Buffer) => parts.push(part))
        response.on('error', reject)
        response.on('end', () => {
          const head = kept.map((name) => `${name}: ${response.headers[name] ?? ''}`).join('\n')
          const status = response.statusCode ?? 0
          resolve({ body: Buffer.concat(parts).toString(), head, status })
        })
      },
    )
    request.on('timeout', () => request.destroy(new Error(`no answer within ${timeout} ms`)))
    request.on('error', reject)
    request.end(body)
  })
}

/** Sends a request to the library in this process. */
async function answer(input: Input): Promise<Reply> {
  const { body, method } = input
  const url = `http://localhost${input.path}`
  const request = new Request(url, body === undefined ? { method } : { body, method })
  const reply = await handler.fetch(request)
  const head = kept.map((name) => `${name}: ${reply.headers.get(name) ?? ''}`).join('\n')
  return { body: await reply.text(), head, status: reply.status }
}

/**
 * Sends bytes, and reads what comes back at once. The server can also wait for the rest of the
 * request. The next requests then show that it still answers.
 */
function sendRaw(bytes: string): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: hostname, port: Number(port) })
    let received = ''
    socket.on('data', (part) => {
      received += part.toString('latin1')
    })
    socket.on('error', () => {})
    socket.on('connect', () => {
      socket.write(Buffer.from(bytes, 'latin1'))
      // A reset frees the connection in the kernel at once. A normal end holds it for two minutes,
      // and the table of a small machine is then full.
      setTimeout(() => socket.resetAndDestroy(), 100)
    })
    socket.on('close', () => {
      const isHttp = received === '' || /^HTTP\/1\.1 [1-5]\d\d /.test(received)
      resolve(isHttp ? null : `not HTTP: ${received.slice(0, 80)}`)
    })
  })
}

let drawn = 0
/** Returns what is wrong with the replies, or null. */
async function check(input: Input): Promise<string | null> {
  try {
    if (input.raw !== undefined) return await sendRaw(input.raw)
    const [native, library] = await Promise.all([send(input), answer(input)])
    // The HTTP layer of the command refuses a broken escape and a huge address by itself, as plain
    // text. The library must also refuse them.
    if (native.head.includes('content-type: text/plain'))
      return library.status >= 400 ? null : `only the command refuses, with ${native.status}`
    for (const key of ['status', 'head', 'body'] as const)
      if (native[key] !== library[key])
        return `${key}: ${[native, library].map((reply) => String(reply[key]).slice(0, 200))}`
    if (!statuses.includes(native.status)) return `status ${native.status}`
    if (input.method === 'HEAD') return native.body === '' ? null : 'HEAD has a body'
    if (native.status === 200) {
      drawn += 1
      return Svg.check(native.body)
    }
    const problem: { readonly message?: string } = JSON.parse(native.body)
    return problem.message ? null : 'a refusal without a message'
  } catch (error) {
    return String(error)
  }
}

let failures = 0
function report(name: string, input: Input, problem: string): void {
  failures += 1
  fs.mkdirSync(output, { recursive: true })
  fs.writeFileSync(path.join(output, `request-${name}.json`), `${JSON.stringify(input)}\n`)
  console.error(`FAIL ${name}: ${problem}\n  ${JSON.stringify(input).slice(0, 600)}`)
}

const cases = path.join(import.meta.dir, 'requests')
for (const name of fs.existsSync(cases) ? fs.readdirSync(cases).sort() : []) {
  const input: Input = JSON.parse(fs.readFileSync(path.join(cases, name), 'utf8'))
  const problem = await check(input)
  if (problem) report(path.basename(name, '.json'), input, problem)
}

let next = 0
async function work(): Promise<void> {
  while (next < runs && failures < 10) {
    const index = next
    next += 1
    const input = makeInput(new Charts.Random(seed * 1_000_003 + index))
    const problem = await check(input)
    if (problem) report(`seed-${seed}-run-${index}`, input, problem)
  }
}
await Promise.all(Array.from({ length: 16 }, work))
agent.destroy()

const code = await server.stop()
if (code !== 0) {
  failures += 1
  console.error(`FAIL the server stopped with code ${code}`)
}
console.log(`${next} requests, ${drawn} charts drawn, ${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)
