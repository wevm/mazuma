<h1 align="center">sanguine</h1>

<p align="center">
  Headless charts in Blood. One core draws every chart.
</p>

<p align="center">
  <a href="#features">Features</a> · <a href="#quick-prompt">Quick Prompt</a> · <a href="#install">Install</a> · <a href="#usage">Usage</a> · <a href="#walkthrough">Walkthrough</a> · <a href="docs/chart.md">Chart Files</a>
</p>

<p align="center">
  <img alt="Bar chart of revenue for each month, with the total above it" src="docs/revenue.svg" width="640">
</p>

> [!NOTE]
> Sanguine is at an early stage. The command line draws bars and rules as SVG. Other marks, the web, and Apple platforms come later.

## Features

- [**Bars**](#bars): upright or level, from every number column of the data
- [**Stacks and groups**](#stacks-and-groups): one color for each value of a column
- [**Key numbers**](#key-numbers): a total, an average, or the last value above the chart
- [**Chart files**](#chart-files): data and marks in one JSON file
- [**Corners**](#corners): square by default, with a radius for bars and card
- [**Light and dark**](#light-and-dark): one SVG that follows the setting of the reader
- [**Agents**](#agents): a skill and an MCP server from the same command

## Quick Prompt

```txt
Read https://github.com/wevm/sanguine#readme, then draw a chart of the data in my CSV file.
```

## Install

```sh
# Build the command line from a clone of this repository.
blood build sanguine.cli.main --release -o dist/sanguine
```

## Usage

```sh
# The first column names the bars, and each number column becomes a series.
sanguine draw sales.csv --out sales.svg

# Without a file, draw reads standard input and writes standard output.
cat sales.csv | sanguine draw > sales.svg
```

The input is CSV, TSV, JSON, or a [chart file](docs/chart.md).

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
