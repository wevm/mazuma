<h1 align="center">sanguine</h1>

<p align="center">
  Tiny chart engine, in Blood.
</p>

<p align="center">
  <a href="#features">Features</a> · <a href="#quick-prompt">Quick Prompt</a> · <a href="#install">Install</a> · <a href="#usage">Usage</a> · <a href="#walkthrough">Walkthrough</a> · <a href="docs/chart.md">Chart Files</a>
</p>

<p align="center">
  <img alt="Bar chart of revenue for each month, with the total above it" src="docs/revenue.svg" width="640">
</p>

> [!NOTE]
> Sanguine is at an early stage. The command line, the web, and a server draw charts. Apple platforms come later.

## Features

- [**Bars**](#bars): upright or level, from every number column of the data
- [**Lines and areas**](#lines-and-areas): dates, gaps, curves, and streams
- [**Layers**](#layers): dots, cells, rules, and text on the same plot
- [**Round charts**](#round-charts): pies, rings, gauges, and radars, with labels that move apart
- [**Zoom and linked charts**](ts/README.md#zoom): a brush, a wheel, two fingers, or keys, and charts that move together
- [**Motion**](ts/README.md#motion): marks that enter and move to new values on a page, and keep their speed when the data changes again
- [**Trees and flows**](#trees-and-flows): treemaps that open on a click, sunbursts, funnels, and Sankey diagrams
- [**Stacks and groups**](#stacks-and-groups): one color for each value of a column
- [**Key numbers**](#key-numbers): a total, an average, or the last value above the chart
- [**Axes**](docs/chart.md#axes): linear, log, power, time, and names, and a second axis on the same plot
- [**Chart files**](#chart-files): data and marks in one JSON file
- [**Corners**](#corners): square by default, with a radius for bars and card
- [**Own look**](#own-look): colors, fonts, and sizes from a JSON file
- [**Gradients and patterns**](docs/chart.md#paint): a fill at any angle, or over the values of an axis
- [**Light and dark**](#light-and-dark): one SVG that follows the setting of the reader
- [**CLI**](#cli): an SVG, a PNG, or a WebP from a file or from standard input, and a chart in the terminal
- [**Web**](#web): [React](#react) components or [vanilla JS](#vanilla-js), with a tooltip
- [**Server**](#server): SVG, PNG, and WebP images from a web address, in a Worker or from the command line
- [**Agents**](#agents): a skill and an MCP server from the same command

## Quick Prompt

```txt
Read https://github.com/wevm/sanguine#readme, then draw a chart of the data in my CSV file.
```

## Install

```sh
# Install the command line on macOS or Linux.
curl -fsSL https://github.com/wevm/sanguine/releases/latest/download/install.sh | sh
```

```sh
# Install the npm package for the web and for servers.
npm install @wevm/sanguine
```

## Usage

### CLI

```sh
# The first column names the bars, and each number column becomes a series.
sanguine draw sales.csv --out sales.svg

# Without a file, draw reads standard input and writes standard output.
cat sales.csv | sanguine draw > sales.svg

# The name of the file decides the format: SVG, PNG, or WebP.
sanguine draw sales.csv --out sales.png

# In a terminal, draw shows the chart.
sanguine draw sales.csv
```

The input is CSV, TSV, JSON, or a [chart file](docs/chart.md). The [walkthrough](#walkthrough) shows more charts.

### Web

The [npm package](ts/README.md) draws the same charts as the command line. A second engine in TypeScript draws them, so a page loads no WebAssembly. A bar chart with a tooltip and with keys adds about 5 kB.

#### React

```tsx
// Draw the revenue of each month, with a tooltip.
import { Format } from '@wevm/sanguine'
import { Bar, Chart, Tooltip } from '@wevm/sanguine/react'

export function Revenue() {
  return (
    <Chart
      axes={{ y: { format: Format.number('$') } }}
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

A server can draw this chart into its HTML. The browser then takes over the picture.

#### Vanilla JS

```js
// Draw the same chart in the element with the id "revenue".
import { Bar, Chart, Format, Tooltip } from '@wevm/sanguine'

Chart.mount(document.querySelector('#revenue'), {
  axes: { y: { format: Format.number('$') } },
  data: [
    { month: 'Jan', revenue: 41200 },
    { month: 'Feb', revenue: 38900 },
    { month: 'Mar', revenue: 52300 },
  ],
  marks: [Bar.create({ x: 'month', y: 'revenue' })],
  parts: [Tooltip.create()],
  title: 'Revenue',
})
```

In a build or on a server, `render` takes the same chart and returns the SVG as text.

### Server

The [server](docs/server.md) returns charts as images for a README, an email, or a dashboard.

```ts
// Serve charts from a Cloudflare Worker.
import { Handler } from '@wevm/sanguine/server'

export default Handler.create()
```

The command line has the same server. It draws each [chart file](#chart-files) that a program sends.

```sh
# Serve charts at http://127.0.0.1:3000.
sanguine serve --port 3000
```

```sh
# Send a chart file from another terminal, and save the image.
curl --data @change.json http://127.0.0.1:3000/svg --output change.svg
```

The address of an image can also hold the whole chart. The server limits every request. It opens no address from a request.

## Walkthrough

The command line draws each chart in this section.

### Bars

`--x` names the bars from left to right, and `--y` names them from top to bottom. `--label` writes each value.

```sh
# Draw level bars with their values in dollars.
sanguine draw regions.csv --y region --label --number '$' --title 'Revenue by Region' --out regions.svg
```

<img alt="Level bars with the revenue of five regions" src="docs/regions.svg" width="640">

### Stacks and Groups

`--fill` splits each bar by the values of a column. `--side` puts the parts beside each other.

```sh
# Stack one color for each payment method.
sanguine draw fees.csv --bar fees --fill method --title 'Fees by Method' --number '$' --out fees.svg
```

<img alt="Stacked bars with the fees of four payment methods" src="docs/fees.svg" width="640">

### Lines and Areas

A first column with dates becomes a line. `--line`, `--area`, `--dot`, and `--bar` choose the mark for a column.

```sh
# Draw a line for each number column.
sanguine draw visits.csv --title Visits --subtitle 'Per day' --out visits.svg

# Draw one column as an area, with its last value above the chart.
sanguine draw visits.csv --area visits --title Visits --summary last --out visits.svg
```

<img alt="Two lines with the visits and the signups of four months" src="docs/visits.svg" width="640">

### Layers

A [chart file](docs/chart.md) puts two marks or more on one plot. This one draws a range, its average, and a limit.

```json
{
  "title": "Latency",
  "subtitle": "Milliseconds, with the range of one day",
  "data": [
    { "region": "Virginia", "average": 42, "low": 36, "high": 48 },
    { "region": "London", "average": 58, "low": 49, "high": 67 },
    { "region": "Sydney", "average": 91, "low": 77, "high": 105 },
    { "region": "Tokyo", "average": 77, "low": 69, "high": 85 }
  ],
  "marks": [
    { "type": "rule", "y": "region", "x1": "low", "x2": "high", "cap": 8, "dash": false },
    { "type": "dot", "y": "region", "x": "average", "size": 12 },
    { "type": "rule", "x": 80, "label": "Limit" }
  ]
}
```

<img alt="Dots with the latency of four regions, their range, and a limit" src="docs/latency.svg" width="640">

Cells draw a heatmap from two columns with names and one with numbers.

<img alt="Heatmap of the calls in each hour of a week" src="docs/calls.svg" width="640">

### Round Charts

An `arc` mark draws a pie, a ring, or a gauge. [Polar axes](docs/chart.md#polar-axes) turn areas into a radar, and bars into rings.

```json
{
  "title": "Fees by Method",
  "summary": "total",
  "data": [
    { "method": "Card", "fees": 41200 },
    { "method": "Bank", "fees": 18900 },
    { "method": "Wallet", "fees": 12300 },
    { "method": "Cash", "fees": 5200 }
  ],
  "marks": [{ "type": "arc", "value": "fees", "inner": 0.62, "format": "$," }]
}
```

<img alt="Ring with the fees of four payment methods, and their total in the middle" src="docs/ring.svg" width="480">

### Trees and Flows

A `tree` mark takes nested data, and a `flow` mark takes links between two names. The [reference](docs/chart.md#round-charts) describes both, and the `funnel` mark.

<img alt="Treemap with the size of each module in three packages" src="docs/treemap.svg" width="480">

<img alt="Payments that move from three methods to three results" src="docs/flow.svg" width="640">

### Key Numbers

```sh
# Show the total above the chart.
sanguine draw sales.csv --title Revenue --summary total --number '$' --out sales.svg
```

### Chart Files

A chart file holds the data, the marks, and the axes. The [reference](docs/chart.md) lists every key.

```json
{
  "title": "Net Change",
  "data": [
    { "month": "Jan", "change": 12.5 },
    { "month": "Feb", "change": -4.2 },
    { "month": "Mar", "change": 8.1 }
  ],
  "marks": [
    { "type": "bar", "x": "month", "y": "change", "label": true },
    { "type": "rule", "y": 10, "label": "Goal" }
  ]
}
```

```sh
# Draw the file.
sanguine draw change.json --out change.svg
```

### Light and Dark

An SVG follows the light or dark setting of the reader. `--appearance` fixes one of them.

```sh
# Draw for a dark page.
sanguine draw sales.csv --appearance dark --out sales.svg
```

### Own Look

`--theme` takes a JSON file with an own look. The [reference](docs/theme.md) lists its colors, fonts, and sizes.

```json
{
  "bar": { "radius": 4 },
  "colors": { "series": ["#3E63DD", "#AD5700", "#30A46C", "#E5484D"] }
}
```

```sh
# Draw the bars in the colors of a brand.
sanguine draw fees.csv --bar fees --fill method --theme brand.json --out fees.svg
```

### Corners

Corners are square in the default theme. `--radius` rounds the bars and the card.

```sh
# Round every corner by 6 pixels.
sanguine draw fees.csv --bar fees --fill method --radius 6 --out fees.svg
```

### Agents

[incur](https://github.com/wevm/incur) serves the same command to people, scripts, and agents.

```sh
# Install a skill that explains the commands.
sanguine skills add

# Register the MCP server.
sanguine mcp add
```

---

[Contributing](AGENTS.md) · [MIT](LICENSE)
