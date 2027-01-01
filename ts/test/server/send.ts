// Sends requests without a change to the path or the headers, and returns every
// byte of the reply.

import * as http from 'node:http'

export type Call = {
  readonly body?: Uint8Array | string | undefined
  readonly headers?: Readonly<Record<string, string>> | undefined
  readonly method?: string | undefined
  /** The path with its query, as it goes over the network. */
  readonly path: string
}

export type Reply = {
  readonly body: Buffer
  readonly headers: Readonly<Record<string, string>>
  readonly status: number
}

// A connection has these headers. They do not belong to the reply of the
// server.
const transport = ['connection', 'date', 'keep-alive', 'transfer-encoding']

/** Sends one request on its own connection. */
export function send(host: string, call: Call): Promise<Reply> {
  const { body, headers = {}, method = 'GET', path } = call
  const { hostname, port } = new URL(host)
  const isChunked = headers['transfer-encoding'] === 'chunked'
  const hasLength = body !== undefined && !isChunked
  const length = hasLength ? { 'content-length': Buffer.byteLength(body) } : {}
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        agent: false,
        headers: { ...headers, ...length },
        hostname,
        method,
        path,
        port,
      },
      (response) => {
        const parts: Buffer[] = []
        response.on('data', (part: Buffer) => parts.push(part))
        response.on('error', reject)
        response.on('end', () => {
          const names = Object.keys(response.headers).filter(
            (name) => !transport.includes(name),
          )
          resolve({
            body: Buffer.concat(parts),
            headers: Object.fromEntries(
              names
                .sort()
                .map((name) => [name, String(response.headers[name])]),
            ),
            status: response.statusCode ?? 0,
          })
        })
      },
    )
    request.on('error', reject)
    request.end(body)
  })
}
