<h1 align="center">sanguine</h1>

<p align="center">
  Tiny chart engine, in Blood.
</p>

<p align="center">
  <a href="#features">Features</a> · <a href="#quick-prompt">Quick Prompt</a> · <a href="#install">Install</a> · <a href="#usage">Usage</a> · <a href="#web">Web</a> · <a href="#server">Server</a> · <a href="#walkthrough">Walkthrough</a> · <a href="docs/chart.md">Chart Files</a>
</p>

<p align="center">
  <img alt="Bar chart of revenue for each month, with the total above it" src="docs/revenue.svg" width="640">
</p>

> [!NOTE]
> Sanguine is at an early stage. The command line, the web, and a server draw charts. npm does not have the web package yet. Round marks and Apple platforms come later.

## Features

- [**Bars**](#bars): upright or level, from every number column of the data
- [**Lines and areas**](#lines-and-areas): dates, gaps, curves, and streams
- [**Layers**](#layers): dots, cells, rules, and text on the same plot
- [**Stacks and groups**](#stacks-and-groups): one color for each value of a column
- [**Key numbers**](#key-numbers): a total, an average, or the last value above the chart
- [**Axes**](docs/chart.md#axes): linear, log, power, time, and names, and a second axis on the same plot
- [**Chart files**](#chart-files): data and marks in one JSON file
- [**Corners**](#corners): square by default, with a radius for bars and card
- [**Light and dark**](#light-and-dark): one SVG that follows the setting of the reader
- [**Web**](#web): React components, a tooltip, and charts that a server draws
- [**Server**](#server): images from a web address, in a Worker or from the command line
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

## Usage

```sh
# The first column names the bars, and each number column becomes a series.
sanguine draw sales.csv --out sales.svg

# Without a file, draw reads standard input and writes standard output.
cat sales.csv | sanguine draw > sales.svg
```

The input is CSV, TSV, JSON, or a [chart file](docs/chart.md).

## Web

The [web package](bindings/ts/README.md) draws the same charts with React or without it.

```tsx
// Draw the revenue of each month, with a tooltip.
import { Bar, Chart, Tooltip } from 'sanguine/react'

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

A chart from a server shows its tooltip with a small client. The browser loads the core only for new data or a new width.

## Server

The [server](docs/server.md) returns charts as images for a README, an email, or a dashboard.

```ts
// Serve charts from a Cloudflare Worker.
import { Handler } from 'sanguine/server'
import module from 'sanguine/server.wasm'

export default Handler.create({ module })
```

The command line has the same server.

```sh
# Draw a chart that a program sends.
sanguine serve --port 3000 &
curl --data @chart.json http://127.0.0.1:3000/svg
```

The address of an image can also hold the whole chart. The server limits every request, and it opens no address from one.

## Walkthrough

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

### Corners

Corners are square. `--radius` rounds the bars and the card.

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
