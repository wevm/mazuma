// The handler in TypeScript behind the HTTP server of Node.
import * as http from 'node:http'
import { Readable } from 'node:stream'
import { Picture } from '@wevm/sanguine/image'
import { Handler } from '@wevm/sanguine/server'

const { fetch } = Handler.create({ image: Picture.toBytes })

const server = http.createServer(async (message, response) => {
  const hasBody = message.method !== 'GET' && message.method !== 'HEAD'
  const request = new Request(new URL(message.url ?? '/', 'http://localhost'), {
    body: hasBody
      ? (Readable.toWeb(message) as unknown as ReadableStream)
      : null,
    duplex: 'half',
    method: message.method ?? 'GET',
  } as RequestInit)
  const reply = await fetch(request)
  response.writeHead(reply.status, Object.fromEntries(reply.headers))
  response.end(new Uint8Array(await reply.arrayBuffer()))
})
server.listen(0, '127.0.0.1', () => {
  const address = server.address()
  if (address && typeof address === 'object')
    console.log(`http://127.0.0.1:${address.port}`)
})
process.on('SIGTERM', () => process.exit(0))
