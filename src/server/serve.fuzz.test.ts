import * as path from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import * as Requests from '../../test/fuzz/requests.js'
import * as Search from '../../test/fuzz/search.js'
import * as Svg from '../../test/fuzz/svg.js'
import * as Hosts from '../../test/server/hosts.js'

const statuses = [200, 400, 404, 405, 413, 414]
const timeout = 5_000

let server: Hosts.Host
beforeAll(async () => {
  server = await Hosts.startNative()
})
afterAll(() => server?.stop())

let drawn = 0
/** Returns what is wrong with the replies. The command and the library return the same one. */
async function compare(input: Requests.Input): Promise<string | null> {
  if (input.raw !== undefined) return Requests.sendRaw(server.address, input.raw)
  const [native, library] = await Promise.all([
    Requests.send(server.address, input, timeout),
    Requests.answer(input),
  ])
  // The HTTP layer of the command refuses a broken escape and a huge address by itself, as plain
  // text. The library must also refuse them.
  if (native.head.includes('content-type: text/plain'))
    return library.status >= 400 ? null : `only the command refuses, with ${native.status}`
  for (const key of ['status', 'head', 'body'] as const)
    if (native[key] !== library[key])
      return `${key}: ${[native, library].map((reply) => String(reply[key]).slice(0, 200))}`
  if (!statuses.includes(native.status)) return `status ${native.status}`
  if (input.method === 'HEAD') return native.body === '' ? null : 'HEAD has a body'
  if (native.status === 200) {
    drawn += 1
    return Svg.check(native.body)
  }
  const problem: { readonly message?: string } = JSON.parse(native.body)
  return problem.message ? null : 'a refusal without a message'
}

const check = (input: Requests.Input) => compare(input).catch(String)

const cases = Search.readCases<Requests.Input>(path.join(import.meta.dirname, 'serve.fuzz'))
test.each(cases)('the request $name that once failed has one reply from both', async (item) => {
  expect(await check(item.input)).toBeNull()
})

test(`${Search.runs} strange requests have one reply from both`, { timeout: 0 }, async () => {
  const options = { check, make: Requests.make, name: 'serve', workers: 16 }
  expect(await Search.search(options)).toEqual([])
  expect(drawn).toBeGreaterThan(Search.runs / 10)
  Requests.close()
  // Bytes that are almost HTTP must not stop the server.
  expect(await server.stop()).toBe(0)
})
