import * as http from 'node:http'
import type { AddressInfo } from 'node:net'
import type { Chart } from '@wevm/sanguine'
import { afterAll, beforeAll, expect, test } from 'vitest'
import * as Charts from '../../test/charts.js'
import * as Command from '../../test/command.js'
import * as Hosts from '../../test/server/hosts.js'
import * as Messages from '../../test/server/messages.js'
import { type Call, type Reply, send } from '../../test/server/send.js'
import * as Themes from '../../test/themes.js'

const { count, encode, pad, small } = Messages

type Case = Call & {
  /** The kind of the reply. An image has the bytes of the command line when `svg` holds them. */
  readonly expect: {
    readonly allow?: string
    readonly cache?: 'forever' | 'never'
    /** A part of the message. */
    readonly message?: string
    readonly place?: string
    readonly status: number
    readonly svg?: string
  }
  /**
   * The HTTP layer of a host refuses the request before the chart server reads all of it. The
   * status is then the same, and the text is not.
   */
  readonly isRefusedEarly?: true
  /**
   * The implementation in TypeScript has no such chart yet, and it names the absent part. Remove
   * this key together with the last one.
   */
  readonly isLater?: true
  readonly title: string
}

const limits = { address: 8_192, body: 1_048_576, chart: 262_144, image: 4_194_304, points: 5_000 }

const lines = Charts.pick(['lines'])[0]!
const chart: Chart = Charts.read(lines)
const text = JSON.stringify(chart)
const svg = Command.draw(lines.args)
const payload = encode(text)
const image = { cache: 'forever', status: 200 } as const

const images: readonly Case[] = [
  { expect: { ...image, svg }, path: payload, title: 'a payload draws its chart' },
  { expect: image, method: 'HEAD', path: payload, title: 'HEAD has the headers of GET' },
  {
    expect: { ...image, svg },
    path: `/any/path/${payload.slice(1)}?utm_source=mail`,
    title: 'an application can use any path in front, and a query changes nothing',
  },
  {
    expect: image,
    path: `/svg?source=${encodeURIComponent(small)}`,
    title: 'the source draws its chart',
  },
  {
    expect: image,
    path: `/svg?${new URLSearchParams({ size: 'large', source: small })}`,
    title: 'the source can have the encoding of a form',
  },
  {
    body: text,
    expect: { cache: 'never', status: 200, svg },
    method: 'POST',
    path: '/svg',
    title: 'a body draws its chart',
  },
  {
    body: text,
    expect: { cache: 'never', status: 200, svg },
    headers: { 'transfer-encoding': 'chunked' },
    method: 'POST',
    path: '/svg',
    title: 'a body without a length draws its chart',
  },
]

const themed: Case = {
  body: JSON.stringify({ ...chart, theme: Themes.own }),
  expect: {
    cache: 'never',
    status: 200,
    svg: Command.draw([...lines.args, '--theme', Themes.file]),
  },
  method: 'POST',
  path: '/svg',
  title: 'a request holds its theme',
}

const kinds = ['donut', 'gauge', 'radar', 'rings', 'funnel', 'treemap', 'sunburst', 'flow']
const rounds = Charts.pick(kinds).map(
  (item): Case => ({
    expect: { ...image, svg: Command.draw(item.args) },
    path: encode(JSON.stringify(Charts.read(item))),
    isLater: true,
    title: `a payload draws the ${item.name}`,
  }),
)

/** Returns a request with a treemap of a count of nodes. */
function grow(nodes: number, expect: Case['expect'], title: string): Case {
  const data = Array.from({ length: nodes }, (_, i) => ({ name: `n${i}`, value: 1 + (i % 9) }))
  const body = JSON.stringify({ data, marks: [{ type: 'tree' }] })
  return { body, expect, isLater: true, method: 'POST', path: '/svg', title }
}
const isTooMuch = { message: `${limits.points} or fewer`, place: 'marks', status: 413 }
const trees: readonly Case[] = [
  grow(limits.points - 1, { cache: 'never', status: 200 }, 'the largest tree draws'),
  grow(limits.points + 1, isTooMuch, 'a larger tree is too much'),
]

/** Returns a request with a theme that the server refuses. */
function refuse(theme: unknown, place: string, message: string): Case {
  return {
    body: small.replace('{', `{"theme":${JSON.stringify(theme)},`),
    expect: { message, place, status: 400 },
    method: 'POST',
    path: '/svg',
    title: `a theme is refused at ${place}`,
  }
}
const address = 'url(https://example.com/a)'
const refusedThemes: readonly Case[] = [
  refuse('../../etc/passwd', 'theme', 'expected an object'),
  refuse({ colors: { label: address } }, 'theme.colors.label', 'expected a color'),
  refuse({ fonts: { text: { families: [address] } } }, 'theme.fonts.text.families', 'font'),
  refuse({ colors: { series: Array(65).fill('#000000') } }, 'theme.colors.series', '1 to 64'),
  refuse({ line: { width: 1e9 } }, 'theme.line.width', 'expected a number'),
]

const unknown = { message: 'no chart has this address', status: 404 }
const refusals: readonly Case[] = [
  { expect: unknown, path: '/', title: 'the root is no chart' },
  { expect: unknown, path: '/favicon.ico', title: 'another file is no chart' },
  { expect: unknown, path: '/revenue.svg', title: 'a name without a chart is unknown' },
  { expect: unknown, path: '/svg/', title: 'the last part of the path decides' },
  { expect: unknown, path: '/.svg', title: 'an empty name is unknown' },
  { expect: unknown, path: '/%2e%2e%2fsvg', title: 'an escape in a path stays as it is' },
  {
    expect: { allow: 'GET, HEAD', message: 'takes GET, HEAD', status: 405 },
    method: 'DELETE',
    path: payload,
    title: 'a payload takes no other method',
  },
  {
    body: small,
    expect: { allow: 'GET, HEAD, POST', message: 'takes GET, HEAD, POST', status: 405 },
    method: 'PUT',
    path: '/svg',
    title: 'the path for bodies takes no other method',
  },
  {
    expect: { message: 'payload of the address is damaged', status: 400 },
    path: payload.replace('.svg', '').slice(0, -9).concat('.svg'),
    title: 'a short payload is damaged',
  },
  {
    expect: { message: 'payload of the address is damaged', status: 400 },
    path: `${payload.slice(0, 40)}AAAA${payload.slice(44)}`,
    title: 'a changed payload is damaged',
  },
  { expect: { message: 'source', status: 400 }, path: '/svg', title: 'the source is necessary' },
  {
    expect: { message: 'percent-encoded', status: 400 },
    path: '/svg?source=%7B%FF',
    title: 'the source is not text',
  },
  {
    expect: { status: 400 },
    isRefusedEarly: true,
    path: '/svg?source=%7B%2',
    title: 'the query has a broken escape',
  },
  {
    body: '{"marks":',
    expect: { message: 'invalid JSON at line 1', status: 400 },
    method: 'POST',
    path: '/svg',
    title: 'the body is not JSON',
  },
  {
    body: new Uint8Array([0x7b, 0xff, 0x7d]),
    expect: { message: 'not UTF-8', status: 400 },
    method: 'POST',
    path: '/svg',
    title: 'the body is not text',
  },
  { body: '', expect: { status: 400 }, method: 'POST', path: '/svg', title: 'the body is empty' },
  {
    body: '{"data":[{"a":1}],"marks":[{"type":"bar","data":[],"x":"a","y":"a"}]}',
    expect: { message: "no column 'a'", place: 'marks[0].x', status: 400 },
    method: 'POST',
    path: '/svg',
    title: 'a mark has no rows of its own',
  },
  {
    body: small.replace('"y":"sales"', '"y":"<script>"'),
    expect: { message: "no column '<script>'", place: 'marks[0].y', status: 400 },
    method: 'POST',
    path: '/svg',
    title: 'a mistake in a chart names its place',
  },
]

const query = `/svg?source=${encodeURIComponent(small)}`
const words = { label: { position: 'top', text: 'x'.repeat(1_000) } }

const edges: readonly Case[] = [
  {
    expect: image,
    path: `${query}&pad=${'a'.repeat(limits.address - query.length - 5)}`,
    title: 'the longest address draws',
  },
  {
    expect: { message: `${limits.address} bytes or fewer`, status: 414 },
    path: `${query}&pad=${'a'.repeat(limits.address - query.length - 4)}`,
    title: 'one byte more in the address is too much',
  },
  {
    body: pad(small, limits.body),
    expect: { cache: 'never', status: 200 },
    method: 'POST',
    path: '/svg',
    title: 'the largest body draws',
  },
  {
    body: pad(small, limits.body + 1),
    expect: { message: `${limits.body} bytes or fewer`, status: 413 },
    method: 'POST',
    path: '/svg',
    title: 'one byte more in the body is too much',
  },
  {
    body: pad(small, limits.body + 1),
    expect: { message: `${limits.body} bytes or fewer`, status: 413 },
    headers: { 'transfer-encoding': 'chunked' },
    method: 'POST',
    path: '/svg',
    title: 'a body without a length has the same limit',
  },
  {
    body: pad(small, limits.body * 3),
    expect: { status: 413 },
    headers: { 'transfer-encoding': 'chunked' },
    isRefusedEarly: true,
    method: 'POST',
    path: '/svg',
    title: 'a body that does not end stops at the limit',
  },
  {
    expect: image,
    path: encode(pad(small, limits.chart)),
    title: 'the largest chart in a payload draws',
  },
  {
    expect: { message: `${limits.chart} bytes or fewer`, status: 413 },
    path: encode(pad(small, limits.chart + 1)),
    title: 'one byte more in a payload is too much',
  },
  {
    expect: { message: `${limits.chart} bytes or fewer`, status: 413 },
    path: encode(' '.repeat(4_000_000)),
    title: 'a payload that expands a thousand times stops at the limit',
  },
  {
    body: count(limits.points),
    expect: { cache: 'never', status: 200 },
    method: 'POST',
    path: '/svg',
    title: 'the largest count of values draws',
  },
  {
    body: count(limits.points + 1),
    expect: { message: `${limits.points} or fewer`, place: 'marks', status: 413 },
    method: 'POST',
    path: '/svg',
    title: 'one value more is too much',
  },
  {
    body: count(limits.points, words),
    expect: { message: `${limits.image} bytes or fewer`, status: 413 },
    isLater: true,
    method: 'POST',
    path: '/svg',
    title: 'an image that repeats a long label is too large',
  },
  {
    body: small.replace('{', '{"width":4097,'),
    expect: { message: 'from 40 to 4,096', place: 'width', status: 400 },
    method: 'POST',
    path: '/svg',
    title: 'an image is too wide',
  },
  {
    body: small.replace('{', '{"height":1e9,'),
    expect: { message: 'from 40 to 4,096', place: 'height', status: 400 },
    method: 'POST',
    path: '/svg',
    title: 'an image is too tall',
  },
]

let hosts: readonly Hosts.Host[] = []
beforeAll(async () => {
  const { startBun, startNative, startNode, startWorker } = Hosts
  const others = await Hosts.startAll([startNative, startWorker, startNode, startBun])
  hosts = [...others, ...(await Hosts.startTypescript())]
}, Hosts.timeout)
afterAll(() => Hosts.stopAll(hosts))

const caches = { forever: 'public, max-age=31536000, immutable', never: 'no-store' }

/** Compares a reply with its case, and with the rules of every reply. */
function check(item: Case, { body, headers, status }: Reply): void {
  const { allow, cache = 'never', message = '', place = '', svg } = item.expect
  expect(status, body.toString().slice(0, 200)).toBe(item.expect.status)
  const isImage = status === 200
  expect(headers['content-type']).toBe(isImage ? 'image/svg+xml' : 'application/json')
  expect(headers['cache-control']).toBe(caches[cache])
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['content-security-policy']).toContain("default-src 'none'")
  expect(headers['content-security-policy']).toContain('sandbox')
  expect(headers['allow']).toBe(allow)
  if (item.method === 'HEAD') return expect(body).toHaveLength(0)

  expect(headers['content-length']).toBe(String(body.length))
  if (svg) expect(body.toString()).toBe(svg)
  if (isImage) return expect(body.toString()).toMatch(/^<svg /)
  const problem = Messages.readProblem({ body, headers, status })
  expect(problem.message).not.toBe('')
  expect(problem.message).toContain(message)
  expect(problem.path).toBe(place)
}

test.each([
  ...images,
  themed,
  ...rounds,
  ...trees,
  ...refusals,
  ...refusedThemes,
  ...edges,
].filter((item) => !item.isRefusedEarly))(
  'every host answers $expect.status: $title',
  async (item) => {
    const replies = await Promise.all(hosts.map((host) => send(host.address, item)))
    const [first, ...others] = replies
    check(item, first!)
    for (const [i, reply] of others.entries()) {
      const { name } = hosts[i + 1]!
      if (item.isLater && name.endsWith('typescript')) expect(reply.status, name).toBe(400)
      else expect(Messages.describe(reply), name).toEqual(Messages.describe(first!))
    }
  },
)

test.each([...refusals, ...edges].filter((item) => item.isRefusedEarly))(
  'every host refuses with $expect.status: $title',
  async (item) => {
    for (const host of hosts) {
      const status = await send(host.address, item).then(
        (reply) => reply.status,
        (error: NodeJS.ErrnoException) => error.code,
      )
      // A host can also close the connection during a long body.
      const isClosed = item.body !== undefined && ['ECONNRESET', 'EPIPE'].includes(String(status))
      if (!isClosed) expect(status, host.name).toBe(item.expect.status)
    }
  },
)

test('HEAD has the length of the image', async () => {
  for (const host of hosts) {
    const [get, head] = await Promise.all(
      ['GET', 'HEAD'].map((method) => send(host.address, { ...images[0]!, method })),
    )
    expect(head!.headers, host.name).toEqual(get!.headers)
  }
})

test('an address in a request stays unopened', async () => {
  // A server that fetched an address from a request would reach this one.
  const visits: string[] = []
  const secret = http.createServer((request, response) => {
    visits.push(request.url ?? '')
    response.end('{"marks":[]}')
  })
  await new Promise<void>((resolve) => secret.listen(0, '127.0.0.1', resolve))
  const target = `http://127.0.0.1:${(secret.address() as AddressInfo).port}/chart.json`
  const quoted = JSON.stringify(target)
  const chart = `{"data":${quoted},"marks":[{"type":"bar","x":"a","y":"b"}]}`
  const calls: readonly Call[] = [
    { path: `/svg?source=${encodeURIComponent(target)}` },
    { path: `/svg?source=${encodeURIComponent(chart)}` },
    { path: encode(quoted) },
    { path: `/${target}.svg` },
    { body: chart, method: 'POST', path: '/svg' },
    { body: target, headers: { 'content-type': 'text/uri-list' }, method: 'POST', path: '/svg' },
  ]
  const replies = await Promise.all(
    hosts.flatMap((host) => calls.map((call) => send(host.address, call))),
  )
  for (const reply of replies) expect([400, 404]).toContain(reply.status)
  expect(visits).toEqual([])
  await new Promise((resolve) => secret.close(resolve))
})
