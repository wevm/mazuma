import { ChartFile, Marks } from 'mazuma'
import { Picture } from 'mazuma/image'
import { Handler } from 'mazuma/server'
import { afterAll, beforeAll, expect, test } from 'vite-plus/test'
import * as Bytes from '../../test/bytes.js'
import * as Charts from '../../test/fuzz/charts.js'
import type { Random } from '../../test/fuzz/random.js'
import * as Requests from '../../test/fuzz/requests.js'
import * as Search from '../../test/fuzz/search.js'
import mistakes from '../../test/mistakes.json' with { type: 'json' }
import { parts } from '../../test/parity/parts.js'
import * as Png from '../../test/png.js'
import * as Hosts from '../../test/server/hosts.js'
import { encode } from '../../test/server/messages.js'

const sales = [
  { month: 'Jan', revenue: 41200, year: 2025 },
  { month: 'Jan', revenue: 52300, year: 2026 },
]
const marks = [Marks.bar({ x: 'month', y: 'revenue' })]
const file = { data: sales, marks: [{ type: 'bar', x: 'month', y: 'revenue' }] }

const own = Handler.create({ image: Picture.toBytes })

let core: Hosts.Host
beforeAll(async () => {
  core = await Hosts.startNative()
})
afterAll(async () => {
  Requests.close()
  await core.stop()
})
/** Sends a request to the server of the command line. */
const askCore = (input: Requests.Input) =>
  Requests.send(core.address, input, 10_000)

const payload = 'eJyrVspNLMouVrKKjq0FABv6BE0'
const { fetch } = Handler.create({
  charts: {
    [payload]: () => ({ data: sales, marks, title: 'First' }),
    broken: () =>
      ChartFile.parse({
        ...file,
        marks: [{ type: 'bar', x: 'month', y: 'profit' }],
      }),
    monthly: { draw: () => ({ data: sales, marks }), maxAge: 300 },
    revenue: async (request) => {
      const year = Number(new URL(request.url).searchParams.get('year'))
      return {
        data: sales.filter((row) => row.year === year),
        marks,
        title: `Revenue ${year}`,
      }
    },
    small: () => ({ data: sales, height: 60, marks }),
  },
  image: Picture.toBytes,
})
const ask = (path: string, options?: RequestInit) =>
  fetch(new Request(`https://example.com/charts/${path}`, options))

test('a chart of the application loads its own data', async () => {
  for (const year of [2025, 2026]) {
    const reply = await ask(`revenue.svg?year=${year}`)
    expect(await reply.text()).toContain(`>Revenue ${year}</text>`)
    expect(
      reply.headers.get('cache-control'),
      'a cache can keep private data',
    ).toBe('no-store')
  }
})

test('the application chooses how long a cache keeps a chart', async () => {
  const reply = await ask('monthly.svg')
  expect(reply.headers.get('cache-control')).toBe('public, max-age=300')
})

test('a name of the application comes before a payload', async () => {
  expect(await (await ask(`${payload}.svg`)).text()).toContain('>First</text>')
})

test('an unknown name and another method stay refused', async () => {
  expect((await ask('costs.svg')).status).toBe(404)
  const reply = await ask('revenue.svg', { body: '{}', method: 'POST' })
  expect([reply.status, reply.headers.get('allow')]).toEqual([405, 'GET, HEAD'])
})

test('a mistake of the application rejects', async () => {
  const mistake = (message: string) =>
    expect.objectContaining({
      message: expect.stringContaining(message),
      name: 'ChartFile.FileError',
    })
  await expect(ask('broken.svg')).rejects.toEqual(
    mistake('marks[0].y: no column'),
  )
  await expect(ask('small.svg')).rejects.toEqual(
    mistake('height: the chart is too low'),
  )
  const draw = () => ({ data: sales, marks })
  for (const [charts, message] of [
    [{ 'a b': draw }, "charts: the name 'a b'"],
    [{ a: { draw, maxAge: -1 } }, 'maxAge: expected 0 to 31536000 seconds'],
  ] as const) {
    const reply = Handler.create({ charts }).fetch(
      new Request('http://localhost/a.svg'),
    )
    await expect(reply).rejects.toEqual(mistake(message))
  }
})

test('a chart of the application becomes a picture under its own name', async () => {
  const reply = await ask('monthly.webp')
  expect(reply.headers.get('content-type')).toBe('image/webp')
  expect(reply.headers.get('cache-control')).toBe('public, max-age=300')
  const { height, width } = Png.read(
    Buffer.from(await (await ask('monthly.png?preview')).arrayBuffer()),
  )
  expect([width, height]).toEqual([1_200, 630])
})

test('a handler without the function for pictures knows no address of one', async () => {
  const own = Handler.create()
  for (const [end, status] of [
    ['.svg', 200],
    ['.png', 404],
    ['.webp', 404],
  ] as const) {
    const path = encode(JSON.stringify(file)).replace('.svg', end)
    expect(
      (await own.fetch(new Request(`http://localhost${path}`))).status,
    ).toBe(status)
  }
})

test('the address of a chart file draws the same image as its body', async () => {
  const address = await Handler.address(file, {
    base: 'https://example.com/charts/',
  })
  expect(address).toMatch(/^https:\/\/example\.com\/charts\/eJ[\w-]+\.svg$/)
  const body = JSON.stringify(file)
  const [own, posted] = [
    await fetch(new Request(address)),
    await ask('svg', { body, method: 'POST' }),
  ]
  expect(own.status).toBe(200)
  expect(await own.text()).toBe(await posted.text())
})

test('the address of a picture carries its options', async () => {
  const options = {
    appearance: 'dark',
    format: 'png',
    isPreview: true,
    scale: 1,
  } as const
  const address = await Handler.address(file, options)
  expect(address).toMatch(/\.png\?appearance=dark&preview&scale=1$/)
  const reply = await fetch(new Request(`https://example.com${address}`))
  const { data, height, width } = Png.read(
    Buffer.from(await reply.arrayBuffer()),
  )
  expect([width, height]).toEqual([600, 315])
  expect(data[0], 'the card is dark').toBeLessThan(64)
  // An SVG follows its reader, so its address has no options.
  expect(await Handler.address(file, { ...options, format: 'svg' })).toMatch(
    /\.svg$/,
  )
})

test('an address refuses a chart that it cannot hold', async () => {
  const mark = { type: 'line', x: 'day', y: 'visits' }
  const rows = (count: number) =>
    Array.from({ length: count }, (_, day) => ({
      day,
      visits: Math.sin(day * day),
    }))
  const refusal = (chart: object) => expect(Handler.address(chart)).rejects
  await refusal({
    data: rows(5_001).map(({ day }) => ({ day, visits: 1 })),
    marks: [mark],
  }).toThrow('marks: the marks read 5001 values')
  await refusal({ data: rows(4_000), marks: [mark] }).toThrow(
    'bytes, and an address holds 8000',
  )
  await refusal({
    data: rows(4),
    marks: [{ ...mark, style: () => ({}) }],
  }).toThrow('holds code')
})

/** Rows with more names than a chart has series. */
const crowd = Array.from({ length: 257 }, (_, i) => ({
  k: `k${i}`,
  n: `n${i}`,
  v: 1,
}))

test.for([
  [
    'axes.y.domain',
    { axes: { y: { domain: [9e9, null] } } },
    'the data lies outside the domain',
  ],
  [
    'axes.y.tick_step',
    { axes: { y: { tick_step: 1e-3 } } },
    'more than 1000 ticks',
  ],
  [
    'axes.x',
    { axes: { x: { type: 'time' } }, data: [{ month: 1e15, revenue: 1 }] },
    'the years 1',
  ],
  [
    'height',
    { height: 100, legend: 'left', title: 'Revenue' },
    'too low for its legend',
  ],
  ['width', { width: 60 }, 'too narrow for its labels'],
  [
    'marks',
    { data: crowd, marks: [{ fill: 'k', type: 'bar', x: 'k', y: 'v' }] },
    'a chart holds 256 series or fewer',
  ],
  [
    'marks[0]',
    { data: crowd, marks: [{ names: 'k', type: 'arc', value: 'v' }] },
    'a chart holds 256 series or fewer',
  ],
  [
    'marks[1]',
    {
      data: crowd.slice(0, 200),
      marks: ['k', 'n'].map((names) => ({ names, type: 'arc', value: 'v' })),
    },
    'a chart holds 256 series or fewer',
  ],
] as const)(
  'a limit at %s has the reply of the core',
  async ([path, more, words]) => {
    const input = {
      body: JSON.stringify({ ...file, ...more }),
      method: 'POST',
      path: '/svg',
    }
    const reply = await Requests.answer(input, own)
    expect(reply).toEqual(await askCore(input))
    expect(JSON.parse(reply.body)).toEqual({
      message: expect.stringContaining(words),
      path,
    })
  },
)

const runs = Search.countOf(10_000)
const names = Object.keys(parts)
/** Puts a chart of one of the parts in a request, or a text that is no JSON. */
function make(random: Random): Requests.Input {
  const chart = JSON.stringify(parts[random.pick(names)]!.make(random))
  // A letter of two units can lose one of them, and no address holds the other
  // one.
  const other = random.below(6)
    ? chart
    : Charts.scramble(random, chart).toWellFormed()
  try {
    JSON.parse(other)
    return Requests.wrap(random, chart)
  } catch {
    return Requests.wrap(random, other)
  }
}

/**
 * Returns what differs between the reply of the core and the one of this
 * handler.
 */
async function check(input: Requests.Input): Promise<string | null> {
  const [a, b] = await Promise.all([
    askCore(input),
    Requests.answer(input, own),
  ])
  // The HTTP layer of the command line refuses a broken escape by itself, as
  // plain text.
  if (a.head.includes('content-type: text/plain'))
    return b.status >= 400 ? null : 'only the core refuses'
  for (const key of ['status', 'head', 'body'] as const)
    if (a[key] !== b[key])
      return `${key}: ${[a, b].map((reply) => String(reply[key]).slice(0, 300))}`
  return null
}

test(
  `${runs} random requests have the replies of the core`,
  { timeout: 0 },
  async () => {
    const options = { check, make, name: 'requests', runs, workers: 1 }
    expect(await Search.search(options)).toEqual([])
  },
)

test('a chart with one rule has the words of the core', async () => {
  const chart = { data: [], marks: [{ type: 'rule', y: 4 }] }
  const body = JSON.stringify(chart)
  expect(await check({ body, method: 'POST', path: '/svg' })).toBeNull()
})

test('every mistake in a chart file has the place and the words of the core', async () => {
  const wrong = await Promise.all(
    mistakes.map((chart) =>
      check({ body: JSON.stringify(chart), method: 'POST', path: '/svg' }),
    ),
  )
  expect(
    wrong.flatMap((problem, i) =>
      problem ? [`${problem} ${JSON.stringify(mistakes[i])}`] : [],
    ),
  ).toEqual([])
})

/** Makes a chart of one of the parts, and changes one place of it. */
function makeChanged(random: Random): Requests.Input {
  const [chart, donor] = [0, 1].map(() => {
    const own = parts[random.pick(names)]!.make(random)
    return JSON.parse(JSON.stringify(own))
  }) as [object, object]
  Charts.mutate(random, chart as never, donor as never)
  return {
    body: JSON.stringify(chart).toWellFormed(),
    method: 'POST',
    path: '/svg',
  }
}

/**
 * A chart with several mistakes reports one of them, and the core can meet
 * another one first.
 */
async function checkChanged(input: Requests.Input): Promise<string | null> {
  const replies = await Promise.all([
    askCore(input),
    Requests.answer(input, own),
  ])
  return replies.every(({ status }) => status === 400) ? null : check(input)
}

test(
  `${runs} changed charts have the replies of the core`,
  { timeout: 0 },
  async () => {
    const options = {
      check: checkChanged,
      make: makeChanged,
      name: 'changed',
      runs,
      workers: 1,
    }
    expect(await Search.search(options)).toEqual([])
  },
)

test('the rules of a handler add little to the reader of chart files', () => {
  const chart = Bytes.measure(`import * as Chart from 'mazuma/Chart'
    import * as ChartFile from 'mazuma/ChartFile'
    globalThis.draw = (file) => Chart.toSvg(ChartFile.parse(file))`)
  const { gzip } =
    Bytes.measure(`import * as Handler from 'mazuma/server/Handler'
    globalThis.handler = Handler.create()`)
  expect(gzip - chart.gzip).toBeLessThanOrEqual(4_830)
})
