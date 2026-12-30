// The requests that every host answers alike, with the reply that each one expects.

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as zlib from 'node:zlib'
import type { Chart } from '@wevm/sanguine'
import * as Charts from '../web/charts.js'
import { root } from '../web/install.js'
import type { Call } from './send.js'

export type Case = Call & {
  /** The kind of the reply. An image has the bytes of the command line when `svg` holds them. */
  readonly expect: {
    readonly allow?: string
    readonly cache?: 'forever' | 'never'
    /** A part of the message. */
    readonly message?: string
    readonly place?: string
    readonly status: number
    readonly svg?: Buffer
  }
  /**
   * The HTTP layer of a host refuses the request before the chart server reads all of it. The
   * status is then the same, and the text is not.
   */
  readonly isRefusedEarly?: true
  /** What the case shows. */
  readonly title: string
}

const limits = { address: 8_192, body: 1_048_576, chart: 262_144, image: 4_194_304, points: 5_000 }

/** Returns the picture of the command line. */
function draw(args: readonly string[]): Buffer {
  const command = [path.join(root, 'dist/sanguine'), 'draw', ...args]
  return Bun.spawnSync(command, { cwd: path.join(root, 'tests/images/charts') }).stdout
}

/** Encodes a text as the guide of the server describes it, and without the code of the server. */
export function encode(text: string): string {
  return `/${zlib.deflateSync(text).toString('base64url')}.svg`
}

/** Returns a chart with an exact count of values. */
function count(values: number, options: object = {}): string {
  const data = Array.from({ length: values }, (_, i) => ({ day: i, visits: (i * 7) % 101 }))
  return JSON.stringify({ data, marks: [{ type: 'line', x: 'day', y: 'visits', ...options }] })
}

const lines = Charts.cases.find((item) => item.name === 'lines') ?? Charts.cases[0]!
const chart: Chart = Charts.read(lines)
const text = JSON.stringify(chart)
const svg = draw(lines.args)
const payload = encode(text)
/** A chart with one bar. */
export const small =
  '{"data":[{"month":"Jan","sales":4}],"marks":[{"type":"bar","x":"month","y":"sales"}]}'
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

const themed = ['blueprint', 'ink', 'soft'].map((name): Case => {
  const theme = JSON.parse(fs.readFileSync(path.join(root, `themes/${name}.json`), 'utf8'))
  const isHeld = name === 'soft'
  return {
    body: JSON.stringify({ ...chart, theme: isHeld ? theme : name }),
    expect: { cache: 'never', status: 200, svg: draw([...lines.args, '--theme', name]) },
    method: 'POST',
    path: '/svg',
    title: `${isHeld ? 'a request holds' : 'a request names'} the theme ${name}`,
  }
})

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
  refuse('neon', 'theme', "'neon' is not a theme"),
  refuse('../../etc/passwd', 'theme', 'is not a theme'),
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

/** Fills a text with spaces, which JSON ignores. */
const pad = (value: string, length: number) => value.padEnd(length, ' ')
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

export const cases: readonly Case[] = [
  ...images,
  ...themed,
  ...refusals,
  ...refusedThemes,
  ...edges,
]
