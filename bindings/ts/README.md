# Sanguine

Draws charts on a server, in a build, and in a browser. The [core](../../README.md) is Blood, and this package runs it as WebAssembly.

> [!NOTE]
> The package is at an early stage. Every push to `main` becomes a version on npm.

## React

```tsx
// Draw the revenue of each month, with a tooltip.
import { Bar, Chart, Tooltip } from '@wevm/sanguine/react'

export function Revenue() {
  return (
    <Chart
      axes={{ y: { format: '$' } }}
      data={[
        { month: 'Jan', revenue: 41200 },
        { month: 'Feb', revenue: 38900 },
        { month: 'Mar', revenue: 52300 },
      ]}
      title="Revenue"
    >
      <Bar x="month" y="revenue" />
      <Tooltip />
    </Chart>
  )
}
```

A server draws the chart into its HTML, and the browser does not draw it again. Without a server, the browser loads the core first.

The marks are `Arc`, `Area`, `Bar`, `Cell`, `Dot`, `Flow`, `Funnel`, `Line`, `Needle`, `Rule`, `Text`, and `Tree`. Their props are the keys of a [chart file](../../docs/chart.md). A chart without `Tooltip` has no tooltip.

### Hooks

Other children lie on top of the chart. Three hooks work in them.

| Hook | Result |
|---|---|
| `useActive()` | The position that the reader points at, or `null` |
| `usePlot()` | The area of the marks, in pixels of the chart |
| `useScale('x')` | The scale of an axis. `px` turns a value into pixels, and `invert` does the opposite |

```tsx
// Write the active month in the corner of the chart.
import { useActive } from '@wevm/sanguine/react'

export function Month() {
  const active = useActive()
  return <strong>{active?.title ?? 'Every month'}</strong>
}
```

## Browser

```ts
// Draw a chart that fills its element.
import { bar, mount } from '@wevm/sanguine'

const chart = mount(document.querySelector('#revenue')!, {
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
  ],
  marks: [bar({ x: 'month', y: 'revenue' })],
})
await chart.ready
```

`mount` returns a chart with these members.

| Member | Purpose |
|---|---|
| `active()` | Returns the active position, or `null` |
| `data()` | Returns the axes and the plot. `Scale.from` reads them |
| `destroy()` | Removes the listeners. The picture stays |
| `ready` | Resolves after the first drawing |
| `select(index)` | Moves to a position, or away with `null` |
| `update(chart)` | Draws new data |

The options `onHover` and `onClick` receive the active position. A click, a tap, Enter, and Space call `onClick`.

### Trees

A tree with `drill` opens a branch on a click, and draws again. The names above the plot lead back. The chart keeps the open branch in itself, and new data closes it.

```ts
// Open a package on a click, to see its modules.
import { mount, tree } from '@wevm/sanguine'

mount(document.querySelector('#bundle')!, {
  data: {
    name: 'bundle',
    children: [
      { name: 'react', children: [{ name: 'dom', value: 130 }, { name: 'core', value: 9 }] },
      { name: 'app', value: 41 },
    ],
  },
  marks: [tree({ drill: true })],
})
```

## Server

```ts
// Draw a picture, or a chart that responds to a pointer.
import { line, render } from '@wevm/sanguine'

const chart = {
  data: [
    { day: '2026-12-01', visits: 1840 },
    { day: '2026-12-02', visits: 2210 },
  ],
  marks: [line({ x: 'day', y: 'visits' })],
}
const svg = render(chart)
const html = render(chart, { as: 'html' })
```

`render` writes the same bytes as the command line. A server chart needs only the small client. It does not request the core.

```ts
// Start the tooltip of a chart from a server.
import { hydrate } from '@wevm/sanguine/client'

hydrate(document.querySelector('#visits')!)
```

`hydrate` takes the `chart` as an option. With it, the chart draws again at a new width and loads the core then. Without it, the picture becomes larger or smaller.

`layout` returns the marks, the axes, and the text without colors.

## Images

`@wevm/sanguine/server` answers web requests with images. `fetch` takes a `Request` and returns a `Response`. The [server guide](../../docs/server.md) describes the addresses, the limits, and named charts.

```ts
// Serve charts with Bun, and print the address of one.
import { bar } from '@wevm/sanguine'
import { Handler } from '@wevm/sanguine/server'

const server = Bun.serve({ fetch: Handler.create().fetch, port: 3000 })
console.log(
  Handler.address(
    { data: [{ month: 'Jan', revenue: 41200 }], marks: [bar({ x: 'month', y: 'revenue' })] },
    { base: server.url },
  ),
)
```

| Function | Purpose |
|---|---|
| `Handler.create({ charts, module })` | Makes a handler. `charts` holds the named charts |
| `Handler.address(chart, { base, module })` | Returns the address of an image that holds the chart |

The tests run the handler in workerd, Node, Bun, and Hono. They do not cover Deno and Next.js.

## Loading

Node, Bun, and Deno read the core from the package at the first call. A browser needs `load` before `render` or `layout`. `mount` loads the core by itself.

The core has two files. `round.wasm` draws the marks `arc`, `flow`, `funnel`, `needle`, and `tree`, and each chart with `coordinates`. `sanguine.wasm` draws the other charts. The library picks the file from the chart, so a page downloads what its charts need.

| Option | Purpose |
|---|---|
| `kind` | `'round'` loads `round.wasm`. The default is `'plane'` |
| `url` | The address of the file, for a page that serves it from another place |
| `module` | A compiled core, for a host that cannot compile at runtime |

A Worker with a round chart passes `@wevm/sanguine/round.wasm`. `@wevm/sanguine/server` takes `module` only. Its file is `@wevm/sanguine/server.wasm`. A browser never downloads it.

```ts
// Draw in a Cloudflare Worker.
import { bar, render } from '@wevm/sanguine'
import module from '@wevm/sanguine/sanguine.wasm'

export default {
  fetch() {
    const data = [{ month: 'Jan', revenue: 41200 }]
    const svg = render({ data, marks: [bar({ x: 'month', y: 'revenue' })] }, { module })
    return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } })
  },
}
```

## Accessibility

The chart is one stop for the Tab key, and it has the title as its name.

| Key | Result |
|---|---|
| Left and right, or up and down | Moves to the next position. Level bars use up and down |
| The other two arrows | Moves between the values at one position |
| Page up and page down | Moves by a tenth of the positions |
| Home and End | Moves to the first or the last position |
| Escape | Hides the tooltip |

Charts without straight axes change some of these keys.

| Key | Result |
|---|---|
| Arrows in a pie or a radar | Move around the circle. The last position leads to the first one |
| Arrows in a tree or a flow | Move to the nearest shape in that direction |
| Enter in a tree with `drill` | Opens the branch |
| Backspace in a tree with `drill` | Goes back to the branch above |

The tooltip of a slice, a cell, or another single shape lies beside the shape. When no side has space, it takes the nearest free place in the card. On a card without a free place, it covers as little of the shape as possible.

A screen reader reads the position after the last key press. A pointer does not make it speak. With reduced motion, the tooltip jumps to its place.

## Functions

A mark takes two functions. `style` returns the paint of one shape, and `shape` returns SVG in place of it.

```ts
// Paint each loss red, and draw the last month as a flag.
import { bar, render } from '@wevm/sanguine'

const data = [
  { month: 'Jan', profit: 12 },
  { month: 'Feb', profit: -5 },
  { month: 'Mar', profit: 9 },
]
const svg = render({
  data,
  marks: [
    bar({
      shape: ({ height, width, x, y, datum }) =>
        datum?.month === 'Mar' ? `<path d="M${x} ${y}h${width}l-9 9v${height - 9}H${x}z"/>` : null,
      style: ({ value }) => (value < 0 ? { fill: ['#E5484D', '#FF9592'] } : undefined),
      x: 'month',
      y: 'profit',
    }),
  ],
})
```

The functions receive the geometry in pixels, the `colors` for light and dark, the `name` of the series, and the row of the data as `datum`. `style` returns `fill`, `stroke`, `stroke_width`, `dash`, `opacity`, and `fill_opacity`. A color is text for CSS, or a pair for light and dark.

- `shape` writes its result without a change. An application must escape the text from its data.
- In React, `shape` returns an element. The element can have state and events.
- A picture from a server keeps its elements without events until the page draws the chart again.
- React writes the elements through `react-dom`.
- Labels and the `text` mark take no functions.
- A chart file, the command line, and `@wevm/sanguine/server` refuse a function.

## Themes

`theme` takes a name or a [theme](../../docs/theme.md). `@wevm/sanguine/themes` exports the included themes as objects.

```ts
// Draw with the theme ink, and with a change to it.
import { bar, render } from '@wevm/sanguine'
import { ink } from '@wevm/sanguine/themes'

const chart = {
  data: [{ month: 'Jan', revenue: 41200 }],
  marks: [bar({ x: 'month', y: 'revenue' })],
}
const svg = render({ ...chart, theme: 'ink' })
const round = render({ ...chart, theme: { ...ink, bar: { ...ink.bar, radius: 4 } } })
```

With a name, `mount` and React load that theme alone. `render` does not wait, so in a browser it takes the object. A Worker also takes the object. Node, Bun, and Deno read a name from the package.

## Style

The HTML of a chart has its colors as variables. A page can replace them, such as the background of the tooltip.

```css
/* Give the tooltip round corners. */
.sanguine {
  --sg-radius: 12px !important;
}
```

## Limits

- A field name such as `2026` moves to the front. JavaScript puts whole numbers first in an object. Data with one row for each value avoids this.
- `as: 'html'` holds a `<style>` element and `style` attributes. A content security policy must permit them.
- The tests use React 19. The package accepts React 18 without a test.

## Errors

| Error | Cause |
|---|---|
| `ChartError` | The core refuses the chart. `path` names the place, such as `marks[0].y` |
| `LoadError` | The core or a theme did not load |
| `MarkupError` | `hydrate` received an element without a chart |
| `CrashError` | The core stopped. The next call starts a new one |
