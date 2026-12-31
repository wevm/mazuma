# Migration

This guide moves an app from `@wevm/sanguine` to `@wevm/sanguine-typescript`. The pictures stay the same: a test compares the SVG of both byte by byte.

## Three Changes

- **A chart loads at once.** No WebAssembly file exists for a chart. Remove `load`, `await chart.ready`, and the option `module`.
- **A part is a function.** A text such as `'$'` becomes a call such as `number('$')`. An app pays for the functions that it imports.
- **A tooltip and keys are parts.** The old package has them in each chart. Here, `parts: [tooltip(), keys()]` adds them.

## Chart Files

`fromJson` reads the format of the old package, and it picks each part. An app can move with one line.

```ts
// Draw a chart in the format of the old package.
import { mount } from '@wevm/sanguine-typescript'
import { fromJson } from '@wevm/sanguine-typescript/json'

const chart = {
  axes: { y: { format: '$' } },
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
  ],
  marks: [{ type: 'bar', x: 'month', y: 'revenue' }],
}
mount(document.querySelector<HTMLElement>('#revenue')!, fromJson(chart))
```

This page loads each part of the library. Replace `fromJson` with functions later, to make it small.

## Options

| Before | After |
|---|---|
| `axes: { y: { format: '$' } }` | `axes: { y: { format: number('$') } }`, or a function |
| `axes: { x: { type: 'time' } }` | `axes: { x: { scale: time } }`. The data no longer decides |
| `axes: { y: { exponent: 0.5, type: 'power' } }` | `axes: { y: { scale: power(0.5) } }` |
| `zoom: { brush: true, range: ['Feb', 'Mar'] }` | `axes: zoom({ brush, range: ['Feb', 'Mar'] })`, and the part [`explore`](README.md#zoom) for a reader |
| Level bars, found in the data | `axes: level()` |
| `title`, `side`, `rotate`, and `margin` of an axis | The function [`axes`](README.md#axes) |
| `y1` with `y2` of a bar or of an area | `y: range('low', 'high')` |
| `stack: true`, `stack: false` | `stack: together`, `stack: apart` |
| `label: true` | `label: label()` |
| `label: '{name}: {value}'` | `label: label({ text: template('{name}: {value}') })` |
| `label: { position: 'center' }` | `label: label({ place: place({ position: 'center' }) })` |
| `curve: 'natural'`, `curve: { type: 'cardinal', tension: 0.4 }` | `curve: natural`, `curve: cardinal(0.4)` |
| `label: 'Goal'` of a rule | `label: note('Goal')` |
| `opacity`, `dash`, `stroke_width` | `look: look({ opacity, dash, strokeWidth })` |
| `fill: { color: '#0088FF', dark: '#0091FF' }` | `fill: ['#0088ff', '#0091ff']` |
| `fill: 'calls'` of a cell or of a dot, with numbers | `fill: colorScale('calls')`, and `legend: ramp()` |
| `size: 'votes'` of a dot | `size: sizeScale('votes')` |
| `fill: { gradient }`, `fill: { pattern: 'dots' }` | `look: look({ texture: gradient({ stops }) })`, `look({ texture: pattern(dots) })` |
| `layer: 1` | `layered({ layer: 1, mark })` |
| `summary: 'total'` | `summary: total` |
| A legend, without an option | `legend: legend()` |
| `color_order: ['Card', 'Bank']` | `legend: named(['Card', 'Bank'], legend())` |
| `type: 'arc'`, `'flow'`, `'funnel'`, `'needle'` | [`arc`, `flow`, `funnel`, `needle`](README.md#round-charts) |
| `type: 'tree'` with `layout` and `drill: true` | `treemap` or `sunburst`, and `drill()` for the mark and for `parts` |
| `coordinates: { type: 'polar', angle: 'y' }` | `axes: polar({}, { angle: 'y' })`, with `polarArea`, `polarBar`, and `polarLine` |
| `tooltip: { order, trigger, target, place }` | The options of [`panel`](README.md#panel), such as `order: byValue` |
| `tooltip: { mode: 'mark' }` | `panel({ mode: single })`, or `mode: around` for a round chart |
| `sync: 'sales'` | The part `linked('sales')` |
| `legend: { focus: true }` | The part `names()` |
| `theme: { bar: { radius: 4 } }` | `theme: theme({ bar: { radius: 4 } })` |
| `style`, `shape` of a mark | [`styled` and `shaped`](README.md#own-shapes) around the mark |

A chart without `legend` shows no names. The [table of parts](README.md#parts) lists every function.

## Browser

| Before | After |
|---|---|
| `mount(element, chart, options)` | `mount(element, chart)`. Each option is a part of the chart |
| `appearance: 'dark'` | `color-scheme: dark` in the CSS of the element |
| `render(chart, { as: 'html' })` | `renderHtml(chart)` |
| `hydrate(element, { chart })` | `hydrate(element, chart)`. It needs the chart |
| `onHover`, `onClick`, `on` | The part [`events`](README.md#events) |
| `onLegend` | `names({ run })` |
| `onZoom` | `explore(controls, { onZoom })` |
| `motion` and `onMotion`, on by default | The part [`motion({ morph, onMotion })`](README.md#motion). Without it, the marks jump |
| `motion` of a mark | `moved(mark, …)` |
| `chart.update(next)` returns a promise | It draws at once |
| `chart.data()` with `Scale.from` | `scaleOf(scene, 'x')` |
| `layout(chart)` | `layout(chart)`. The shapes have the names of SVG, and they have colors |
| `--sg-radius` and other variables of CSS | `theme({ tooltip: { radius: 12 } })` |
| `ChartError` | `FileError`, from `fromJson` alone. Types find the mistakes in code |

A part receives the stage of its chart. The stage replaces `chart.active()`, `chart.data()`, and `chart.select()`.

```ts
// Move the tooltip from a button outside the chart.
import { bar, mount, type Stage, tooltip } from '@wevm/sanguine-typescript'

let stage: Stage | undefined
mount(document.querySelector<HTMLElement>('#sales')!, {
  data: [
    { month: 'Jan', sales: 412 },
    { month: 'Feb', sales: 389 },
  ],
  marks: [bar({ x: 'month', y: 'sales' })],
  parts: [
    tooltip(),
    (own) => {
      stage = own
    },
  ],
})
document.querySelector('#first')!.addEventListener('click', () => stage?.select?.(0))
```

## React

| Before | After |
|---|---|
| `<Chart>` with keys and with a legend | `<Keys />` as a child, and `legend={legend()}` |
| `<Bar style={paint} />` | `<Styled by={paint}><Bar /></Styled>` |
| `<Bar shape={draw} />` | `<Shaped by={draw}><Bar /></Shaped>` |
| `style` returns `stroke_width`, `fill_opacity` | `strokeWidth`, `fillOpacity` |
| Mark components without a function, such as `<Tree>` | `<Treemap>` and `<Sunburst>`. `<Middle>` writes in a circle |
| `<Tooltip order="value" />` | `<Panel order={byValue} />` |
| `onHover`, `onZoom`, `onMotion` of `<Chart>` | `<Events>`, `<Explore>`, `<Motion>` |
| `useActive()` returns `null` | It returns `undefined` |
| `<Chart>` in a Server Component | A file with `'use client'` holds the chart |
| `appearance="dark"` | `style={{ colorScheme: 'dark' }}` |

## Server

| Before | After |
|---|---|
| `Handler.create({ module })` | `Handler.create({ image })`. Without `image`, it draws SVG alone |
| `Handler.address(chart)` returns a text | `await Handler.address(file)`. It takes a chart file, and its text differs. Old addresses still work |
| `image(chart)` with a chart file | `image(JSON.stringify(file))` has the same bytes |
| `LoadError`, `CrashError` | `LibraryError`, from `/image` alone |
