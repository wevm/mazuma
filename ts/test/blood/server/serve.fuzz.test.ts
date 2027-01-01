import * as path from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vite-plus/test'
import * as Requests from '../../fuzz/requests.js'
import * as Search from '../../fuzz/search.js'
import * as Svg from '../../fuzz/svg.js'
import * as Hosts from '../../server/hosts.js'

const statuses = [200, 400, 404, 405, 413, 414]
const timeout = 5_000

let server: Hosts.Host
beforeAll(async () => {
  server = await Hosts.startNative()
})
afterAll(() => server?.stop())

let drawn = 0
/**
 * Returns what is wrong with the reply. `src/server.test.ts` compares it with
 * the handler.
 */
async function answer(input: Requests.Input): Promise<string | null> {
  if (input.raw !== undefined)
    return Requests.sendRaw(server.address, input.raw)
  const native = await Requests.send(server.address, input, timeout)
  // The HTTP layer refuses a broken escape and a huge address by itself, as
  // plain text.
  if (native.head.includes('content-type: text/plain'))
    return native.status >= 400 ? null : `plain text with ${native.status}`
  if (!statuses.includes(native.status)) return `status ${native.status}`
  if (input.method === 'HEAD')
    return native.body === '' ? null : 'HEAD has a body'
  if (native.status === 200) {
    drawn += 1
    return Svg.check(native.body)
  }
  const problem: { readonly message?: string | undefined } = JSON.parse(
    native.body,
  )
  return problem.message ? null : 'a refusal without a message'
}

const check = (input: Requests.Input) => answer(input).catch(String)

const runs = Search.countOf(20_000)
const cases = Search.readCases<Requests.Input>(
  path.join(import.meta.dirname, 'serve.fuzz'),
)
test.each(cases)(
  'the request $name that once failed has one reply',
  async (item) => {
    expect(await check(item.input)).toBeNull()
  },
)

test(`${runs} strange requests have one reply`, { timeout: 0 }, async () => {
  const options = {
    check,
    make: Requests.make,
    name: 'serve',
    runs,
    workers: 16,
  }
  expect(await Search.search(options)).toEqual([])
  expect(drawn).toBeGreaterThan(runs / 10)
  Requests.close()
  // Bytes that are almost HTTP must not stop the server.
  expect(await server.stop()).toBe(0)
})
