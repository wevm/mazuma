# Mazuma in TypeScript

Draws charts with straight axes and charts without them, on a server and in a browser. A bar chart with a tooltip and with keys adds 5,115 bytes to an app, with gzip at level 9.

> [!NOTE]
> npm does not have this package yet.

Each value has the name of its option. `marks` takes `Marks.bar`, `parts` takes `Parts.tooltip`, and `curve` takes `Curve.step`. An editor lists the other choices after the point, and `Marks.bar.Options` describes the options of a bar. A bundler leaves out the parts that an app does not import, because no module has a side effect.

> [!TIP]
> esbuild 0.28 keeps every mark and every part of an import from `mazuma`, and a bar chart then has 46 kB. With esbuild alone, import from the path of each module: `import * as Marks from 'mazuma/Marks'`. The same chart then has 5 kB. Vite, Rolldown, and Bun need no such path.

The [core](../README.md) in Blood is the reference: a test compares the SVG of both byte by byte.

## Browser

```ts
// Draw the revenue of each month, with a tooltip and with keys.
import { Chart, Format, Marks, Parts } from 'mazuma'

const chart = Chart.mount(document.querySelector<HTMLElement>('#revenue')!, {
  axes: { y: { format: Format.number('$') } },
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
    { month: 'Mar', revenue: 52300 },
  ],
  marks: [Marks.bar({ x: 'month', y: 'revenue' })],
  parts: [Parts.tooltip(), Parts.keys()],
  title: 'Revenue',
})
```

The chart fills the width of its element. `chart.update(next)` draws new data, and `chart.destroy()` removes the listeners. An update keeps the parts of the first chart.

Each part extends the ones before it, so `Parts.tooltip()` comes first in `parts`.

The panel of the tooltip lies at the top of the card, over the title and the key number. It follows the pointer from side to side, and it never leaves the card. For level bars, it stays on the right.

The colors follow the CSS property `color-scheme` of the page. They need `light-dark()`: Chrome 123, Firefox 120, or Safari 17.5.

## Level Bars

```ts
// Draw one bar to the right for each team.
import { Axes, Chart, Marks } from 'mazuma'

Chart.mount(document.querySelector<HTMLElement>('#teams')!, {
  axes: Axes.level({ x: { ticks: 4 } }),
  data: [
    { team: 'Core', deals: 12 },
    { team: 'Growth', deals: 9 },
  ],
  marks: [Marks.bar({ x: 'deals', y: 'team' })],
})
```

> [!IMPORTANT]
> `Axes.level()` is the value of `axes` itself: `axes: Axes.level()`. In plain JavaScript, `Marks.bar({ along: Axes.level() })` and `axes: { x: Axes.level() }` draw an empty chart, without an error. TypeScript refuses both.

A chart has one direction. `x` of each mark holds the numbers, and `y` holds the names.

## Server

```ts
// Write a line over time as SVG. It needs no browser.
import { Chart, Marks, Scale } from 'mazuma'

const svg = Chart.toSvg({
  axes: { x: { scale: Scale.time } },
  data: [
    { day: '2026-12-28', visits: 1204 },
    { day: '2026-12-29', visits: 1377 },
    { day: '2026-12-30', visits: 1291 },
  ],
  marks: [Marks.line({ x: 'day', y: 'visits' })],
  title: 'Visits',
})
```

`Chart.toSvg(chart, { appearance: 'dark' })` fixes the colors. Without it, the picture follows the setting of the reader.

### Pages

`Chart.toHtml` draws a chart that responds in the browser. The browser takes over the picture, and draws nothing.

```ts
// Write a chart into the page of a server.
import { Chart, Marks } from 'mazuma'

export const chart = {
  data: [
    { month: 'Jan', orders: 412 },
    { month: 'Feb', orders: 389 },
  ],
  marks: [Marks.bar({ x: 'month', y: 'orders' })],
  width: 720,
}
export const html = `<main id="orders" style="width:720px">${Chart.toHtml(chart)}</main>`
```

```ts
// Make the chart of the server respond to a pointer and to keys.
import { Chart, Parts } from 'mazuma'
import { chart } from './chart.js'

Chart.hydrate(document.querySelector<HTMLElement>('#orders')!, {
  ...chart,
  parts: [Parts.tooltip(), Parts.keys()],
})
```

- `width` is the width of the element. When the element has another one, the browser draws the chart once more before it shows the page again.
- `Chart.hydrate` takes the place of `Chart.mount`, and it adds 234 bytes. It also draws in an empty element.
- `update` keeps the picture when nothing in it changes.

## React

```tsx
// Draw the revenue of each month, with a tooltip and with keys.
import { Format } from 'mazuma'
import { Bar, Chart, Keys, Tooltip } from 'mazuma/react'

export function Revenue() {
  return (
    <Chart
      axes={{ y: { format: Format.number('$') } }}
      data={[
        { month: 'Jan', revenue: 41200 },
        { month: 'Feb', revenue: 38900 },
      ]}
      title="Revenue"
    >
      <Bar x="month" y="revenue" />
      <Tooltip />
      <Keys />
    </Chart>
  )
}
```

A server draws the chart into its HTML, and the browser takes it over as `Chart.hydrate` does. This chart adds 7,002 bytes to an app with React.

- The props are the options of a chart. `chart` takes a whole one, such as the result of `ChartFile.parse`.
- The components of the marks start with a capital letter, such as `<Bar>`, `<Arc>`, and `<PolarLine>`. `<Words>` writes words at the places of the data, and `<Middle>` takes its words as `text`.
- The parts are `Arrows`, `Drill`, `Events`, `Explore`, `KeepColors`, `Keys`, `Linked`, `Motion`, `Names`, `Panel`, `RuleCursor`, and `Tooltip`.
- The props of both are the options of the value with the same name: `<Bar>` takes the ones of `Marks.bar`. `Explore` also takes the controls, as in `controls={[Controls.drag, Controls.pinch]}`, and `Linked` the `group`.
- React keeps the name `key` for itself, so `Motion` takes `rowKey`. `Drill` takes the object of `Parts.drill()` as `by`.
- `asMark(candle)` and `asPart(crosshair)` make components from the functions of an app.
- A render without a change draws nothing. Data and options can stand inline.
- A chart holds functions, and React Server Components cannot send them. A file with a chart then starts with `'use client'`.

### Hooks

Other children lie on top of the chart. These hooks work in them, also on a server.

| Hook | Result | Bytes |
|---|---|---|
| `useActive()` | The position that the reader points at, with its values, or `undefined` | 388 |
| `useChart()` | The `scene` with everything that the chart draws, and the `stage` that moves it | 113 |
| `usePlot()` | The area of the marks in pixels | 153 |
| `useScale('x')` | An axis. `px` turns a value into pixels, and `invert` does the opposite. `snap` returns the nearest value of the data, or the nearest label with `'ticks'` | 466 |
| `useSeries()` | The name and the color of each series, for an own legend | 162 |
| `useZoom()` | The visible range, and a function that moves it, for a chart with a part that zooms | 152 |

```tsx
// Write the active month in the corner of the chart.
import { useActive } from 'mazuma/react'

export function Month() {
  const active = useActive()
  return <strong>{active?.title ?? 'Every month'}</strong>
}
```

An element with events needs `pointerEvents: 'auto'` in its style, because the layer lets a pointer through.

## Own Shapes

`Marks.styled` paints single shapes of a mark, and `Marks.shaped` draws others in their place.

```ts
// Paint each loss red, and mark the last month with a circle.
import { Chart, Marks } from 'mazuma'

const data = [
  { month: 'Jan', profit: 12 },
  { month: 'Feb', profit: -5 },
  { month: 'Mar', profit: 9 },
]
const bars = Marks.styled(Marks.bar({ x: 'month', y: 'profit' }), ({ value }) =>
  value! < 0 ? { fill: ['#e5484d', '#ff9592'] } : undefined,
)
const svg = Chart.toSvg({
  data,
  marks: [
    Marks.shaped(bars, ({ datum, width, x, y }) =>
      datum?.month === 'Mar'
        ? ['circle', { cx: x + width / 2, cy: y, r: 8 }]
        : undefined,
    ),
  ],
})
```

The functions receive the geometry in pixels, the `colors`, the `name` of the series, the `value`, and the row as `datum` with its place `row`. `from` and `to` are the ends of a bar in units of its axis. A slice has `center`, `inner`, `outer`, `start`, and `end`, and a slice, a node, and a link have a `label`. A color is a pair for light and dark, or text for CSS. A shape has the names of SVG, and the library escapes every text in it.

With `Parts.motion()`, the function of `Marks.shaped` runs for each frame. It receives the geometry of the moment, and `motion` with `isEntry` and `progress`.

In React, `<Styled by={…}>` and `<Shaped by={…}>` stand around the marks. `Shaped` takes an element of React, and it can have state and events.

## Images

```ts
// Save a chart as a picture for a mail.
import * as fs from 'node:fs'
import { Marks } from 'mazuma'
import { Picture } from 'mazuma/image'

const chart = {
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
  ],
  marks: [Marks.bar({ x: 'month', y: 'revenue' })],
}
fs.writeFileSync('revenue.png', Picture.toBytes(chart))
```

The core in Blood paints the pixels and the letters. Its file has 287 kB with gzip, and only an app that imports `/image` can load it. A browser waits for `Picture.load()` first.

| Option | Purpose |
|---|---|
| `appearance` | `light` or `dark`. A picture cannot follow the setting of its reader. The default is `light` |
| `format` | `png` or `webp`. A WebP is about a quarter smaller, and some programs for mail show PNG only. The default is `png` |
| `module` | A compiled `image.wasm`, for a host that cannot compile at runtime |
| `scale` | The pixels for each pixel of the chart, from 0.5 to 4. The default is 2 |

- `Picture.toBytes(chart)` sends the shapes to the core, so a chart can hold functions. The shapes have two decimals. The edge of a curve can then differ from the command line in its shade.
- `Picture.toBytes(text)` takes the text of a chart file. The picture has the bytes of the command line.

### Addresses

```ts
// Serve charts with Bun, and print the address of one.
import { Picture } from 'mazuma/image'
import { Handler } from 'mazuma/server'

const server = Bun.serve({
  fetch: Handler.create({ image: Picture.toBytes }).fetch,
  port: 3000,
})
const file = {
  data: [{ month: 'Jan', revenue: 41200 }],
  marks: [{ type: 'bar', x: 'month', y: 'revenue' }],
}
console.log(await Handler.address(file, { base: server.url }))
```

The [server guide](../docs/server.md) describes the addresses, the limits, the errors, and the headers. The replies have the bytes of the command line.

- `charts` holds the named charts. Their functions return a chart, and `ChartFile.parse` reads one from a file.
- Without `image`, the addresses with `.png` and `.webp` are unknown.
- `Handler.address` takes a chart file, because an address holds no functions. It returns a promise.
- A Worker passes the library for pictures: `image: (chart, options) => Picture.toBytes(chart, { ...options, module })`. The file is `mazuma/image.wasm`.

## Places

`Chart.layout(chart)` returns the shapes, the axes, and the values without a drawing. `Scene.scaleOf(scene, 'y')` turns a value into a pixel, and back. It adds 348 bytes.

## Motion

`Parts.motion()` moves the marks. It comes after the tooltip and after `Parts.explore` in `parts`. The marks enter when the chart appears, and new data moves them to their new places. The axes, the gridlines, and the labels move with them. The texts and the tooltip have the new values at once.

```ts
// Follow each team by its id, and lock the button while the bars move.
import { Axes, Chart, Label, Marks, Parts } from 'mazuma'

const button = document.querySelector('button')!
const toChart = (data: { id: number; points: number; team: string }[]) => ({
  axes: Axes.level(),
  data,
  marks: [Marks.bar({ label: Label.create(), x: 'points', y: 'team' })],
  parts: [
    Parts.motion({
      key: 'id',
      onMotion: ({ isMoving }) => {
        button.disabled = isMoving
      },
    }),
  ],
})
const chart = Chart.mount(
  document.querySelector<HTMLElement>('#league')!,
  toChart([
    { id: 1, points: 61, team: 'Reds' },
    { id: 2, points: 58, team: 'Blues' },
  ]),
)
button.addEventListener('click', () =>
  chart.update(
    toChart([
      { id: 2, points: 64, team: 'Blues' },
      { id: 1, points: 62, team: 'Reds' },
    ]),
  ),
)
```

A new motion can start before the end of the last one. It continues from the present place and speed, and no mark passes its new value.

| Option | Purpose |
|---|---|
| `enter`, `update` | The seconds for the marks to enter, and to move to new values. `false` turns one of them off. The default is 0.32, or the time of the theme |
| `key` | The field that names a row, or a function that returns the name. Without it, the position on the base axis is the name |
| `morph` | `Morph.lines` lets a line keep its rows while others arrive or leave. Without it, this line fades into the new one. `Morph.round` moves a chart without straight axes: slices by their angles, and the nodes and links of trees, funnels, and flows. A ring stays closed when its slices change their order. Without it, such a chart stands still. `{ ...Morph.lines, ...Morph.round }` holds both |
| `ease` | `Ease.ease`, `Ease.easeIn`, `Ease.easeInOut`, `Ease.easeOut`, `Ease.bezier(…)`, or another function from 0 to 1. The default is a spring without a bounce |
| `delay` | The seconds before the first step |
| `clock` | Moves the motion in place of the time. It receives a function that shows a share from 0 to 1, and it returns a function that removes its listeners |
| `onMotion` | Receives `isEntry` and `isMoving` at the start and at the end |

These charts show their final state at once:

- A chart for a reader who prefers reduced motion, outside the view, or on a hidden page.
- A chart with more than 1,000 values or 2,500 shapes.
- A chart at a new width, and a chart that a server drew. New data moves both of them.

`Marks.moved(mark, …)` replaces the motion of one mark with a function. It runs for each shape in each frame. It returns the shape at this moment, a list of up to eight shapes, or `undefined` at the start to keep the motion of the chart.

```ts
// Let the bars fall from the top of the plot.
import { Chart, Marks, Parts } from 'mazuma'

Chart.mount(document.querySelector<HTMLElement>('#rain')!, {
  data: [
    { month: 'Jan', rain: 48 },
    { month: 'Feb', rain: 35 },
  ],
  marks: [
    Marks.moved(
      Marks.bar({ x: 'month', y: 'rain' }),
      ({ isEntry, plot, progress, to }) =>
        isEntry && to
          ? { ...to, y: plot.y + (to.y - plot.y) * progress }
          : undefined,
    ),
  ],
  parts: [Parts.motion()],
})
```

`Parts.keepColors()` keeps the color of each name while the chart is on the page. A new name takes the first place in the palette that no name of the chart has.

## Axes

The usual axes have the names below the plot, and the values on its right. `Axes.create()` brings every other option.

```ts
// Compare the revenue with a goal and with the share of refunds on a second axis.
import { Axes, Axis, Chart, Format, Label, Look, Marks } from 'mazuma'

const svg = Chart.toSvg({
  axes: Axes.create({
    x: { labels: Axis.labels({ rotate: -45 }) },
    y: { side: 'left', title: Axis.title('Revenue') },
    y2: { format: Format.number('.0%') },
  }),
  data: [
    { month: 'Jan', refunds: 0.02, revenue: 41200 },
    { month: 'Feb', refunds: 0.04, revenue: 38900 },
  ],
  marks: [
    Marks.bar({ look: Look.create({ radius: 4 }), x: 'month', y: 'revenue' }),
    Marks.line({ axis: { y: 'y2' }, x: 'month', y: 'refunds' }),
    Marks.rule({ label: Label.note('Goal'), y: 40000 }),
  ],
})
```

A name that starts with `x` is level, and `y` is upright. `Axes.create`, `Axes.level`, and `Theme.create` share the code of this frame.

## Dots and Cells

A dot is one row between two axes. Two axes with numbers make a scatter chart, and they need `Scale.linear` and `Axes.create()`.

```ts
// Compare the weight with the price, and show the votes as the area of each dot.
import { Axes, Chart, Marks, Parts, Scale, Size } from 'mazuma'

Chart.mount(document.querySelector<HTMLElement>('#products')!, {
  axes: Axes.create({ x: { scale: Scale.linear } }),
  data: [
    { price: 45, votes: 78, weight: 84 },
    { price: 48, votes: 145, weight: 57 },
    { price: 78, votes: 142, weight: 94 },
  ],
  marks: [Marks.dot({ size: Size.scale('votes'), x: 'weight', y: 'price' })],
  parts: [Parts.tooltip()],
})
```

The last dot lies on top. It answers a pointer where two dots overlap, and the nearest dot answers beside them.

A cell fills the space of its names, as in a heatmap. The names on the left need `Axes.create()`.

```ts
// Color each hour of a day by its number of calls.
import { Axes, Chart, Fill, Legend, Marks } from 'mazuma'

const svg = Chart.toSvg({
  axes: Axes.create(),
  data: [
    { calls: 48, day: 'Mon', hour: '8:00' },
    { calls: 61, day: 'Mon', hour: '9:00' },
    { calls: 41, day: 'Tue', hour: '8:00' },
    { calls: 54, day: 'Tue', hour: '9:00' },
  ],
  legend: Legend.ramp(),
  marks: [Marks.cell({ fill: Fill.scale('calls'), x: 'hour', y: 'day' })],
  title: 'Calls by Hour',
})
```

A cell with `x1` and `x2` reaches from one place to another. Without a place on the other axis, it marks an area from edge to edge.

## Labels

```ts
// Write the share of each method inside its bar, and mark the largest value.
import { Chart, Label, Marks } from 'mazuma'

const svg = Chart.toSvg({
  data: [
    { method: 'Card', month: 'Jan', orders: 412 },
    { method: 'Bank', month: 'Jan', orders: 180 },
    { method: 'Card', month: 'Feb', orders: 530 },
    { method: 'Bank', month: 'Feb', orders: 240 },
  ],
  marks: [
    Marks.bar({
      fill: 'method',
      label: Label.create({
        place: Label.place({ position: 'center' }),
        text: Label.template('{percent}'),
      }),
      x: 'month',
      y: 'orders',
    }),
    Marks.words({
      at: 'max',
      background: 1,
      position: 'inside_top',
      text: { value: 'Best' },
      x: 'month',
      y: 'orders',
    }),
  ],
})
```

A pattern names `category`, `name`, `percent`, `value`, or a column of the data. A format can follow it, as in `{orders:$,.0f}`. `text` of a label also takes a function, such as `({ row }) => row.note`.

A label without `position` leaves the picture when it would cover another text.

## Zoom

`Axes.zoom` shows a part of an axis, and `Parts.explore` lets a reader change it. A picture needs `Axes.zoom` alone.

```ts
// Show the last weeks of a year, and write the visible part below the chart.
import { Axes, Chart, Controls, Marks, Parts, Scale } from 'mazuma'

const visits = Array.from({ length: 365 }, (_, day) => ({
  day: new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10),
  visits: Math.round(900 + 300 * Math.sin(day / 20)),
}))
const controls = [
  Controls.drag,
  Controls.pinch,
  Controls.wheel,
  Controls.shortcuts,
  Controls.resetButton(),
]

Chart.mount(document.querySelector<HTMLElement>('#visits')!, {
  axes: Axes.zoom(
    { brush: Axes.brush, range: ['2026-11-01', null] },
    { x: { scale: Scale.time } },
  ),
  data: visits,
  marks: [Marks.line({ x: 'day', y: 'visits' })],
  parts: [
    Parts.tooltip(),
    Parts.explore(controls, {
      onZoom({ x = [0, 0] }) {
        const [from, to] = x.map((at) => new Date(at).toLocaleDateString())
        document.querySelector('#range')!.textContent = `${from} to ${to}`
      },
    }),
    Parts.keys(),
  ],
})
```

| Control | What a reader does |
|---|---|
| `Controls.drag` | Drags across the plot to enlarge the area. With Shift, the drag moves the range. Escape stops it |
| `Controls.pan` | The same, with the two drags swapped |
| `Controls.pinch` | Moves two fingers. The values below them stay there |
| `Controls.wheel` | Turns the wheel with Control or Command, or pinches a trackpad. A wheel to the side moves the range |
| `Controls.shortcuts` | Presses `+`, `-`, `0`, or an arrow with Shift. It needs `Parts.keys()` |
| `Controls.resetButton('Reset')` | Presses the button that shows all the data. A double click does the same with any control |

A page always scrolls over a chart. A plain wheel and one finger never change the range.

The first argument of `Axes.zoom` takes the options of the [chart format](../docs/chart.md#zoom): `axis`, `range`, `refit`, `snap`, and `brush`. The second one holds the axes, such as `Axes.zoom({ brush: Axes.brush }, Axes.level())`. New data keeps the range that a reader chose, and a new `range` replaces it.

A part moves the range with `stage.zoom(range)`, and `null` shows all the data. Without an argument, the function returns the visible part. `stage.zoomed` hears each new range.

## Parts

The last column holds the bytes that a part adds to a bar chart with a tooltip and with keys. Parts share code, so two of them together can add less.

| Part | Place | Purpose | Bytes |
|---|---|---|---|
| `Marks.bar` | `marks` | One bar for each value. `fill` stacks the series of a field, and a list of fields places them beside each other | |
| `Marks.line` | `marks` | A line for each series. A missing value breaks it, and `connect` joins it | 2,020 |
| `Marks.area` | `marks` | The space below a line, a stack, or the space between two fields | 3,417 |
| `Marks.dot` | `marks` | A dot for each row, as in a scatter chart. `marker` takes `Marker.circle`, `Marker.diamond`, `Marker.plus`, `Marker.square`, `Marker.star`, `Marker.triangle`, or `Marker.wye` | 2,140 |
| `Marks.cell` | `marks` | A cell for each row, as in a heatmap, or an area between two places | 2,842 |
| `Marks.rule` | `marks` | A line across the plot, or a segment between two values, as in an error bar | 1,620 |
| `Marks.layered(…)` | `marks` | Another order from the back to the front | 72 |
| `Field.range('low', 'high')` | `x` or `y` of a mark | Values with two ends: numbers, or dates on an axis with the scale `Scale.time`. An end can be a number, or a fixed date such as `{ value: '2026-12-30' }` | 574 |
| `Fill.scale('calls')` | `fill` of a cell or of a dot | A color that becomes stronger with a number. A row without a number is gray | 205 after `Marks.dot` |
| `Size.scale('votes')` | `size` of a dot | An area that grows with a number | 120 after `Marks.dot` |
| `Stack.together`, `Stack.apart`, `Stack.create(…)` | `stack` of a mark | Which values add up. `offset` takes `Offset.sign`, `Offset.zero`, `Offset.percent`, `Offset.center`, or `Offset.wiggle` | 1,364 |
| `Marks.words` | `marks` | Words at the places of the data. `at` picks the first, the last, the largest, or the smallest item | 4,194 |
| `Look.create(…)` | `look` of a mark | Opacity, corners, widths, dashes, and the line around a shape | 2,464 |
| `Texture.pattern(Texture.dots)` | `texture` of a look | A pattern. The others are `Texture.checkers`, `Texture.cross`, `Texture.diagonal`, `Texture.grid`, `Texture.stripes`, and `Texture.waves` | 160 after `Look.create` |
| `Texture.gradient(…)` | `texture` of a look | Colors that change at any angle over the mark or the plot, or along the values of an axis | 517 after `Look.create` |
| `Label.create(…)` | `label` of each mark, except a rule | The values beside the marks, or other words from a function | 1,799 |
| `Label.place(…)` | `place` of a label or of a note | Any side, pixels, an angle, a box behind the words, a color, and new lines | 973 after `Label.create` |
| `Label.template('{name}: {value}')` | `text` of a label, or the words of a note | Words from a pattern with values and columns | 786 after `Label.create` |
| `Label.note('Goal')` | `label` of a rule | Words beside the rule | 770 after `Marks.rule` |
| `Curve.straight`, `Curve.step`, `Curve.stepAfter`, `Curve.stepBefore` | `curve` of a line | The way from point to point | 136 after `Marks.line` |
| `Curve.cardinal()`, `Curve.natural` | `curve` of a line | Smooth lines through the points. They can pass a peak of the data | 116, 298 after `Marks.line` |
| `Curve.basis`, `Curve.basisClosed`, `Curve.basisOpen` | `curve` of a line | Smooth lines near the points. The closed one returns to its start | 238 after `Marks.line` |
| `Curve.bumpX`, `Curve.bumpY` | `curve` of a line | Lines that leave each point level, or straight up | 121 after `Marks.line` |
| `Curve.straightClosed` | `curve` of a line | Straight lines that return to their start | 36 after `Marks.line` |
| `Axes.create(…)` | `axes` | Titles, sides, more than two axes, space, and another direction of the values | 2,523 |
| `Axes.level(…)` | `axes` | The same, with values that grow to the right | 2,642 |
| `Axis.title('Revenue')` | `title` of an axis | Words beside an axis | 459 after `Axes.create` |
| `Axis.labels(…)` | `labels` of an axis | Labels at an angle, on new lines, or at other values | 2,035 after `Axes.create` |
| `Ends.free`, `Ends.fromZero`, `Ends.stretch(…)` | `ends` of an axis | Another range | 447 after `Axes.create` |
| `Axes.zoom(…)` | `axes` | A range of an axis. The other axes fit the visible rows | 2,931 |
| `Axes.brush` | `brush` of `Axes.zoom` | The whole level axis below the plot, with two handles | 1,801 after `Parts.explore` |
| `Scale.band` | `scale` of an axis | Names in the order of the data. The base axis has it without a choice | |
| `Scale.linear` | `scale` of an axis | Numbers by their distance | 753 |
| `Scale.log` | `scale` of an axis | Numbers above zero by their ratio. Bars and areas need two ends, such as `Field.range('low', 'high')` | 1,331 |
| `Scale.power(0.5)` | `scale` of an axis | Numbers by their square root, or by another power | 1,050 |
| `Scale.time` | `scale` of an axis | Dates by their distance | 1,471 |
| `Format.number('$,.2f')` | `format` of an axis | Patterns for numbers | 385 |
| `Format.date('%b %d')` | `format` of an axis | Patterns for dates | 513 |
| `Summary.average`, `Summary.last`, `Summary.total` | `summary` | The key number above the plot | 385 |
| `Legend.create()` | `legend` | The names of the series, and colors past the fifth one | 983 |
| `Legend.ramp()` | `legend` | The same names, and the colors of a color scale between two numbers | 255 after `Legend.create` |
| `Legend.named(['Card'])` | `legend` | Colors that stay with their names | 433 after `Legend.create` |
| `Legend.tint` | `legend` | The colors past the fifth series, without names | 215 |
| `Theme.create(…)` | `theme` | Own colors, fonts, sizes, and patterns. It brings the code of `Axes.create` and of `Look.create` | 5,660 |
| `Parts.tooltip()` | `parts` | The values at the pointer or below a finger | 607 |
| `Parts.keys()` | `parts` | The arrow keys, and the values for a screen reader. It needs a tooltip | 141 |
| `Marks.styled(mark, paint)` | `marks` | The paint of single shapes, from a function | 830 |
| `Marks.shaped(mark, draw)` | `marks` | Own shapes in place of the ones of a mark | 619 |
| `Parts.ruleCursor()` | `parts` | A rule and points at the active position. It needs a tooltip | 306 |
| `Parts.arrows()` | `parts` | Every key of a panel, in place of `Parts.keys()` | 373 after `Parts.panel` |
| `Parts.events(…)` | `parts` | Functions for a hover, a click, and each event of the DOM. It also moves the active position | 751 |
| `Parts.linked('sales')` | `parts` | One position for every chart of a group. `match` takes `Match.byRow`, `Match.byPosition`, or `Match.nearest()` | 857 |
| `Parts.names(…)` | `parts` | Names in the legend that respond | 987 |
| `Parts.panel(…)` | `parts` | A tooltip with colors, sums, and signs, in place of `Parts.tooltip()` | 5,815 |
| `Mode.around`, `Mode.single` | `mode` of a panel | Another way to answer a pointer: for charts without straight axes, and for dots and cells | 1,783 and 1,212 after `Parts.panel` |
| `Cursor.band`, `Cursor.cross`, `Cursor.line` | `cursor` of a panel | Another sign at the position | 21 |
| `Order.byName`, `Order.byValue` | `order` of a panel | The order of the values | 29 |
| `Trigger.click` | `trigger` of a panel | A click opens the panel | 44 |
| `Join.follow('x')` | `join` of a panel | The axis with the positions, for marks on two base axes | 184 |
| `Target.inPlot`, `Target.onMark` | `target` of a panel | What answers a pointer | 46 and 157 |
| `Parts.explore([…])` | `parts` | Lets an app and the controls move the range of `Axes.zoom` | 2,808 after `Axes.zoom` |
| `Controls.drag`, `Controls.pan` | `Parts.explore` | A drag that enlarges its area, or moves the range | 1,159 after `Parts.explore` |
| `Controls.pinch` | `Parts.explore` | Two fingers | 600 after `Parts.explore` |
| `Controls.resetButton()` | `Parts.explore` | A button that shows all the data | 517 after `Parts.explore` |
| `Controls.shortcuts` | `Parts.explore` | Keys that change the range | 659 after `Parts.explore` |
| `Controls.wheel` | `Parts.explore` | A wheel and a trackpad | 488 after `Parts.explore` |
| `Parts.motion()` | `parts` | The marks enter, move, and leave | 4,253 |
| `Morph.lines` | `morph` of `Parts.motion` | Lines whose rows arrive or leave | 1,874 after `Parts.motion` |
| `Morph.round` | `morph` of `Parts.motion` | A chart without straight axes: its slices, loops, trees, funnels, and flows | 2,788 after `Parts.motion` |
| `Ease.ease`, `Ease.bezier(…)` | `ease` of `Parts.motion` | A curve of CSS in place of the spring | 113 after `Parts.motion` |
| `Marks.moved(…)` | `marks` | A function that moves one mark | 1,383 after `Parts.motion` |
| `Parts.keepColors()` | `parts` | Colors that stay with their names | 781 |

`format` also takes a function, such as `(value) => `${value} km``. The legend at the top, on the left, or on the right needs `Axes.create()`.

A mark reads the rows in the order of `marks`. A rule at a fixed name, such as `x: { value: 'Feb' }`, belongs after the marks with the data. Marks of one field share a series, and `data` of a mark without a `name` keeps its series apart.

When no value lies in the `domain` of an axis, the plot is empty. The handler of a server refuses such a chart file.

## Panel

`Parts.panel()` takes the place of `Parts.tooltip()`. It shows the color of each series and the sum of a stack, and it glides from place to place. The other marks become pale. A panel above the plot hides the texts that it covers.

```ts
// Open the orders of a month with a click, and show the largest value first.
import { Chart, Legend, Marks, Order, Parts, Trigger } from 'mazuma'

Chart.mount(document.querySelector<HTMLElement>('#orders')!, {
  data: [
    { month: 'Jan', orders: 412, refunds: 9 },
    { month: 'Feb', orders: 389, refunds: 14 },
  ],
  legend: Legend.create(),
  marks: [Marks.bar({ x: 'month', y: ['orders', 'refunds'] })],
  parts: [
    Parts.panel({ order: Order.byValue, trigger: Trigger.click }),
    Parts.arrows(),
    Parts.names(),
    Parts.events({ onClick: ({ title }) => (location.hash = title) }),
  ],
})
```

| Option of `Parts.panel` | Purpose |
|---|---|
| `active` | The row that is active from the start, from 0 |
| `content` | A function that returns own content, as a text or as an element |
| `cursor` | The sign at the position. `false` hides it |
| `formats` | The format of each mark with data. Without one, the axis decides |
| `join` | `Join.follow('x')` moves the values of other base axes to the row of one axis |
| `mode` | `Mode.single` for dots and cells, and `Mode.around` for charts without straight axes |
| `order` | `Order.byName`, `Order.byValue`, or an own function that compares two values |
| `place` | The top left corner in pixels, such as `[40, 20]` |
| `target` | `Target.inPlot` or `Target.onMark`. Without it, the whole card answers |
| `trigger` | `Trigger.click` opens the panel with a click |

`Parts.arrows()` moves between the positions with one pair of arrows, and between the values of a position with the other pair. Page up, Page down, Home, End, and Escape work too.

### Events

`Parts.events` returns a part that also reads and moves the active position. Each chart takes a part of its own.

```ts
// Write the active month beside the chart, and start with the last one.
import { Chart, Marks, Parts } from 'mazuma'

const reader = Parts.events({
  onHover: (active) => {
    document.querySelector('#month')!.textContent =
      active?.title ?? 'Every month'
  },
})
Chart.mount(document.querySelector<HTMLElement>('#visits')!, {
  data: [
    { month: 'Jan', visits: 1204 },
    { month: 'Feb', visits: 1377 },
  ],
  marks: [Marks.line({ x: 'month', y: 'visits' })],
  parts: [Parts.panel(), reader],
})
reader.select(1)
```

`on` holds a function for each event of the DOM, such as `contextmenu` or `touchmove`. The function receives the active position, the mark below the pointer, and the places of the pointer or of the fingers. A mark has the `index` among the marks with data, the `name` and the place of its `series`, and its `row`.

`Parts.names({ run })` calls `run` when a reader enters, leaves, or clicks a name in the legend. It also makes the other series pale, and a click keeps a name. `focus: false` leaves the marks alone.

### Linked Charts

```ts
// Show the price above the volume of the same days.
import { Chart, Marks, Parts } from 'mazuma'

const data = [
  { day: '2026-12-01', price: 184, volume: 5200 },
  { day: '2026-12-02', price: 191, volume: 7100 },
]
Chart.mount(document.querySelector<HTMLElement>('#price')!, {
  data,
  marks: [Marks.line({ x: 'day', y: 'price' })],
  parts: [Parts.panel(), Parts.linked('share')],
})
Chart.mount(document.querySelector<HTMLElement>('#volume')!, {
  data,
  marks: [Marks.bar({ x: 'day', y: 'volume' })],
  parts: [Parts.panel(), Parts.linked('share')],
})
```

`Parts.linked('share', { match: Match.nearest(864e5) })` takes the nearest position with a distance of one day or less. `Parts.linked` comes last in `parts`.

## Round Charts

A chart without straight axes needs no `axes`. Its marks bring their frame, and they leave out the code of the axes.

```ts
// Draw a ring with its total in the middle, and with words around it.
import { Chart, Label, Legend, Marks, Parts, Summary } from 'mazuma'

Chart.mount(document.querySelector<HTMLElement>('#fees')!, {
  data: [
    { fees: 41200, method: 'Card' },
    { fees: 18900, method: 'Bank' },
    { fees: 12300, method: 'Wallet' },
  ],
  legend: Legend.unlabeled(Legend.create()),
  marks: [
    Marks.arc({
      inner: 0.62,
      label: Label.arc(),
      names: 'method',
      value: 'fees',
    }),
  ],
  parts: [Parts.tooltip(), Parts.keys()],
  summary: Summary.centered(Summary.total),
  title: 'Fees by Method',
})
```

A narrow ring has no space for the words around it. `Legend.unlabeled(Legend.create())` then names the slices below it.

A part of a whole is never negative. A number below zero in the data makes a wrong picture, and `ChartFile.parse` refuses it.

### Trees

A treemap and a sunburst take nested data. `Parts.drill()` opens a branch with a click or with Enter. The mark and the parts of the chart take the same object.

```ts
// Draw the size of each module, and open a package with a click.
import { Chart, Label, Marks, Parts } from 'mazuma'

const open = Parts.drill()

Chart.mount(document.querySelector<HTMLElement>('#bundle')!, {
  data: [],
  marks: [
    Marks.treemap({
      data: {
        children: [
          {
            children: [
              { name: 'dom', value: 130 },
              { name: 'core', value: 9 },
            ],
            name: 'react',
          },
          { name: 'charts', value: 108 },
        ],
        name: 'app',
      },
      drill: open,
      label: Label.treemap(),
    }),
  ],
  parts: [Parts.tooltip(), open, Parts.keys()],
})
```

### Polar Axes

`Axes.polar()` turns the two axes into an angle and a radius. With `angle: 'y'`, the values run around the circle, and each name has a ring.

```ts
// Compare two products in a radar.
import { Axes, Chart, Legend, Marks } from 'mazuma'

const svg = Chart.toSvg({
  axes: Axes.polar({ y: { domain: [0, 100] } }),
  data: [
    { a: 80, b: 60, skill: 'Speed' },
    { a: 90, b: 50, skill: 'Range' },
    { a: 60, b: 72, skill: 'Price' },
  ],
  legend: Legend.create(),
  marks: [Marks.polarArea({ x: 'skill', y: ['a', 'b'] })],
})
```

### Round Parts

The last column holds the bytes of a whole chart with the mark, a tooltip, and keys. For the other parts, it holds the bytes that they add to the mark above them. The key number of a ring adds its bytes to a chart with labels.

| Part | Place | Purpose | Bytes |
|---|---|---|---|
| `Marks.arc` | `marks` | A pie, a ring, or a gauge | 6,593 |
| `Label.arc()` | `label` of an arc | Words around the circle, with lines to their slices | 2,079 |
| `Label.arcInside()` | `label` of an arc | Words inside the slices | 1,337 |
| `Look.corners(4)` | `corners` of an arc or of polar bars | Round corners. Without a number, they follow the theme | 263 |
| `Summary.centered(Summary.total)` | `summary` | The key number in the hole of a ring | 469 |
| `Legend.unlabeled(Legend.create())` | `legend` | A legend for a pie without words | 970 |
| `Marks.needle` | `marks` | A pointer to one value of a gauge | 259 |
| `Marks.middle('65%')` | `marks` | Words in the middle of a circle | 121 |
| `Marks.funnel` | `marks` | The stages of a process | 5,416 |
| `Label.funnel()` | `label` of a funnel | Words in a column beside the stages | 980 |
| `Label.funnelInside()` | `label` of a funnel | Words on the stages, or at a side of them | 1,312 |
| `Marks.treemap` | `marks` | Nested data as rectangles | 6,804 |
| `Label.treemap()` | `label` of a treemap | The name and the value of each node | 579 |
| `Parts.drill()` | `drill` of a tree, and `parts` | Branches that open | 591 |
| `Marks.sunburst` | `marks` | Nested data as rings | 7,022 |
| `Label.sunburst()` | `label` of a sunburst | The name of each node | 1,078 |
| `Marks.flow` | `marks` | Amounts between nodes, as in a Sankey diagram | 6,462 |
| `Label.flow()` | `label` of a flow | The name and the amount of each node | 1,308 |
| `Marks.polarLine`, `Marks.polarArea` | `marks` with `axes: Axes.polar()` | A radar | 10,310 |
| `Marks.polarBar` | `marks` with `axes: Axes.polar()` | A rose, or rings | 10,207 |
| `Label.polar()` | `label` of polar bars | The values beside the bars, or inside them | 1,172 |

## Chart Files

```ts
// Draw a chart file of the command line.
import { Chart, ChartFile } from 'mazuma'

const file = await fetch('/revenue.json')
Chart.mount(
  document.querySelector<HTMLElement>('#revenue')!,
  ChartFile.parse(await file.json()),
)
```

`ChartFile.parse` reads the [chart format](../docs/chart.md). It finds dates, numbers, and names in the data, and it picks the parts. It imports every part, so a page with it loads 94,083 bytes. A mistake throws a `ChartFile.FileError` with its place, such as `marks[0].fill`, and with the words of the command line. A chart with several mistakes reports one of them, and the command line can report another one first.

A file holds no functions, so the second argument takes the ones of an app: `on`, `onClick`, `onHover`, `onLegend`, `onMotion`, and `onZoom`. `motion` takes the options of [`motion`](#motion), and `false` lets the marks jump.

```ts
// Hear the active month of a chart file, and draw without a motion.
import { Chart, ChartFile } from 'mazuma'

const file = {
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
  ],
  marks: [{ type: 'bar', x: 'month', y: 'revenue' }],
}
const chart = ChartFile.parse(file, {
  motion: false,
  onHover: (active) => {
    document.title = active?.title ?? 'Revenue'
  },
})
Chart.mount(document.querySelector<HTMLElement>('#revenue')!, chart)
```

## Own Parts

A mark, a scale, a frame, and a part for a reader are plain functions and objects. An app can bring its own, and [the guide](AGENTS.md#extension-points) lists their types. The tests of the library do the same in `src/extend.test.ts` and in `src/extend.browser.test.ts`.
