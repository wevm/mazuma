// The handler in TypeScript behind the HTTP server of Bun.
import { Picture } from '@wevm/sanguine/image'
import { Handler } from '@wevm/sanguine/server'

const { fetch } = Handler.create({ image: Picture.toBytes })
const server = Bun.serve({ fetch, hostname: '127.0.0.1', port: 0 })
console.log(`http://127.0.0.1:${server.port}`)
