// The handler behind the HTTP server of Bun.

import { Handler } from '@wevm/sanguine/server'

const { fetch } = Handler.create()
const server = Bun.serve({ fetch, hostname: '127.0.0.1', port: 0 })
console.log(`http://127.0.0.1:${server.port}`)
