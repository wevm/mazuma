/** @module Answers web requests with charts. The rules of the server live in the core. */
import type { Chart } from './chart.js'
import * as Custom from './internal/custom.js'
import * as Server from './internal/server.js'
import * as Abi from './internal/server_abi.js'

/** Makes a chart for one request. It can load its own data. */
export type Draw = (request: Request) => Chart | Promise<Chart>

/** A chart that the application names. */
export type Named =
  | Draw
  | {
      readonly draw: Draw
      /**
       * Seconds that every cache can keep the image, and share it between readers. Without it, no
       * cache keeps the image.
       */
      readonly maxAge?: number | undefined
    }

export type Handler = {
  /** Answers one request. The last part of the path names the chart. */
  readonly fetch: (request: Request) => Promise<Response>
}

export declare namespace create {
  type Options = {
    /** The charts of the application. `/revenue.svg` draws the chart `revenue`. */
    readonly charts?: Readonly<Record<string, Named>> | undefined
    /**
     * The compiled `@wevm/sanguine/server.wasm`, for a host that cannot compile at runtime. Node, Bun,
     * and Deno read the file from the package.
     */
    readonly module?: WebAssembly.Module | undefined
  }
}

export declare namespace fetch {
  /** A mistake in a chart of the application rejects. A mistake in a request becomes a reply. */
  type ErrorType = Server.serve.ErrorType
}

/** Makes a handler for charts. It opens no address from a request. */
export function create(options: create.Options = {}): Handler {
  const { module } = options
  const charts = Object.entries(options.charts ?? {})
  const names = charts.map(([name]) => name)
  return {
    async fetch(request) {
      const { pathname, search } = new URL(request.url)
      const call = { address: pathname + search, method: request.method, module, names }
      let step = Server.serve({ ...call, step: 'start' })
      if (step.type === 'body')
        step = Server.serve({ ...call, input: await readBody(request), step: 'body' })
      if (step.type === 'chart') {
        const named = charts[step.place]?.[1]
        if (!named) throw new Error('The server chose a chart that does not exist.')
        const { draw, maxAge } = typeof named === 'function' ? { draw: named } : named
        const input = new TextEncoder().encode(Custom.encode(await draw(request)))
        step = Server.serve({ ...call, input, maxAge, step: 'chart' })
      }
      if (step.type !== 'answer') throw new Error('The server asked for the same input twice.')
      return toResponse(step.bytes)
    },
  }
}

export declare namespace address {
  type Options = Pick<create.Options, 'module'> & {
    /** The colors of a PNG or a WebP. An SVG follows the setting of its reader. @default 'light' */
    readonly appearance?: 'dark' | 'light' | undefined
    /** The address of the handler, such as `https://example.com/charts`. @default '' */
    readonly base?: string | URL | undefined
    /** The kind of the image. Mail, chats, and social networks show PNG. @default 'svg' */
    readonly format?: 'png' | 'svg' | 'webp' | undefined
    /**
     * Whether a PNG or a WebP has the 1,200 by 630 pixels that chats and social networks show beside
     * a link. A chart with its own `width` or `height` keeps it. @default false
     */
    readonly isPreview?: boolean | undefined
    /** Pixels of a PNG or a WebP for each pixel of the chart, from 0.5 to 4. @default 2 */
    readonly scale?: number | undefined
  }
  type ErrorType = Server.pack.ErrorType
}

/**
 * Returns the address of an image that holds the whole chart. It throws for a chart that the
 * server refuses, or that does not fit in an address.
 */
export function address(chart: Chart, options: address.Options = {}): string {
  const { appearance, base = '', format = 'svg', isPreview, module, scale } = options
  const payload = Server.pack({ chart: Custom.encode(chart), module })
  const query = [
    appearance && `appearance=${appearance}`,
    isPreview && 'preview',
    scale !== undefined && `scale=${scale}`,
  ].filter(Boolean)
  const end = format === 'svg' || query.length === 0 ? '' : `?${query.join('&')}`
  return `${String(base).replace(/\/$/, '')}/${payload}.${format}${end}`
}

/** Reads a body up to one byte past the limit. The server then refuses it. */
async function readBody(request: Request): Promise<Uint8Array> {
  const most = Abi.limit.body + 1
  const body = new Uint8Array(most)
  const reader = request.body?.getReader()
  let length = 0
  while (reader && length < most) {
    const { done, value } = await reader.read()
    if (done) break
    const part = value.subarray(0, most - length)
    body.set(part, length)
    length += part.length
  }
  // The rest of the body stays unread.
  if (length === most) await reader?.cancel()
  return body.subarray(0, length)
}

/** Splits a reply into its status, its headers, and its body. */
function toResponse(bytes: Uint8Array<ArrayBuffer>): Response {
  const end = bytes.findIndex((byte, i) => byte === 10 && bytes[i + 1] === 10)
  const head = new TextDecoder().decode(bytes.subarray(0, end))
  const [status, ...lines] = head.split('\n')
  const headers = new Headers()
  for (const line of lines) {
    const at = line.indexOf(': ')
    headers.set(line.slice(0, at), line.slice(at + 2))
  }
  const body = bytes.subarray(end + 2)
  return new Response(body.length > 0 ? body : null, { headers, status: Number(status) })
}
