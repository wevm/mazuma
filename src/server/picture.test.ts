import * as childProcess from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterAll, beforeAll, expect, test } from 'vitest'
import * as Charts from '../../test/charts.js'
import * as Command from '../../test/command.js'
import * as Png from '../../test/png.js'
import * as Hosts from '../../test/server/hosts.js'
import * as Messages from '../../test/server/messages.js'
import { type Call, send } from '../../test/server/send.js'

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'sanguine-server-'))
let hosts: readonly Hosts.Host[] = []
beforeAll(async () => {
  const { startBun, startNative, startNode, startWorker } = Hosts
  const others = await Hosts.startAll([startNative, startWorker, startNode, startBun])
  hosts = [...others, ...(await Hosts.startTypescript())]
}, Hosts.timeout)
afterAll(async () => {
  await Hosts.stopAll(hosts)
  fs.rmSync(folder, { recursive: true })
})

/**
 * Sends a request to each host, and returns the reply that all of them share. `isLater` states that
 * the implementation in TypeScript has no round chart yet.
 */
async function ask(call: Call, isLater = false) {
  const replies = await Promise.all(hosts.map((host) => send(host.address, call)))
  const [first, ...others] = replies
  for (const [i, reply] of others.entries()) {
    const { name } = hosts[i + 1]!
    if (isLater && name.endsWith('typescript')) expect(reply.status, name).toBe(400)
    else expect(Messages.describe(reply), name).toEqual(Messages.describe(first!))
  }
  return first!
}

/** Draws a shared chart with the command line. */
function draw(item: Charts.Case, name: string, args: readonly string[] = []): Buffer {
  const file = path.join(folder, name)
  childProcess.execFileSync(Command.binary, ['draw', ...item.args, ...args, '--out', file], {
    cwd: Charts.folder,
    stdio: 'pipe',
  })
  return fs.readFileSync(file)
}

const { encode, small } = Messages
const [lines, donut] = Charts.pick(['lines', 'donut']) as [Charts.Case, Charts.Case]
const textOf = (item: Charts.Case) => JSON.stringify(Charts.read(item))
/** Returns the address of a chart with another kind of image. */
const at = (text: string, end: string) => encode(text).replace('.svg', end)

test.each([
  ['png', lines, []],
  ['webp', lines, []],
  ['png', donut, []],
  ['webp', donut, []],
  ['png', lines, ['--scale', '1.5', '--appearance', 'dark']],
] as const)('every host draws the %s of the command line', async (format, item, args) => {
  const query = args.length > 0 ? '?scale=1.5&appearance=dark&utm_source=mail' : ''
  const path = at(textOf(item), `.${format}${query}`)
  const reply = await ask({ path }, item === donut)
  expect(reply.status).toBe(200)
  expect(reply.headers['content-type']).toBe(`image/${format}`)
  expect(reply.headers['cache-control']).toContain('immutable')
  expect(reply.body.equals(draw(item, `${item.name}.${format}`, args))).toBe(true)
})

test('a body and a source become pictures too', async () => {
  const own = await ask({ path: at(small, '.png') })
  const posted = await ask({ body: small, method: 'POST', path: '/png' })
  expect(posted.headers['cache-control']).toBe('no-store')
  expect(posted.body.equals(own.body)).toBe(true)
  const source = encodeURIComponent(small)
  expect((await ask({ path: `/png?source=${source}` })).body.equals(own.body)).toBe(true)
  const head = await ask({ method: 'HEAD', path: at(small, '.png') })
  expect(head.headers).toEqual(own.headers)
  expect(head.body).toHaveLength(0)
})

const pie = small.replace(/\{"type.*\}\]/, '{"type":"arc","value":"sales"}]')
test.each([
  ['a chart without a size has the shape of a preview', small, [1_200, 630]],
  ['a chart keeps its own size', small.replace('{', '{"width":500,'), [1_000, 600]],
  ['a pie has the shape of a preview', pie, [1_200, 630]],
])('%s', async (_, text, size) => {
  const { body } = await ask({ path: at(text, '.png?preview') }, text === pie)
  const { height, width } = Png.read(body)
  expect([width, height]).toEqual(size)
})

const wide = small.replace('{', '{"width":3000,"height":1000,')
test.each([
  ['a scale above the limit', '.png?scale=4.5', small, 'scale is a number from 0.5 to 4'],
  ['a scale that is no number', '.webp?scale=big', small, 'scale is a number from 0.5 to 4'],
  ['an unknown appearance', '.png?appearance=blue', small, 'appearance is light or dark'],
  ['a broken escape', '.png?scale=%FF', small, 'percent-encoded'],
  ['too many pixels', '.png', wide, '12000000 pixels, and the most is 2500000'],
])('every host refuses %s', async (_, end, text, message) => {
  const reply = await ask({ path: at(text, end) })
  expect(reply.status).toBe(400)
  expect(Messages.readProblem(reply).message).toContain(message)
})

test('an SVG does not read the options of a picture', async () => {
  const plain = await ask({ path: encode(small) })
  const other = await ask({ path: `${encode(small)}?scale=9&appearance=blue` })
  expect(other.body.equals(plain.body)).toBe(true)
})
