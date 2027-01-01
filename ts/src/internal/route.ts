/**
 * @module What an address asks for: a chart, a kind of image, and the look of a
 * picture.
 */
import { isPayload } from './payload.js'
import { Refusal, limits } from './refusal.js'

/** The formats of a picture. */
export type Format = 'png' | 'webp'

/** The look of a picture. An SVG has none. */
export type Want = {
  /** The colors. */
  readonly appearance: 'dark' | 'light'
  /** The format of the file. */
  readonly format: Format
  /**
   * Whether the picture has the shape that chats and social networks show
   * beside a link.
   */
  readonly isPreview: boolean
  /** Pixels of the picture for each pixel of the chart. */
  readonly scale: number
}

/** A chart that a request asks for. */
export type Route = {
  /**
   * The name of a chart, or its payload. It is empty when the chart comes with
   * the request.
   */
  readonly name: string
  /** The text after the question mark. */
  readonly query: string
  /** The look of a picture, or nothing for an SVG. */
  readonly want: Want | undefined
}

/**
 * Finds what the last part of the path names. An application can use any path
 * in front.
 */
export function find(address: string, hasPictures: boolean): Route {
  if (address.length > limits.address)
    throw new Refusal({
      message: `an address holds ${limits.address} bytes or fewer, use POST /svg`,
      status: 414,
    })
  const [path = '', ...rest] = address.split('?')
  const query = rest.join('?')
  const [, name = '', kind] =
    /(?:^|\/)(?:([^/]+)\.)?(svg|png|webp)$/.exec(path) ?? []
  if (!kind || (kind !== 'svg' && !hasPictures)) throw refuse()
  return {
    name,
    query,
    want: kind === 'svg' ? undefined : read(kind as Format, query),
  }
}

/**
 * Returns the payload of an address. A name that is no payload is an unknown
 * address.
 */
export function payloadOf(route: Route): string {
  const { name } = route
  if (!isPayload(name)) throw refuse()
  return name
}

/** Returns the value of a key. Forms and scripts write the same encoding. */
export function valueOf(query: string, key: string): string | undefined {
  for (const field of query.split('&')) {
    const [name, value] = field.split(/=(.*)/s, 2).map(decode)
    if (name === key) return value ?? ''
  }
  return undefined
}

/** Refuses an address without a chart. */
function refuse(): Refusal {
  return new Refusal({
    message:
      'no chart has this address, use /<name>.svg, /<payload>.svg, /svg, .png, or .webp',
    status: 404,
  })
}

/** Reads the options of a picture. Other keys change nothing. */
function read(format: Format, query: string): Want {
  const appearance = valueOf(query, 'appearance') ?? 'light'
  if (appearance !== 'dark' && appearance !== 'light')
    throw new Refusal({ message: 'appearance is light or dark', status: 400 })
  const text = valueOf(query, 'scale') ?? '2'
  const scale = /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(text)
    ? Number(text)
    : 0
  if (scale < 0.5 || scale > 4)
    throw new Refusal({
      message: 'scale is a number from 0.5 to 4',
      status: 400,
    })
  return {
    appearance,
    format,
    isPreview: valueOf(query, 'preview') !== undefined,
    scale,
  }
}

/** Reads a key or a value of the query. */
function decode(text: string): string {
  try {
    return decodeURIComponent(text.replaceAll('+', ' '))
  } catch {
    throw new Refusal({
      message: 'the query is not percent-encoded text',
      status: 400,
    })
  }
}
