import { afterAll, beforeAll, describe, expect, test } from 'vite-plus/test'
import * as Client from '../../server/client.js'
import * as Hosts from '../../server/hosts.js'
import { encode, small } from '../../server/messages.js'
import { send } from '../../server/send.js'

const picture = { path: encode(small) }

let address = ''
let server: Hosts.Host
beforeAll(async () => {
  server = await Hosts.startNative()
  address = server.address
})
afterAll(() => server?.stop())

test('only this computer reaches the server', async () => {
  const { hostname, port } = new URL(address)
  expect(hostname).toBe('127.0.0.1')
  const outside = Client.findOutside()
  expect(
    outside,
    'this computer needs a second address for the test',
  ).toBeDefined()
  await expect(send(`http://${outside}:${port}`, picture)).rejects.toThrow()
})

test('large and many headers are refused', async () => {
  const large = await send(address, {
    ...picture,
    headers: { 'x-large': 'a'.repeat(30_000) },
  })
  expect(large.status).toBe(431)
  const names = Array.from({ length: 80 }, (_, i) => [`x-${i}`, 'a'] as const)
  const many = await send(address, {
    ...picture,
    headers: Object.fromEntries(names),
  })
  expect(many.status).toBe(431)
})

test('a request that is not HTTP is refused', async () => {
  const twice =
    'Content-Length: 3\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n'
  const requests = [
    '\u0000\u0001\u0002\r\n\r\n',
    'GET\r\n\r\n',
    'GET / HTTP/9.9\r\n\r\n',
    `POST /svg HTTP/1.1\r\nHost: a\r\n${twice}`,
  ]
  await Promise.all(
    requests.map(async (request) => {
      const client = await Client.open(address)
      client.socket.write(request)
      await Client.within(client, 5_000)
      expect(client.received(), request).toMatch(/^(HTTP\/1.1 (400|505)|$)/)
    }),
  )
})

test('a connection above the limit closes, and the others continue', async () => {
  const most = 128
  const idle = await Promise.all(
    Array.from({ length: most }, () => Client.open(address)),
  )
  // The server accepts the connections after the client does.
  await Client.sleep(300)
  const extra = await Client.open(address)
  expect(await Client.within(extra, 2_000)).not.toBe(Number.POSITIVE_INFINITY)

  idle[0]!.socket.write(`GET ${picture.path} HTTP/1.1\r\nHost: a\r\n\r\n`)
  await expect
    .poll(() => idle[0]!.received(), { timeout: 5_000 })
    .toMatch(/^HTTP\/1.1 200/)
  for (const client of idle) client.socket.destroy()
  await Client.sleep(300)
  expect((await send(address, picture)).status).toBe(200)
})

test('one connection takes many requests', async () => {
  const client = await Client.open(address)
  client.socket.write(
    `GET ${picture.path} HTTP/1.1\r\nHost: a\r\n\r\n`.repeat(50),
  )
  const count = () => client.received().split('HTTP/1.1 200 OK').length - 1
  await expect.poll(count, { timeout: 5_000 }).toBe(50)
  client.socket.destroy()
})

describe.concurrent('the server does not wait for ever', () => {
  // The server allows 10 seconds for a request and 5 seconds for the next part
  // of a body.
  test('a slow client loses its connection', async () => {
    const [silent, stalled, slow] = await Promise.all(
      [0, 1, 2].map(() => Client.open(address)),
    )
    stalled!.socket.write(
      'POST /svg HTTP/1.1\r\nHost: a\r\nContent-Length: 100\r\n\r\n{',
    )
    slow!.socket.write(`GET ${picture.path} HTTP/1.1\r\n`)
    const drip = setInterval(() => slow!.socket.write('X: a\r\n'), 500)
    const times = await Promise.all(
      [silent!, stalled!, slow!].map((client) => Client.within(client, 20_000)),
    )
    clearInterval(drip)
    expect(times[0], 'a silent client').toBeLessThan(13_000)
    expect(times[1], 'a client that stops in a body').toBeLessThan(8_000)
    expect(times[2], 'a client that sends one header at a time').toBeLessThan(
      13_000,
    )
  })

  test('a client that does not read its reply loses its connection', async () => {
    // A client that never reads its reply fills the buffers of the system
    // first.
    const rows = Array.from({ length: 5_000 }, (_, i) => ({
      day: i,
      visits: i % 97,
    }))
    const label = { position: 'top', text: 'x'.repeat(500) }
    const marks = [{ label, type: 'dot', x: 'day', y: 'visits' }]
    const body = JSON.stringify({ data: rows, marks })
    const client = await Client.open(address)
    client.socket.pause()
    const head = `POST /svg HTTP/1.1\r\nHost: a\r\nContent-Length: ${body.length}\r\n\r\n`
    client.socket.write(`${head}${body}`.repeat(4))
    await Client.sleep(1_000)
    expect((await send(address, picture)).status).toBe(200)

    await Client.sleep(17_000)
    client.socket.resume()
    expect(await Client.within(client, 5_000)).not.toBe(
      Number.POSITIVE_INFINITY,
    )
  })
})

test('a signal stops the server without an error', async () => {
  const other = await Hosts.startNative()
  expect((await send(other.address, picture)).status).toBe(200)
  expect(await other.stop()).toBe(0)
})
