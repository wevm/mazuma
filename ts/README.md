# Sanguine in TypeScript

Draws bars, lines, areas, and rules on a server and in a browser. A bar chart with a tooltip and with keys adds 5,108 bytes to an app, with gzip at level 9.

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
  marks: [bar({ x: 'month', y: 'revenue' })],
  parts: [tooltip(), keys()],
  title: 'Revenue',
})
```

The chart fills the width of its element. `chart.update(next)` draws new data, and `chart.destroy()` removes the listeners. An update keeps the parts of the first chart.

Each part extends the ones before it, so `tooltip()` comes first in `parts`.

The panel of the tooltip lies at the top of the card, over the title and the key number. It follows the pointer from side to side, and it never leaves the card. For level bars, it stays on the right.

The colors follow the CSS property `color-scheme` of the page. They need `light-dark()`: Chrome 123, Firefox 120, or Safari 17.5.

## Level Bars

```ts
// Draw one bar to the right for each team.
import { bar, level, mount } from '@wevm/sanguine-typescript'

mount(document.querySelector<HTMLElement>('#teams')!, {
  axes: level({ x: { ticks: 4 } }),
  data: [
    { team: 'Core', deals: 12 },
    { team: 'Growth', deals: 9 },
  ],
  marks: [bar({ x: 'deals', y: 'team' })],
})
```

> [!IMPORTANT]
> `level()` is the value of `axes` itself: `axes: level()`. In plain JavaScript, `bar({ along: level() })` and `axes: { x: level() }` draw an empty chart, without an error. TypeScript refuses both.

A chart has one direction. `x` of each mark holds the numbers, and `y` holds the names.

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
  parts: [tooltip()],
}

export const Orders = () => <Chart chart={chart} />
```

A new object in `chart` draws the chart again. If a chart depends on state, keep its object with `useMemo`.

## Axes

The usual axes have the names below the plot, and the values on its right. `axes()` brings every other option.

```ts
// Compare the revenue with a goal and with the share of refunds on a second axis.
import {
  axes, axisTitle, bar, labels, line, look, note, number, render, rule,
} from '@wevm/sanguine-typescript'

const svg = render({
  axes: axes({
    x: { labels: labels({ rotate: -45 }) },
    y: { side: 'left', title: axisTitle('Revenue') },
    y2: { format: number('.0%') },
  }),
  data: [
    { month: 'Jan', refunds: 0.02, revenue: 41200 },
    { month: 'Feb', refunds: 0.04, revenue: 38900 },
  ],
  marks: [
    bar({ look: look({ radius: 4 }), x: 'month', y: 'revenue' }),
    line({ axis: { y: 'y2' }, x: 'month', y: 'refunds' }),
    rule({ label: note('Goal'), y: 40000 }),
  ],
})
```

A name that starts with `x` is level, and `y` is upright. `axes`, `level`, and `theme` share the code of this frame.

## Dots and Cells

A dot is one row between two axes. Two axes with numbers make a scatter chart, and they need `linear` and `axes()`.

```ts
// Compare the weight with the price, and show the votes as the area of each dot.
import { axes, dot, linear, mount, sizeScale, tooltip } from '@wevm/sanguine-typescript'

mount(document.querySelector<HTMLElement>('#products')!, {
  axes: axes({ x: { scale: linear } }),
  data: [
    { price: 45, votes: 78, weight: 84 },
    { price: 48, votes: 145, weight: 57 },
    { price: 78, votes: 142, weight: 94 },
  ],
  marks: [dot({ size: sizeScale('votes'), x: 'weight', y: 'price' })],
  parts: [tooltip()],
})
```

The last dot lies on top. It answers a pointer where two dots overlap, and the nearest dot answers beside them.

A cell fills the space of its names, as in a heatmap. The names on the left need `axes()`.

```ts
// Color each hour of a day by its number of calls.
import { axes, cell, colorScale, ramp, render } from '@wevm/sanguine-typescript'

const svg = render({
  axes: axes(),
  data: [
    { calls: 48, day: 'Mon', hour: '8:00' },
    { calls: 61, day: 'Mon', hour: '9:00' },
    { calls: 41, day: 'Tue', hour: '8:00' },
    { calls: 54, day: 'Tue', hour: '9:00' },
  ],
  legend: ramp(),
  marks: [cell({ fill: colorScale('calls'), x: 'hour', y: 'day' })],
  title: 'Calls by Hour',
})
```

A cell with `x1` and `x2` reaches from one place to another. Without a place on the other axis, it marks an area from edge to edge.

## Labels

```ts
// Write the share of each method inside its bar, and mark the largest value.
import { bar, label, place, render, template, text } from '@wevm/sanguine-typescript'

const svg = render({
  data: [
    { method: 'Card', month: 'Jan', orders: 412 },
    { method: 'Bank', month: 'Jan', orders: 180 },
    { method: 'Card', month: 'Feb', orders: 530 },
    { method: 'Bank', month: 'Feb', orders: 240 },
  ],
  marks: [
    bar({
      fill: 'method',
      label: label({ place: place({ position: 'center' }), text: template('{percent}') }),
      x: 'month',
      y: 'orders',
    }),
    text({
      at: 'max', background: 1, position: 'inside_top', text: { value: 'Best' }, x: 'month',
      y: 'orders',
    }),
  ],
})
```

A pattern names `category`, `name`, `percent`, `value`, or a column of the data. A format can follow it, as in `{orders:$,.0f}`. `text` of a label also takes a function, such as `({ row }) => row.note`.

A label without `position` leaves the picture when it would cover another text.

## Zoom

`zoom` shows a part of an axis, and `explore` lets a reader change it. A picture needs `zoom` alone.

```ts
// Show the last weeks of a year, and write the visible part below the chart.
import {
  brush, drag, explore, keys, line, mount, pinch, resetButton, shortcuts, time, tooltip, wheel, zoom,
} from '@wevm/sanguine-typescript'

const visits = Array.from({ length: 365 }, (_, day) => ({
  day: new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10),
  visits: Math.round(900 + 300 * Math.sin(day / 20)),
}))
const controls = [drag, pinch, wheel, shortcuts, resetButton()]

mount(document.querySelector<HTMLElement>('#visits')!, {
  axes: zoom({ brush, range: ['2026-11-01', null] }, { x: { scale: time } }),
  data: visits,
  marks: [line({ x: 'day', y: 'visits' })],
  parts: [
    tooltip(),
    explore(controls, {
      onZoom({ x = [0, 0] }) {
        const [from, to] = x.map((at) => new Date(at).toLocaleDateString())
        document.querySelector('#range')!.textContent = `${from} to ${to}`
      },
    }),
    keys(),
  ],
})
```

| Control | What a reader does |
|---|---|
| `drag` | Drags across the plot to enlarge the area. With Shift, the drag moves the range. Escape stops it |
| `pan` | The same, with the two drags swapped |
| `pinch` | Moves two fingers. The values below them stay there |
| `wheel` | Turns the wheel with Control or Command, or pinches a trackpad. A wheel to the side moves the range |
| `shortcuts` | Presses `+`, `-`, `0`, or an arrow with Shift. It needs `keys()` |
| `resetButton('Reset')` | Presses the button that shows all the data. A double click does the same with any control |

A page always scrolls over a chart. A plain wheel and one finger never change the range.

The first argument of `zoom` takes the options of the [chart format](../docs/chart.md#zoom): `axis`, `range`, `refit`, `snap`, and `brush`. The second one holds the axes, such as `zoom({ brush }, level())`. New data keeps the range that a reader chose, and a new `range` replaces it.

A part moves the range with `stage.zoom(range)`, and `null` shows all the data. Without an argument, the function returns the visible part. `stage.zoomed` hears each new range.

## Parts

The last column holds the bytes that a part adds to a bar chart with a tooltip and with keys. Parts share code, so two of them together can add less.

| Part | Place | Purpose | Bytes |
|---|---|---|---|
| `bar` | `marks` | One bar for each value. `fill` stacks the series of a field, and a list of fields places them beside each other | |
| `line` | `marks` | A line for each series. A missing value breaks it, and `connect` joins it | 1,813 |
| `area` | `marks` | The space below a line, a stack, or the space between two fields | 3,258 |
| `dot` | `marks` | A dot for each row, as in a scatter chart. `symbol` takes `circle`, `diamond`, `plus`, `square`, `star`, `triangle`, or `wye` | 2,168 |
| `cell` | `marks` | A cell for each row, as in a heatmap, or an area between two places | 2,871 |
| `rule` | `marks` | A line across the plot, or a segment between two values, as in an error bar | 1,580 |
| `layered(…)` | `marks` | Another order from the back to the front | 73 |
| `range('low', 'high')` | `x` or `y` of a mark | Values with two ends | 507 |
| `colorScale('calls')` | `fill` of a cell or of a dot | A color that becomes stronger with a number. A row without a number is gray | 209 after `dot` |
| `sizeScale('votes')` | `size` of a dot | An area that grows with a number | 117 after `dot` |
| `together`, `apart`, `stack(…)` | `stack` of a mark | Which values add up. `offset` takes `sign`, `zero`, `percent`, `center`, or `wiggle` | 1,320 |
| `text` | `marks` | Words at the places of the data. `at` picks the first, the last, the largest, or the smallest item | 4,077 |
| `look(…)` | `look` of a mark | Opacity, corners, widths, dashes, and the line around a shape | 2,353 |
| `pattern(dots)` | `texture` of a look | A pattern. The others are `checkers`, `cross`, `diagonal`, `grid`, `stripes`, and `waves` | 143 after `look` |
| `gradient(…)` | `texture` of a look | Colors that change at any angle over the mark or the plot, or along the values of an axis | 490 after `look` |
| `label(…)` | `label` of a bar, a line, or an area | The values beside the marks, or other words from a function | 1,779 |
| `place(…)` | `place` of a label or of a note | Any side, pixels, an angle, a box behind the words, a color, and new lines | 953 after `label` |
| `template('{name}: {value}')` | `text` of a label, or the words of a note | Words from a pattern with values and columns | 670 after `label` |
| `note('Goal')` | `label` of a rule | Words beside the rule | 771 after `rule` |
| `straight`, `step`, `stepAfter`, `stepBefore` | `curve` of a line | The way from point to point | 127 |
| `cardinal()`, `natural` | `curve` of a line | Smooth lines through the points. They can pass a peak of the data | 111, 239 |
| `basis`, `basisClosed`, `basisOpen` | `curve` of a line | Smooth lines near the points. The closed one returns to its start | 204 |
| `bumpX`, `bumpY` | `curve` of a line | Lines that leave each point level, or straight up | 97 |
| `straightClosed` | `curve` of a line | Straight lines that return to their start | 37 |
| `axes(…)` | `axes` | Titles, sides, more than two axes, space, and another direction of the values | 2,484 |
| `level(…)` | `axes` | The same, with values that grow to the right | 2,504 |
| `axisTitle('Revenue')` | `title` of an axis | Words beside an axis | 430 after `axes` |
| `labels(…)` | `labels` of an axis | Labels at an angle, on new lines, or at other values | 1,951 after `axes` |
| `free`, `fromZero`, `stretch(…)` | `ends` of an axis | Another range | 371 after `axes` |
| `zoom(…)` | `axes` | A range of an axis. The other axes fit the visible rows | 2,806 |
| `brush` | `brush` of `zoom` | The whole level axis below the plot, with two handles | 1,760 after `explore` |
| `band` | `scale` of an axis | Names in the order of the data. The base axis has it without a choice | |
| `linear` | `scale` of an axis | Numbers by their distance | 733 |
| `log` | `scale` of an axis | Numbers above zero by their ratio. Bars and areas need two ends, such as `range('low', 'high')` | 1,181 |
| `power(0.5)` | `scale` of an axis | Numbers by their square root, or by another power | 1,026 |
| `time` | `scale` of an axis | Dates by their distance | 1,124 |
| `number('$,.2f')` | `format` of an axis | Patterns for numbers | 280 |
| `date('%b %d')` | `format` of an axis | Patterns for dates | 406 |
| `average`, `last`, `total` | `summary` | The key number above the plot | 376 |
| `legend()` | `legend` | The names of the series, and colors past the fifth one | 938 |
| `ramp()` | `legend` | The same names, and the colors of a color scale between two numbers | 252 after `legend` |
| `named(['Card'])` | `legend` | Colors that stay with their names | 431 after `legend` |
| `tint` | `legend` | The colors past the fifth series, without names | 213 |
| `theme(…)` | `theme` | Own colors, fonts, sizes, and patterns. It brings the code of `axes` and of `look` | 5,344 |
| `tooltip()` | `parts` | The values at the pointer or below a finger | 617 |
| `keys()` | `parts` | The arrow keys, and the values for a screen reader. It needs a tooltip | 151 |
| `ruleCursor()` | `parts` | A rule and points at the active position. It needs a tooltip | 318 |
| `explore([…])` | `parts` | Lets an app and the controls move the range of `zoom` | 2,690 after `zoom` |
| `drag`, `pan` | `explore` | A drag that enlarges its area, or moves the range | 1,142 after `explore` |
| `pinch` | `explore` | Two fingers | 614 after `explore` |
| `resetButton()` | `explore` | A button that shows all the data | 524 after `explore` |
| `shortcuts` | `explore` | Keys that change the range | 682 after `explore` |
| `wheel` | `explore` | A wheel and a trackpad | 503 after `explore` |

`format` also takes a function, such as `(value) => `${value} km``. The legend at the top, on the left, or on the right needs `axes()`.

A mark reads the rows in the order of `marks`. A `rule` at a fixed name, such as `x: { value: 'Feb' }`, belongs after the marks with the data.

## Chart Files

```ts
// Draw a chart file of the command line.
import { mount } from '@wevm/sanguine-typescript'
import { fromJson } from '@wevm/sanguine-typescript/json'

const file = await fetch('/revenue.json')
mount(document.querySelector<HTMLElement>('#revenue')!, fromJson(await file.json()))
```

`fromJson` reads the [chart format](../docs/chart.md). It finds dates, numbers, and names in the data, and it picks the parts. It imports every part, so a page with it loads 38,404 bytes. A mistake or an absent option throws a `FileError` with its place, such as `marks[0].fill`.

## Own Parts

A mark, a scale, a frame, and a part for a reader are plain functions and objects. An app can bring its own, and [the guide](AGENTS.md#extension-points) lists their types. The tests of the library do the same in `src/extend.test.ts` and in `src/extend.browser.test.ts`.
