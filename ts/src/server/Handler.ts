/**
 * @module Answers web requests with charts. It keeps nothing between two
 * requests.
 */
import type * as Chart from '../Chart.js'
import * as ChartFile from '../ChartFile.js'
import type * as Scene from '../Scene.js'
import * as Broken from '../internal/json/broken.js'
import * as Limits from '../internal/json/limits.js'
import { FileError } from '../internal/json/reader.js'
import { place } from '../internal/layout.js'
import * as Payload from '../internal/payload.js'
import { Refusal, limits } from '../internal/refusal.js'
import * as Route from '../internal/route.js'
import * as Svg from '../internal/svg.js'

/** Makes a chart for one request. It can load its own data. */
export type Draw = (request: Request) => Chart.Chart | Promise<Chart.Chart>

/** A chart that the application names. */
export type Named =
  | Draw
  | {
      /** Makes the chart. */
      readonly draw: Draw
      /**
       * Seconds that every cache can keep the image, and share it between
       * readers. With 0, no cache keeps the image.
       * @default 0
       */
      readonly maxAge?: number | undefined
    }

/**
 * Draws a chart, or the text of a chart file, as the bytes of a PNG or a WebP.
 * `Picture.toBytes` of `@wevm/sanguine/image` is one.
 */
export type Image = (
  chart: Chart.Chart | string,
  options: Omit<Route.Want, 'isPreview'>,
) => Uint8Array<ArrayBuffer>

/** What answers the requests for charts. */
export type Handler = {
  /** Answers one request. The last part of the path names the chart. */
  readonly fetch: (request: Request) => Promise<Response>
}

/** The values of `cache-control`. */
const caches = {
  /**
   * A chart in an address never changes. One year is the most that HTTP has.
   */
  forever: 'public, max-age=31536000, immutable',
  never: 'no-store',
}

/**
 * Makes a handler for charts. It opens no address from a request. A mistake in
 * a request becomes a reply, and a mistake in a chart of the application
 * rejects.
 *
 * @example
 * ```ts
 * import { Bar } from '@wevm/sanguine'
 * import { Picture } from '@wevm/sanguine/image'
 * import { Handler } from '@wevm/sanguine/server'
 *
 * const { fetch } = Handler.create({
 *   charts: {
 *     revenue: () => ({
 *       data: [
 *         { month: 'Jan', revenue: 41200 },
 *         { month: 'Feb', revenue: 38900 },
 *       ],
 *       marks: [Bar.create({ x: 'month', y: 'revenue' })],
 *     }),
 *   },
 *   image: Picture.toBytes,
 * })
 *
 * const reply = await fetch(new Request('https://example.com/revenue.png'))
 * reply.headers.get('content-type')
 * // 'image/png'
 * ```
 *
 * @param options - The charts of the application, and what paints a picture.
 * @returns A handler for each request, as Bun, Deno, and a Worker take it.
 */
export function create(options: create.Options = {}): Handler {
  const { image } = options
  const charts = new Map(Object.entries(options.charts ?? {}))
  const wrong = [...charts.keys()].find((name) => !/^[\w.~-]+$/.test(name))

  const answer = async (request: Request): Promise<Response> => {
    const { method, url } = request
    const { pathname, search } = new URL(url)
    const route = Route.find(pathname + search, !!image)
    const { name, query, want } = route
    const named = charts.get(name)
    const isOpen = !name
    if (method === 'POST' && isOpen) {
      const body = await Payload.read(request.body, limits.body)
      if (body.length > limits.body)
        throw new Refusal({
          message: `a body holds ${limits.body} bytes or fewer`,
          status: 413,
        })
      return toImage(drawText(body, want, image), want, caches.never)
    }
    if (method !== 'GET' && method !== 'HEAD') {
      const allow = isOpen ? 'GET, HEAD, POST' : 'GET, HEAD'
      throw new Refusal({
        allow,
        message: `this address takes ${allow}`,
        status: 405,
      })
    }
    if (named) {
      const { draw, maxAge = 0 } =
        typeof named === 'function' ? { draw: named } : named
      const chart = await draw(request)
      if (!(maxAge >= 0 && maxAge <= 31_536_000))
        throw new FileError({
          path: 'maxAge',
          reason: 'expected 0 to 31536000 seconds',
        })
      const age = Math.floor(maxAge)
      const cache = age ? `public, max-age=${age}` : caches.never
      return toImage(drawChart(chart, want, image), want, cache)
    }
    const text = isOpen
      ? sourceOf(query)
      : await Payload.unpack(Route.payloadOf(route))
    return toImage(drawText(text, want, image), want, caches.forever)
  }

  return {
    async fetch(request) {
      if (wrong !== undefined)
        throw new FileError({
          path: 'charts',
          reason: `the name '${wrong}' holds more than letters, digits, and - . _ ~`,
        })
      const reply = await answer(request).catch((error) => {
        if (error instanceof Refusal) return toProblem(error)
        throw error
      })
      return request.method === 'HEAD' ? new Response(null, reply) : reply
    },
  }
}

export declare namespace create {
  type Options = {
    /**
     * The charts of the application. `/revenue.svg` draws the chart `revenue`.
     */
    readonly charts?: Readonly<Record<string, Named>> | undefined
    /**
     * Draws the addresses with `.png` and `.webp`. Without it, they are
     * unknown.
     */
    readonly image?: Image | undefined
  }
}

/**
 * Returns the address of an image that holds a whole chart file. It rejects
 * with a `ChartFile.FileError` for a chart that the server refuses, or that
 * does not fit in an address.
 *
 * @example
 * ```ts
 * import { Handler } from '@wevm/sanguine/server'
 *
 * await Handler.address(
 *   {
 *     data: [{ month: 'Jan', revenue: 41200 }],
 *     marks: [{ type: 'bar', x: 'month', y: 'revenue' }],
 *   },
 *   { base: 'https://example.com/charts', format: 'png' },
 * )
 * // 'https://example.com/charts/eJw9y0EKgCAQQNG7_LWLilZzhK4QLiYSgtDCLBLx7kFE-_cK…'
 * ```
 *
 * @param file - A chart file as an object. An address holds no functions.
 * @param options - The handler, and the kind and the look of the image.
 * @returns The address of the image.
 */
export async function address(
  file: object,
  options: address.Options = {},
): Promise<string> {
  const { appearance, base = '', format = 'svg', isPreview, scale } = options
  // A file cannot hold code, so the reader refuses the place of each function.
  const code = (_: string, value: unknown) =>
    typeof value === 'function' || value
  const text = new TextEncoder().encode(JSON.stringify(file, code))
  let payload: string
  try {
    if (text.length > limits.chart) throw Payload.refuseSize()
    read(text)
    payload = await Payload.pack(text)
    const { length } = payload
    if (length > limits.payload) {
      const sizes = `${length} bytes, and an address holds ${limits.payload}`
      throw new Refusal({
        message: `the chart needs ${sizes}, send it to POST /svg`,
        status: 413,
      })
    }
  } catch (error) {
    throw error instanceof Refusal
      ? new FileError({ path: error.path, reason: error.message })
      : error
  }
  const query = [
    appearance && `appearance=${appearance}`,
    isPreview && 'preview',
    scale !== undefined && `scale=${scale}`,
  ].filter(Boolean)
  const end = format === 'svg' || !query[0] ? '' : `?${query.join('&')}`
  return `${String(base).replace(/\/$/, '')}/${payload}.${format}${end}`
}

export declare namespace address {
  type ErrorType = FileError
  type Options = {
    /**
     * The colors of a PNG or a WebP. An SVG follows the setting of its reader.
     * @default 'light'
     */
    readonly appearance?: 'dark' | 'light' | undefined
    /**
     * The address of the handler, such as `https://example.com/charts`.
     * @default ''
     */
    readonly base?: string | URL | undefined
    /**
     * The kind of the image. Mail, chats, and social networks show PNG.
     * @default 'svg'
     */
    readonly format?: Route.Format | 'svg' | undefined
    /**
     * Whether a PNG or a WebP has the 1,200 by 630 pixels that chats and social
     * networks show beside a link. A chart with its own `width` or `height`
     * keeps it.
     * @default false
     */
    readonly isPreview?: boolean | undefined
    /**
     * Pixels of a PNG or a WebP for each pixel of the chart, from 0.5 to 4.
     * @default 2
     */
    readonly scale?: number | undefined
  }
}

/** A chart file that the reader accepts. */
type File = { readonly data?: unknown; readonly marks: readonly Mark[] }
type Mark = Readonly<Record<string, unknown>> & { readonly type: string }

/** The data of a flow. */
type Lists = {
  readonly [name in 'links' | 'nodes']?: readonly unknown[] | undefined
}

/** The data of a tree. */
type Node = { readonly children?: readonly Node[] | null | undefined }

/** The marks without straight axes. */
const rounds = ['arc', 'flow', 'funnel', 'needle', 'tree']

type Want = Route.Want | undefined

/** Returns the chart in the query. */
function sourceOf(query: string): Uint8Array {
  const text = Route.valueOf(query, 'source')
  if (text === undefined)
    throw new Refusal({
      message: 'the query needs the chart in source',
      status: 400,
    })
  return new TextEncoder().encode(text)
}

/** Reads a chart from a request, and the file that holds it. */
function read(bytes: Uint8Array): readonly [chart: Chart.Chart, file: object] {
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      bytes,
    )
  } catch {
    throw new Refusal({ message: 'the chart is not UTF-8 text', status: 400 })
  }
  let file: object
  try {
    file = JSON.parse(text)
  } catch {
    const [line, column] = Broken.find(text)
    throw new Refusal({
      message: `invalid JSON at line ${line}, column ${column}`,
      status: 400,
    })
  }
  const chart = attempt(() => Limits.check(ChartFile.parse(text), file))
  const count = countOf(file as File)
  if (count > limits.points) {
    const message = `the marks read ${count} values, and this server draws ${limits.points} or fewer`
    throw new Refusal({ path: 'marks', message, status: 413 })
  }
  return [chart, file]
}

/** Turns a mistake in the chart of a request into a refusal. */
function attempt<value>(run: () => value): value {
  try {
    return run()
  } catch (error) {
    if (!(error instanceof FileError)) throw error
    throw new Refusal({ path: error.path, message: error.reason, status: 400 })
  }
}

/** Returns the largest number of values that the marks read. */
function countOf(file: File): number {
  const { data = [], marks } = file
  const isRound = marks.some(({ type }) => rounds.includes(type))
  return marks.reduce(
    (sum, mark) => sum + sizeOf({ data, ...mark }, isRound),
    0,
  )
}

/**
 * Returns the number of values that a mark reads. `isRound` states that the
 * chart has no straight axes.
 */
function sizeOf(mark: Mark, isRound: boolean): number {
  const { data, type, x = [], x1, x2, y = [], y1, y2 } = mark
  // A mark beside a round one is one item in the core.
  if (isRound && (type === 'needle' || !rounds.includes(type))) return 1
  if (type === 'tree') return countNodes(data as Node | readonly Node[])
  if (type === 'flow' && !Array.isArray(data)) {
    const { links = [], nodes = [] } = data as Lists
    return links.length + nodes.length
  }
  const [across, down] = [[x].flat(), [y].flat()]
  // An arc, a flow, and a funnel name their fields in other keys.
  const isFixed =
    !['arc', 'flow', 'funnel'].includes(type) &&
    ![...across, ...down, x1, x2, y1, y2].some(
      (channel) => typeof channel === 'string',
    )
  const rows = isFixed ? 1 : (data as readonly unknown[]).length
  return rows * Math.max(across.length, down.length, 1)
}

/** Counts the nodes of a tree. A list of nodes has a root without a name. */
function countNodes(data: Node | readonly Node[]): number {
  const nodes: Node[] = ['length' in data ? { children: data } : data]
  for (const { children } of nodes) nodes.push(...(children ?? []))
  return nodes.length
}

/** Draws a chart from a request, within every limit. */
function drawText(
  bytes: Uint8Array,
  want: Want,
  image: Image | undefined,
): Uint8Array<ArrayBuffer> {
  const [chart, file] = read(bytes)
  const drawn = attempt(() => drawChart(chart, want, image, file))
  if (drawn.length > limits.image)
    throw new Refusal({
      message: `an image holds ${limits.image} bytes or fewer`,
      status: 413,
    })
  return drawn
}

/** Draws a chart. A picture of a `file` has the bytes of the command line. */
function drawChart(
  chart: Chart.Chart,
  want: Want,
  image: Image | undefined,
  file?: object,
): Uint8Array<ArrayBuffer> {
  // The handler takes the address of a picture only with `image`.
  if (!want || !image)
    return new TextEncoder().encode(Svg.write(arrange(chart)))
  const { isPreview, ...options } = want
  let size: Pick<Chart.Chart, 'height' | 'width'> = {}
  if (isPreview) {
    if (!chart.width && !chart.height) size = { height: 315, width: 600 }
    try {
      arrange({ ...chart, ...size })
    } catch {
      // A chart that needs more height than a preview has follows its content.
      size = { ...size, height: undefined }
    }
  }
  const own = { ...chart, ...size }
  const { height, width } = arrange(own)
  const pixelsOf = (side: number) =>
    Math.max(Math.round(side * options.scale), 1)
  const count = pixelsOf(width) * pixelsOf(height)
  if (count > limits.pixels) {
    const sizes = `${count} pixels, and the most is ${limits.pixels}`
    throw new FileError({
      path: '',
      reason: `the picture has ${sizes}, use a lower scale or size`,
    })
  }
  return image(file ? JSON.stringify({ ...file, ...size }) : own, options)
}

/**
 * Places a chart. A picture without space for the marks shows nothing, so it is
 * a mistake.
 */
function arrange(chart: Chart.Chart): Scene.Scene {
  const scene = place(chart, chart.width ?? 640)
  const [, , width, height] = scene.plot
  if (width < Limits.plotMin)
    throw new FileError({
      path: 'width',
      reason: 'the chart is too narrow for its labels',
    })
  if (height < Limits.plotMin)
    throw new FileError({
      path: 'height',
      reason: 'the chart is too low for its labels',
    })
  return scene
}

/** Makes a reply that is safe on any page. */
function toResponse(
  status: number,
  body: Uint8Array<ArrayBuffer>,
  headers: Readonly<Record<string, string>>,
): Response {
  return new Response(body, {
    headers: {
      ...headers,
      'content-length': `${body.length}`,
      // No browser runs a script, loads a file, or sends a form for a reply.
      // The style of a chart holds its dark colors, so inline styles stay
      // possible.
      'content-security-policy':
        "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'x-content-type-options': 'nosniff',
    },
    status,
  })
}

/** Turns an image into a reply. */
function toImage(
  body: Uint8Array<ArrayBuffer>,
  want: Want,
  cache: string,
): Response {
  return toResponse(200, body, {
    'cache-control': cache,
    'content-type': `image/${want?.format ?? 'svg+xml'}`,
  })
}

/**
 * Turns a refusal into a reply. No cache keeps it, because a new version can
 * take the request.
 */
function toProblem(refusal: Refusal): Response {
  const { allow, message, path, status } = refusal
  const body = new TextEncoder().encode(JSON.stringify({ message, path }))
  return toResponse(status, body, {
    ...(allow && { allow }),
    'cache-control': caches.never,
    'content-type': 'application/json',
  })
}
