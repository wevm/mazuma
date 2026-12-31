import * as fs from 'node:fs'
import * as path from 'node:path'
import type { Chart } from '@wevm/sanguine'
import { Handler } from '@wevm/sanguine/server'
import { afterAll, beforeAll, expect, test } from 'vitest'
import * as Package from '../../../test/package.js'
import * as Png from '../../../test/png.js'
import * as Hosts from '../../../test/server/hosts.js'
import { encode } from '../../../test/server/messages.js'
import { type Call, send } from '../../../test/server/send.js'

let hosts: readonly Hosts.Host[] = []
beforeAll(async () => {
  hosts = await Hosts.startAll([Hosts.startNative, Hosts.startWorker])
})
afterAll(() => Hosts.stopAll(hosts))

/** Sends a request to the application of the Worker. */
const ask = (call: Call) => send(hosts[1]!.address, call)

test('a chart of the application loads its own data', async () => {
  for (const year of [2025, 2026]) {
    const reply = await ask({ path: `/charts/revenue.svg?year=${year}` })
    expect(reply.body.toString()).toContain(`>Revenue ${year}</text>`)
    expect(reply.headers['cache-control'], 'a cache can keep private data').toBe('no-store')
  }
})

test('the application chooses how long a cache keeps a chart', async () => {
  const reply = await ask({ path: '/charts/monthly.svg' })
  expect(reply.headers['cache-control']).toBe('public, max-age=300')
})

test('a name of the application comes before a payload', async () => {
  const reply = await ask({ path: `/charts${encode('{"marks":[]}')}` })
  expect(reply.body.toString()).toContain('>First</text>')
})

test('a mistake in a chart of the application reaches the application', async () => {
  const reply = await ask({ path: '/charts/broken.svg' })
  expect(reply.status).toBe(500)
  expect(reply.body.toString()).toContain('ChartError: marks[0].y')
})

test('an unknown name and another method stay refused', async () => {
  expect((await ask({ path: '/charts/costs.svg' })).status).toBe(404)
  const call = { body: '{}', method: 'POST', path: '/charts/revenue.svg' }
  expect((await ask(call)).status).toBe(405)
})

const data = Array.from({ length: 5_001 }, (_, day) => ({ day, visits: day % 97 }))
const mark = { type: 'line', x: 'day', y: 'visits' } as const
const chart: Chart = { data: data.slice(0, 9), marks: [mark] }

test('the address of a chart draws the same image as its body', async () => {
  const origin = hosts[0]!.address
  const address = Handler.address(chart, { base: `${origin}/charts/` })
  expect(address.startsWith(`${origin}/charts/eN`)).toBe(true)
  const image = await fetch(address)
  expect(image.status).toBe(200)
  const body = JSON.stringify(chart)
  const posted = await fetch(`${origin}/svg`, { body, method: 'POST' })
  expect(await image.text()).toBe(await posted.text())
})

test('a chart of the application becomes a picture under its own name', async () => {
  for (const format of ['png', 'webp']) {
    const reply = await ask({ path: `/charts/monthly.${format}` })
    expect(reply.headers['content-type']).toBe(`image/${format}`)
    expect(reply.headers['cache-control']).toBe('public, max-age=300')
  }
  const reply = await ask({ path: '/charts/monthly.png?preview' })
  const { height, width } = Png.read(reply.body)
  expect([width, height]).toEqual([1_200, 630])
})

test('the address of a picture carries its options', async () => {
  const base = `${hosts[0]!.address}/`
  const plain = Handler.address(chart, { base, format: 'webp' })
  expect(plain).toMatch(/\.webp$/)
  expect((await fetch(plain)).headers.get('content-type')).toBe('image/webp')
  const options = { appearance: 'dark', format: 'png', isPreview: true, scale: 1 } as const
  const address = Handler.address(chart, { base, ...options })
  expect(address).toMatch(/\.png\?appearance=dark&preview&scale=1$/)
  const reply = await fetch(address)
  const { data: pixels, height, width } = Png.read(Buffer.from(await reply.arrayBuffer()))
  expect([width, height]).toEqual([600, 315])
  expect(pixels[0], 'the card is dark').toBeLessThan(64)
  // An SVG follows its reader, so its address has no options.
  expect(Handler.address(chart, { ...options, format: 'svg' })).toMatch(/\.svg$/)
})

test('an address refuses a chart that it cannot hold', () => {
  const noise = data.slice(0, 4_000).map(({ day }) => ({ day, visits: Math.sin(day * day) }))
  expect(() => Handler.address({ data, marks: [mark] })).toThrow('the marks read 5001 values')
  expect(() => Handler.address({ data: noise, marks: [mark] })).toThrow(
    'bytes, and an address holds 8000',
  )
  const styled = { ...chart, marks: [{ ...mark, style: () => ({}) }] }
  expect(() => Handler.address(styled)).toThrow('marks[0].style: style holds code')
})

test('a mistake of the application names its cause', async () => {
  const core = path.join(Package.library, 'dist/internal/sanguine.wasm')
  const module = new WebAssembly.Module(fs.readFileSync(core))
  const shaped = { ...chart, marks: [{ ...mark, shape: () => '<g/>' }] }
  const mistakes: readonly (readonly [Handler.create.Options, name: string, message: string])[] = [
    [{ charts: { a: () => shaped } }, 'ChartError', 'marks[0].shape: shape holds code'],
    [{ module }, 'LoadError', 'The module has no sanguine_serve'],
    [{ charts: { 'a b': () => chart } }, 'ChartError', "charts: the name 'a b'"],
    [
      { charts: { a: { draw: () => chart, maxAge: -1 } } },
      'ChartError',
      'maxAge: expected 0 to 31536000 seconds',
    ],
  ]
  for (const [options, name, message] of mistakes) {
    const reply = Handler.create(options).fetch(new Request('http://localhost/a.svg'))
    await expect(reply, message).rejects.toMatchObject({
      message: expect.stringContaining(message),
      name,
    })
  }
})
