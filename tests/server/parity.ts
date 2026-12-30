// Sends the same requests to the native server, and to the packed library in workerd, Node, and
// Bun. Each host must return the same status, headers, and bytes, and the reply that the request
// expects.
//
// Run `bun tests/server/parity.ts` after `bun run build` in `bindings/ts`, and after
// `blood build sanguine.cli.main --release -o dist/sanguine`.

import * as fs from 'node:fs'
import * as path from 'node:path'
import * as Hosts from './hosts.js'
import { type Case, cases, encode } from './requests.js'
import { type Reply, send } from './send.js'

let failures = 0
function report(title: string, problems: readonly string[]): void {
  const found = problems.filter(Boolean)
  const result = found.length > 0 ? 'FAIL' : 'ok'
  console.log([`${result} ${title}`, ...found].join('\n  '))
  if (found.length > 0) failures += 1
}

const cache = { forever: 'public, max-age=31536000, immutable', never: 'no-store' }

/** Compares a reply with the expectation of the case, and with the rules of every reply. */
function check(item: Case, reply: Reply): string[] {
  const { allow, message = '', place = '', status, svg } = item.expect
  const { body, headers } = reply
  const isImage = status === 200
  const policy = headers['content-security-policy'] ?? ''
  const isEmpty = item.method === 'HEAD'
  const problems = [
    reply.status === status ? '' : `status ${reply.status}, expected ${status}: ${body}`,
    headers['content-type'] === (isImage ? 'image/svg+xml' : 'application/json') ? '' : 'type',
    headers['cache-control'] === cache[item.expect.cache ?? 'never'] ? '' : 'cache-control',
    headers['x-content-type-options'] === 'nosniff' ? '' : 'nosniff is absent',
    policy.includes("default-src 'none'") && policy.includes('sandbox') ? '' : 'policy',
    headers.allow === allow ? '' : `allow is ${headers.allow}`,
    isEmpty || headers['content-length'] === String(body.length) ? '' : 'content-length',
    svg && !body.equals(svg) ? 'the command line draws other bytes' : '',
  ]
  if (isEmpty) return [...problems, body.length === 0 ? '' : 'HEAD has a body']
  if (isImage) return [...problems, body.toString().startsWith('<svg ') ? '' : 'no SVG']
  const problem = parse(body)
  const hasMessage = problem.message !== '' && problem.message.includes(message)
  const hasPlace = problem.path === place
  return [...problems, hasMessage ? '' : problem.message, hasPlace ? '' : problem.path]
}

function parse(body: Buffer): { readonly message: string; readonly path: string } {
  try {
    return JSON.parse(body.toString())
  } catch {
    return { message: '', path: `no JSON: ${body}` }
  }
}

function describe(reply: Reply): string {
  const hash = Bun.hash(reply.body).toString(16)
  return JSON.stringify([reply.status, reply.headers, reply.body.length, hash])
}

Hosts.prepare()
const hosts = await Hosts.startAll()
const [native, worker] = hosts
if (!native || !worker) throw new Error('A host is absent.')

/** Returns the status of a refusal. A host can also close the connection during a long body. */
async function refuse(host: Hosts.Host, item: Case): Promise<string> {
  try {
    const { status } = await send(host.address, item)
    return status === item.expect.status ? '' : `${host.name}: status ${status}`
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException
    const isClosed = item.body !== undefined && (code === 'ECONNRESET' || code === 'EPIPE')
    return isClosed ? '' : `${host.name}: ${code}`
  }
}

for (const item of cases) {
  const title = `${item.expect.status} ${item.title}`
  if (item.isRefusedEarly) {
    report(title, await Promise.all(hosts.map((host) => refuse(host, item))))
    continue
  }
  const replies = await Promise.all(hosts.map((host) => send(host.address, item)))
  const first = replies[0]!
  const others = replies.map((reply, i) => {
    const isEqual = describe(reply) === describe(first)
    return isEqual ? '' : `${hosts[i]?.name}: ${describe(reply)}\n  native: ${describe(first)}`
  })
  report(title, [...check(item, first), ...others])
}

{
  const [get, head] = await Promise.all(
    ['GET', 'HEAD'].map((method) => send(worker.address, { ...cases[0]!, method })),
  )
  const isEqual = JSON.stringify(get?.headers) === JSON.stringify(head?.headers)
  report('HEAD has the length of the image', [isEqual ? '' : JSON.stringify(head?.headers)])
}

{
  // A server that fetched an address from a request would reach this one.
  const visits: string[] = []
  const secret = Bun.serve({
    fetch(request) {
      visits.push(request.url)
      return new Response('{"marks":[]}')
    },
    port: 0,
  })
  const target = `http://127.0.0.1:${secret.port}/chart.json`
  const quoted = JSON.stringify(target)
  const chart = `{"data":${quoted},"marks":[{"type":"bar","x":"a","y":"b"}]}`
  const calls = [
    { path: `/svg?source=${encodeURIComponent(target)}` },
    { path: `/svg?source=${encodeURIComponent(chart)}` },
    { path: encode(quoted) },
    { path: `/${target}.svg` },
    { body: chart, method: 'POST', path: '/svg' },
    { body: target, headers: { 'content-type': 'text/uri-list' }, method: 'POST', path: '/svg' },
  ]
  const replies = await Promise.all(
    hosts.flatMap((host) => calls.map((call) => send(host.address, call))),
  )
  const isRefused = replies.every((reply) => reply.status === 400 || reply.status === 404)
  report('an address in a request stays unopened', [
    isRefused ? '' : `statuses ${replies.map((reply) => reply.status)}`,
    visits.length === 0 ? '' : `visits ${visits}`,
  ])
  await secret.stop(true)
}

{
  const [year, other, monthly, first, broken, missing, posted] = await Promise.all(
    [
      { path: '/charts/revenue.svg?year=2025' },
      { path: '/charts/revenue.svg?year=2026' },
      { path: '/charts/monthly.svg' },
      { path: `/charts${encode('{"marks":[]}')}` },
      { path: '/charts/broken.svg' },
      { path: '/charts/costs.svg' },
      { body: '{}', method: 'POST', path: '/charts/revenue.svg' },
    ].map((call) => send(worker.address, call)),
  )
  report('a chart of the application loads its own data', [
    year?.body.includes('>Revenue 2025</text>') ? '' : 'the first year is absent',
    other?.body.includes('>Revenue 2026</text>') ? '' : 'the second year is absent',
    year?.headers['cache-control'] === 'no-store' ? '' : 'a cache can keep private data',
  ])
  report('the application chooses how long a cache keeps a chart', [
    monthly?.headers['cache-control'] === 'public, max-age=300' ? '' : 'cache-control',
  ])
  report('a name of the application comes before a payload', [
    first?.body.includes('>First</text>') ? '' : String(first?.body.subarray(0, 200)),
  ])
  report('a mistake in a chart of the application reaches the application', [
    broken?.status === 500 ? '' : `status ${broken?.status}`,
    broken?.body.includes('ChartError: marks[0].y') ? '' : String(broken?.body),
  ])
  report('an unknown name and another method stay refused', [
    missing?.status === 404 ? '' : `status ${missing?.status}`,
    posted?.status === 405 ? '' : `status ${posted?.status}`,
  ])
}

{
  const library: typeof import('@wevm/sanguine/server') = await import(
    path.join(Hosts.app, 'node_modules/@wevm/sanguine/dist/server.js')
  )
  const { Handler } = library
  const data = Array.from({ length: 5_001 }, (_, day) => ({ day, visits: day % 97 }))
  const marks = [{ type: 'line', x: 'day', y: 'visits' }] as const
  const small = { data: data.slice(0, 9), marks }
  const address = Handler.address(small, { base: `${native.address}/charts/` })
  const [image, posted] = await Promise.all([
    fetch(address),
    fetch(`${native.address}/svg`, { body: JSON.stringify(small), method: 'POST' }),
  ])
  report('the address of a chart draws the same image as its body', [
    address.startsWith(`${native.address}/charts/eN`) ? '' : address,
    image.status === 200 ? '' : `status ${image.status}`,
    (await image.text()) === (await posted.text()) ? '' : 'the images differ',
  ])

  const failure = async (action: () => unknown) => {
    try {
      await action()
      return 'no error'
    } catch (error) {
      return String(error)
    }
  }
  const core = path.join(Hosts.app, 'node_modules/@wevm/sanguine/dist/internal/sanguine.wasm')
  const module = new WebAssembly.Module(fs.readFileSync(core))
  const request = new Request('http://localhost/svg')
  const noise = data.slice(0, 4_000).map(({ day }) => ({ day, visits: Math.sin(day * day) }))
  const errors = await Promise.all([
    failure(() => Handler.address({ data, marks })),
    failure(() => Handler.address({ data: noise, marks })),
    failure(() => Handler.address({ ...small, marks: [{ ...marks[0], style: () => ({}) }] })),
    failure(() =>
      Handler.create({
        charts: { a: () => ({ ...small, marks: [{ ...marks[0], shape: () => '<g/>' }] }) },
      }).fetch(new Request('http://localhost/a.svg')),
    ),
    failure(() => Handler.create({ module }).fetch(request)),
    failure(() => Handler.create({ charts: { 'a b': () => small } }).fetch(request)),
    failure(() =>
      Handler.create({ charts: { a: { draw: () => small, maxAge: -1 } } }).fetch(
        new Request('http://localhost/a.svg'),
      ),
    ),
  ])
  const expected = [
    'ChartError: marks: the marks read 5001 values',
    'bytes, and an address holds 8000',
    'ChartError: marks[0].style: style holds code',
    'ChartError: marks[0].shape: shape holds code',
    'LoadError: The module has no sanguine_serve',
    "ChartError: charts: the name 'a b'",
    'ChartError: maxAge: expected 0 to 31536000 seconds',
  ]
  report(
    'a mistake of the application names its cause',
    expected.map((part, i) => (errors[i]?.includes(part) ? '' : `${errors[i]}, expected ${part}`)),
  )
}

const codes = await Promise.all(hosts.map((host) => host.stop()))
report('the native server stops without an error', [codes[0] === 0 ? '' : `code ${codes[0]}`])
console.log(`${cases.length} requests to ${hosts.length} hosts, ${failures} failures.`)
process.exit(failures > 0 ? 1 : 0)
