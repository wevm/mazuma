// A Worker with the handler in TypeScript, and an application with its own charts below /charts.

import { bar } from '@wevm/sanguine'
import { image } from '@wevm/sanguine/image'
import module from '@wevm/sanguine/image.wasm'
import { fromJson } from '@wevm/sanguine/json'
import { type Handler as Types, Handler } from '@wevm/sanguine/server'
import { Hono } from 'hono'

const sales = [
  { month: 'Jan', revenue: 41200, year: 2025 },
  { month: 'Feb', revenue: 38900, year: 2025 },
  { month: 'Jan', revenue: 52300, year: 2026 },
]
const marks = [bar({ x: 'month', y: 'revenue' })]

// A Worker cannot compile the library for pictures at runtime.
const draw: Types.Image = (chart, options) =>
  image(chart, { ...options, module })

const plain = Handler.create({ image: draw })
const named = Handler.create({
  charts: {
    broken: () =>
      fromJson({
        data: sales,
        marks: [{ type: 'bar', x: 'month', y: 'profit' }],
      }),
    // This name is also a payload. The chart of the application comes first.
    eJyrVspNLMouVrKKjq0FABv6BE0: () => ({ data: sales, marks, title: 'First' }),
    monthly: { draw: () => ({ data: sales, marks }), maxAge: 300 },
    revenue: async (request) => {
      const year = Number(new URL(request.url).searchParams.get('year'))
      return {
        data: sales.filter((row) => row.year === year),
        marks,
        title: `Revenue ${year}`,
      }
    },
  },
  image: draw,
})

const app = new Hono()
app.onError((error, c) => c.text(`${error.name}: ${error.message}`, 500))
app.all('/charts/*', (c) => named.fetch(c.req.raw))

export default {
  fetch(request: Request) {
    const isNamed = new URL(request.url).pathname.startsWith('/charts/')
    return isNamed ? app.fetch(request) : plain.fetch(request)
  },
}
