// Opens connections without the rules of an HTTP client: slow, broken, and
// silent ones.

import * as net from 'node:net'
import * as os from 'node:os'

export type Client = {
  /** Resolves to the milliseconds until the server closed the connection. */
  readonly closed: Promise<number>
  readonly received: () => string
  readonly socket: net.Socket
}

/** Opens a connection without a request. */
export function open(address: string): Promise<Client> {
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
    socket.once('connect', () =>
      resolve({ closed, received: () => text, socket }),
    )
    socket.once('error', reject)
  })
}

export const sleep = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds))

/**
 * Waits for the end of a connection. The time is `Infinity` when the connection
 * stays open.
 */
export const within = (client: Client, limit: number) =>
  Promise.race([
    client.closed,
    sleep(limit).then(() => Number.POSITIVE_INFINITY),
  ])

/** Returns an address of this computer that other computers can reach. */
export function findOutside(): string | undefined {
  return Object.values(os.networkInterfaces())
    .flatMap((list) => list ?? [])
    .find((item) => item.family === 'IPv4' && !item.internal)?.address
}
