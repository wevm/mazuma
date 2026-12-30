# Server

The server returns charts as SVG images. It runs inside a web application, or alone from the command line. Both hosts share one set of rules in Blood. They return the same bytes for the same request.

## Web Application

`Handler.create` takes a web request and returns a response.

```ts
// Serve charts from a Cloudflare Worker.
import { Handler } from '@wevm/sanguine/server'
import module from '@wevm/sanguine/server.wasm'

export default Handler.create({ module })
```

Node, Bun, and Deno read the `.wasm` file from the package. They need no `module`.

## Named Charts

An application can name its own charts. Each name has a function that loads the data.

```ts
// Draw the sales of one year at /charts/sales.svg?year=2026.
import { Hono } from 'hono'
import { bar } from '@wevm/sanguine'
import { Handler } from '@wevm/sanguine/server'

const sales = [
  { month: 'Jan', revenue: 41200, year: 2025 },
  { month: 'Jan', revenue: 52300, year: 2026 },
]
const charts = Handler.create({
  charts: {
    sales: async (request) => {
      const year = Number(new URL(request.url).searchParams.get('year'))
      return {
        data: sales.filter((sale) => sale.year === year),
        marks: [bar({ x: 'month', y: 'revenue' })],
      }
    },
  },
})
const app = new Hono()
app.get('/charts/*', (c) => charts.fetch(c.req.raw))
export default app
```

A name holds letters, digits, and `- . _ ~`. The limits below apply to requests, and not to named charts. A mistake in a named chart rejects with a `ChartError`. The application then decides the reply.

## Command Line

```sh
# Serve charts at http://127.0.0.1:3000.
sanguine serve --port 3000
```

This server has no named charts. Only programs on the same computer reach it by default. `--host 0.0.0.0` opens it to the network.

It has no TLS and no login. Put a proxy with both in front of a public server. The proxy must also limit the rate of requests, because one drawing blocks the next one. A supervisor must start the program again if it stops.

## Addresses

The last part of the path names the chart. An application can use any path in front.

| Request | Image |
|---|---|
| `GET /<name>.svg` | The named chart. A name comes before a payload |
| `GET /<payload>.svg` | The chart in the address |
| `GET /svg?source=` | The chart as percent-encoded JSON |
| `POST /svg` | The chart in the body |

`HEAD` works as `GET` does, without the body. Other methods return the status 405.

## Payloads

A payload is a [chart file](chart.md), compressed with zlib, and then written as base64url without padding. `Handler.address` makes the whole address.

```ts
// Print the address of a chart for an <img> element.
import { bar } from '@wevm/sanguine'
import { Handler } from '@wevm/sanguine/server'

console.log(
  Handler.address(
    { data: [{ month: 'Jan', revenue: 41200 }], marks: [bar({ x: 'month', y: 'revenue' })] },
    { base: 'https://example.com/charts' },
  ),
)
```

Other languages need two calls.

```python
# Print the path of a chart file.
import base64, zlib

chart = open("chart.json", "rb").read()
payload = base64.urlsafe_b64encode(zlib.compress(chart)).rstrip(b"=")
print(f"/{payload.decode()}.svg")
```

## Limits

A request above a limit returns an error, and the server draws nothing for it.

| Limit | Value | Status |
|---|---|---|
| Path with its query | 8,192 bytes | 414 |
| Body | 1,048,576 bytes | 413 |
| Chart in a payload, after decompression | 262,144 bytes | 413 |
| Values that the marks read | 5,000 | 413 |
| Width and height | 40 to 4,096 pixels | 400 |
| Image | 4,194,304 bytes | 413 |

The command line also limits its connections.

| Limit | Value |
|---|---|
| Open connections | 128 |
| Headers of a request | 64 lines, and 24,576 bytes with the path |
| Time for a whole request | 10 seconds |
| Pause in a request | 5 seconds |
| Time to read a reply | 15 seconds |

## Errors

An error is JSON. `path` names the place in the chart. Other mistakes have an empty `path`.

```json
{ "message": "a chart needs one mark or more", "path": "marks" }
```

| Status | Meaning |
|---|---|
| 400 | The chart, the query, or the payload has a mistake |
| 404 | The address names no chart |
| 405 | The address does not take this method. `allow` lists the others |
| 413, 414 | The request is above a limit |

## Caching

| Image | `cache-control` |
|---|---|
| Chart in the address | One year, `immutable` |
| Named chart | `no-store`, or `public` with the seconds in `maxAge` |
| `POST`, and every error | `no-store` |

`maxAge` lets every cache share one image between readers. Leave it out for private data.

```ts
// Keep an image in every cache for five minutes.
import { bar } from '@wevm/sanguine'
import { Handler } from '@wevm/sanguine/server'

const data = [{ month: 'Jan', visits: 1840 }]
export default Handler.create({
  charts: {
    visits: {
      draw: () => ({ data, marks: [bar({ x: 'month', y: 'visits' })] }),
      maxAge: 300,
    },
  },
})
```

## Safety

- The server opens no address from a request.
- A [theme](theme.md) in a request holds colors, numbers, and the names of fonts. It cannot add CSS.
- Each reply has a content security policy. It blocks scripts, forms, and other files.
- Browsers do not guess another type for a reply.
- The server keeps nothing between two requests.
- The handler has no login. The application checks its readers first.
