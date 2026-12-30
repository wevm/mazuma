// Checks the limits that only the native server has: the network, slow clients, and connections.
//
// Run `bun tests/server/native.ts` after `blood build sanguine.cli.main --release -o
// dist/sanguine`. The slow clients take about 20 seconds.

import * as fs from 'node:fs'
import * as net from 'node:net'
import * as os from 'node:os'
import * as Hosts from './hosts.js'
import { encode, small } from './requests.js'
import { send } from './send.js'

let failures = 0
function report(title: string, problems: readonly string[]): void {
  const found = problems.filter(Boolean)
  const result = found.length > 0 ? 'FAIL' : 'ok'
  console.log([`${result} ${title}`, ...found].join('\n  '))
  if (found.length > 0) failures += 1
}

type Client = {
  /** Resolves to the milliseconds until the server closed the connection. */
  readonly closed: Promise<number>
  readonly received: () => string
  readonly socket: net.Socket
}

/** Opens a connection without a request. */
function open(address: string): Promise<Client> {
  const { hostname, port } = new URL(address)
  const start = performance.now()
  const socket = net.connect({ host: hostname, port: Number(port) })
  let text = ''
  socket.on('data', (part) => {
    text += part.toString('latin1')
  })
  // A reset also closes the connection.
  socket.on('error', () => {})
  const closed = new Promise<number>((resolve) => {
    socket.on('close', () => resolve(performance.now() - start))
  })
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve({ closed, received: () => text, socket }))
    socket.once('error', reject)
  })
}

const within = (closed: Promise<number>, limit: number) =>
  Promise.race([closed, Bun.sleep(limit).then(() => Number.POSITIVE_INFINITY)])

const picture = { path: encode(small) }

fs.mkdirSync(Hosts.app, { recursive: true })
const server = await Hosts.startNative()
const { address } = server
const { hostname, port } = new URL(address)

{
  const outside = Object.values(os.networkInterfaces())
    .flatMap((list) => list ?? [])
    .find((item) => item.family === 'IPv4' && !item.internal)
  const reached = outside
    ? await send(`http://${outside.address}:${port}`, picture).then(
        () => `${outside.address} answers`,
        () => '',
      )
    : 'this computer has no other address to test'
  report('only this computer reaches the server', [
    hostname === '127.0.0.1' ? '' : `the server listens on ${hostname}`,
    reached,
  ])
}

{
  const large = await send(address, { ...picture, headers: { 'x-large': 'a'.repeat(30_000) } })
  const names = Array.from({ length: 80 }, (_, i) => [`x-${i}`, 'a'] as const)
  const many = await send(address, { ...picture, headers: Object.fromEntries(names) })
  report('large and many headers are refused', [
    large.status === 431 ? '' : `status ${large.status}`,
    many.status === 431 ? '' : `status ${many.status}`,
  ])
}

{
  const wrong = ['\u0000\u0001\u0002\r\n\r\n', 'GET\r\n\r\n', 'GET / HTTP/9.9\r\n\r\n']
  const twice = 'Content-Length: 3\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n'
  const clients = await Promise.all(
    [...wrong, `POST /svg HTTP/1.1\r\nHost: a\r\n${twice}`].map(async (text) => {
      const client = await open(address)
      client.socket.write(text)
      await within(client.closed, 5_000)
      return client.received().slice(0, 12)
    }),
  )
  report('a request that is not HTTP is refused', [
    clients.every((line) => /^HTTP\/1.1 (400|505)/.test(line) || line === '') ? '' : `${clients}`,
  ])
}

{
  const [silent, stalled, slow] = await Promise.all([open(address), open(address), open(address)])
  stalled.socket.write('POST /svg HTTP/1.1\r\nHost: a\r\nContent-Length: 100\r\n\r\n{')
  slow.socket.write(`GET ${picture.path} HTTP/1.1\r\n`)
  const drip = setInterval(() => slow.socket.write('X: a\r\n'), 500)
  const times = await Promise.all(
    [silent, stalled, slow].map((client) => within(client.closed, 20_000)),
  )
  clearInterval(drip)
  const seconds = times.map((time) => (time / 1000).toFixed(1))
  report(`a slow client loses its connection, after ${seconds.join(', ')} seconds`, [
    times[0]! < 13_000 ? '' : 'the silent client stays',
    times[1]! < 8_000 ? '' : 'the client that stops in a body stays',
    times[2]! < 13_000 ? '' : 'the client that sends one header at a time stays',
  ])
}

{
  const most = 128
  const idle = await Promise.all(Array.from({ length: most }, () => open(address)))
  // The server accepts the connections after the client does.
  await Bun.sleep(300)
  const extra = await open(address)
  const time = await within(extra.closed, 2_000)
  idle[0]!.socket.write(`GET ${picture.path} HTTP/1.1\r\nHost: a\r\n\r\n`)
  await Bun.sleep(300)
  const answer = idle[0]!.received()
  for (const client of idle) client.socket.destroy()
  await Bun.sleep(300)
  const next = await send(address, picture)
  report('a connection above the limit closes, and the others continue', [
    Number.isFinite(time) ? '' : 'the connection stays open',
    answer.startsWith('HTTP/1.1 200') ? '' : `an open connection received ${answer.slice(0, 40)}`,
    next.status === 200 ? '' : `status ${next.status}`,
  ])
}

{
  const client = await open(address)
  const request = `GET ${picture.path} HTTP/1.1\r\nHost: a\r\n\r\n`
  client.socket.write(request.repeat(50))
  await Bun.sleep(500)
  const count = client.received().split('HTTP/1.1 200 OK').length - 1
  client.socket.destroy()
  report('one connection takes many requests', [count === 50 ? '' : `${count} replies`])
}

{
  // A client that never reads its reply fills the buffers of the system first.
  const rows = Array.from({ length: 5_000 }, (_, i) => ({ day: i, visits: i % 97 }))
  const label = { position: 'top', text: 'x'.repeat(500) }
  const marks = [{ label, type: 'dot', x: 'day', y: 'visits' }]
  const body = JSON.stringify({ data: rows, marks })
  const client = await open(address)
  client.socket.pause()
  const head = `POST /svg HTTP/1.1\r\nHost: a\r\nContent-Length: ${body.length}\r\n\r\n`
  client.socket.write(`${head}${body}`.repeat(4))
  await Bun.sleep(1_000)
  const other = await send(address, picture)
  await Bun.sleep(17_000)
  client.socket.resume()
  const time = await within(client.closed, 5_000)
  report('a client that does not read its reply loses its connection', [
    other.status === 200 ? '' : `another client received status ${other.status}`,
    Number.isFinite(time) ? '' : 'the connection stays open',
  ])
}

const code = await server.stop()
report('a signal stops the server without an error', [code === 0 ? '' : `code ${code}`])
console.log(`${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)
