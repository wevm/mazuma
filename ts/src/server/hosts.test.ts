// Asks the application of a Worker, which mounts the handler below a path of
// its own.
import { afterAll, beforeAll, expect, test } from 'vite-plus/test'
import * as Png from '../../test/png.js'
import * as Charts from '../../test/charts.js'
import * as Hosts from '../../test/server/hosts.js'
import { encode } from '../../test/server/messages.js'
import { send } from '../../test/server/send.js'
import type { Call } from '../../test/server/send.js'

let host: Hosts.Host
beforeAll(async () => {
  host = await Hosts.startWorker()
}, Hosts.timeout)
afterAll(() => host.stop())

const ask = (path: string, call: Omit<Call, 'path'> = {}) =>
  send(host.address, { ...call, path: `/charts${path}` })

test('a chart of the application loads its own data', async () => {
  for (const year of [2025, 2026]) {
    const reply = await ask(`/revenue.svg?year=${year}`)
    expect(reply.body.toString()).toContain(`>Revenue ${year}</text>`)
    expect(
      reply.headers['cache-control'],
      'a cache can keep private data',
    ).toBe('no-store')
  }
})

test(
  'Bun draws every shared chart with the bytes of the command line',
  { timeout: Hosts.timeout },
  async () => {
    const hosts = await Hosts.startAll([Hosts.startNative, Hosts.startBun])
    try {
      for (const item of Charts.cases) {
        const body = JSON.stringify(Charts.read(item))
        const call = { body, method: 'POST', path: '/svg' }
        const [core, bun] = await Promise.all(
          hosts.map(({ address }) => send(address, call)),
        )
        expect(core!.status, item.name).toBe(200)
        expect(bun!.body.toString(), item.name).toBe(core!.body.toString())
      }
    } finally {
      await Hosts.stopAll(hosts)
    }
  },
)

test('a name of the application comes before a payload', async () => {
  const reply = await ask(encode('{"marks":[]}'))
  expect(reply.body.toString()).toContain('>First</text>')
})

test('a compiled library draws the pictures of a Worker', async () => {
  for (const format of ['png', 'webp']) {
    const reply = await ask(`/monthly.${format}`)
    expect(reply.headers['content-type']).toBe(`image/${format}`)
    expect(reply.headers['cache-control']).toBe('public, max-age=300')
  }
  const { height, width } = Png.read((await ask('/monthly.png?preview')).body)
  expect([width, height]).toEqual([1_200, 630])
})

test('a mistake reaches the application, and an unknown name does not', async () => {
  const reply = await ask('/broken.svg')
  expect(reply.status).toBe(500)
  expect(reply.body.toString()).toContain('FileError: marks[0].y')
  expect((await ask('/costs.svg')).status).toBe(404)
  expect(
    (await ask('/revenue.svg', { body: '{}', method: 'POST' })).status,
  ).toBe(405)
})
