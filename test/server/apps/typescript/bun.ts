// The handler in TypeScript behind the HTTP server of Bun.

import { image } from '@wevm/sanguine-typescript/image'
import { Handler } from '@wevm/sanguine-typescript/server'

const { fetch } = Handler.create({ image })
const server = Bun.serve({ fetch, hostname: '127.0.0.1', port: 0 })
console.log(`http://127.0.0.1:${server.port}`)
