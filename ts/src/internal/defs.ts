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
  const id = `sg-${hash(JSON.stringify([name, attributes, content]))}`
  scene.writeServers = write
  const isKnown = shapes.some(
    ([own, , inside]) =>
      own === 'defs' && (inside![0] as Scene.Shape)[1]['id'] === id,
  )
  if (!isKnown)
    shapes.push(['defs', {}, [[name, { id, ...attributes }, content!]]])
  return `url(#${id})`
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
  const { shapes } = scene
  // Two servers can differ on a page and have one text here.
  const servers = new Set<string>()
  for (const [name, , content] of shapes) {
    if (name !== 'defs') continue
    const [element, { id, ...attributes }, inside] = content![0] as Scene.Shape
    const start = open([element, attributes]).slice(element.length + 1)
    const text = `${start}>${(inside as readonly Scene.Shape[]).map((own) => `${open(own)}/>`).join('')}`
    const own = `sg-${hash(text)}`
    servers.add(`<${element} id="${own}"${text}</${element}>`)
    body = body.replaceAll(`url(#${id as string})`, `url(#${own})`)
  }
  return [`<defs>${[...servers].join('')}</defs>\n`, body]
}
