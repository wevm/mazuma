# Sanguine in TypeScript

Draws bars and lines on a server and in a browser. A bar chart with a tooltip and with keys adds 5,098 bytes to an app, with gzip at level 9.

> [!NOTE]
> This package draws a part of the charts of [`@wevm/sanguine`](../bindings/ts/README.md). npm does not have it yet.

Each part of a chart is a value that an app imports. A bundler leaves out the other parts, because no module has a side effect. The [core](../README.md) in Blood is the reference: a test compares the SVG of both byte by byte.

## Browser

```ts
// Draw the revenue of each month, with a tooltip and with keys.
import { bar, keys, mount, number, tooltip } from '@wevm/sanguine-typescript'

const chart = mount(document.querySelector<HTMLElement>('#revenue')!, {
  axes: { y: { format: number('$') } },
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
    { month: 'Mar', revenue: 52300 },
  ],
  keys: keys(),
  marks: [bar({ x: 'month', y: 'revenue' })],
  title: 'Revenue',
  tooltip: tooltip(),
})
```

The chart fills the width of its element. `chart.update(next)` draws new data, and `chart.destroy()` removes the listeners. An update keeps the tooltip and the keys of the first chart.

The colors follow the CSS property `color-scheme` of the page. They need `light-dark()`: Chrome 123, Firefox 120, or Safari 17.5.

## Server

```ts
// Write a line over time as SVG. It needs no browser.
import { line, render, time } from '@wevm/sanguine-typescript'

const svg = render({
  axes: { x: { scale: time } },
  data: [
    { day: '2026-12-28', visits: 1204 },
    { day: '2026-12-29', visits: 1377 },
    { day: '2026-12-30', visits: 1291 },
  ],
  marks: [line({ x: 'day', y: 'visits' })],
  title: 'Visits',
})
```

`render(chart, { appearance: 'dark' })` fixes the colors. Without it, the picture follows the setting of the reader.

## React

```tsx
// Draw a chart on a server, and make it respond in the browser.
import { bar, tooltip } from '@wevm/sanguine-typescript'
import { Chart } from '@wevm/sanguine-typescript/react'

const chart = {
  data: [
    { month: 'Jan', orders: 412 },
    { month: 'Feb', orders: 389 },
  ],
  marks: [bar({ x: 'month', y: 'orders' })],
  tooltip: tooltip(),
}

export const Orders = () => <Chart chart={chart} />
```

A new object in `chart` draws the chart again. If a chart depends on state, keep its object with `useMemo`.

## Parts

The last column holds the bytes that a part adds to a bar chart with a tooltip and with keys. A line shares code with the scale for dates, so two parts together can add less.

| Part | Place | Purpose | Bytes |
|---|---|---|---|
| `bar` | `marks` | One bar for each value. A list of fields places bars beside each other, and `fill` or `stack` stacks them | |
| `line` | `marks` | A line for each series. A missing value breaks it | 1,335 |
| `level` | `along` of a mark | Bars that grow to the right | 547 |
| `label()` | `label` of a bar | The values beside the bars | 861 |
| `straight`, `step`, `stepAfter`, `stepBefore` | `curve` of a line | The way from point to point | 102 |
| `band` | `scale` of an axis | Names in the order of the data. The base axis has it without a choice | |
| `linear` | `scale` of an axis | Numbers by their distance | 402 |
| `time` | `scale` of an axis | Dates by their distance | 1,132 |
| `number('$,.2f')` | `format` of an axis | Patterns for numbers | 283 |
| `date('%b %d')` | `format` of an axis | Patterns for dates | 346 |
| `average`, `last`, `total` | `summary` | The key number above the plot | 360 |
| `legend()` | `legend` | The names of the series, and colors past the fifth one | 478 |
| `tint` | `legend` | The colors past the fifth series, without names | 181 |
| `tooltip()` | `tooltip` | The values at the pointer or below a finger | 711 |
| `keys()` | `keys` | The arrow keys, and the values for a screen reader. It needs a tooltip | 148 |
| `ruleCursor()` | `cursor` | A rule and points at the active position. It needs a tooltip | 279 |

`format` also takes a function, such as `(value) => \`${value} km\``.

## Chart Files

```ts
// Draw a chart file of the command line.
import { mount } from '@wevm/sanguine-typescript'
import { fromJson } from '@wevm/sanguine-typescript/json'

const file = await fetch('/revenue.json')
mount(document.querySelector<HTMLElement>('#revenue')!, fromJson(await file.json()))
```

`fromJson` reads the [chart format](../docs/chart.md). It finds dates, numbers, and names in the data, and it picks the parts. It imports every part, so a page with it loads 12,454 bytes. A mistake or an absent option throws a `FileError` with its place, such as `marks[0].fill`.
