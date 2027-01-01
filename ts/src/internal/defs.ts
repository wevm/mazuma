/** @module Paints that shapes share: gradients and patterns. */
import type * as Scene from '../Scene.js'

/**
 * Adds a paint server, such as `linearGradient`, and returns the value of a
 * `fill` or a `stroke` that uses it. Equal servers share one element, also
 * between the charts of a page.
 */
export function addServer(scene: Scene.Scene, shape: Scene.Shape): string {
  const [name, attributes, content] = shape
  const { shapes } = scene
  const id = `mz-${hash(JSON.stringify([name, attributes, content]))}`
  scene.writeServers = write
  const isKnown = shapes.some((own) => serverOf(own)?.[1]['id'] === id)
  if (!isKnown)
    shapes.push(['defs', {}, [[name, { id, ...attributes }, content]]])
  return `url(#${id})`
}

/** Returns the server of an element `defs`. Another shape has none. */
function serverOf(shape: Scene.Shape): Scene.Shape | undefined {
  const [name, , content] = shape
  return name === 'defs' && typeof content === 'object' ? content[0] : undefined
}

/** Returns the 64 bits of a text with FNV-1a, as 16 digits. */
function hash(text: string): string {
  let hash = 0xcbf29ce484222325n
  for (const byte of new TextEncoder().encode(text))
    hash = ((hash ^ BigInt(byte)) * 0x100000001b3n) & 0xffffffffffffffffn
  return hash.toString(16).padStart(16, '0')
}

/**
 * Writes the servers of a picture. The text of a picture names each one by its
 * own text, because its colors can differ between two appearances.
 */
function write(
  scene: Scene.Scene,
  open: (shape: Scene.Shape) => string,
  body: string,
): readonly [servers: string, body: string] {
  // Two servers can differ on a page and have one text here.
  const servers = new Set<string>()
  for (const shape of scene.shapes) {
    const server = serverOf(shape)
    if (!server) continue
    const [name, { id, ...attributes }, content] = server
    const parts = typeof content === 'object' ? content : []
    const start = open([name, attributes]).slice(name.length + 1)
    const text = `${start}>${parts.map((part) => `${open(part)}/>`).join('')}`
    const own = `mz-${hash(text)}`
    servers.add(`<${name} id="${own}"${text}</${name}>`)
    body = body.replaceAll(`url(#${id as string})`, `url(#${own})`)
  }
  return [`<defs>${[...servers].join('')}</defs>\n`, body]
}
