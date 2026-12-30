# Sanguine

Headless charts with a Blood core.

![Bar chart of revenue for each month, with the total above it](docs/revenue.svg)

> [!NOTE]
> Sanguine is at an early stage. The command line draws bars and rules as SVG. Other marks, the web, and Apple platforms come later.

## Usage

```sh
# Draw every number column of a CSV file.
sanguine draw sales.csv --out sales.svg

# Add a title and the total in dollars.
sanguine draw sales.csv --title Revenue --summary total --number '$' --out sales.svg

# Draw bars that lie down, with their values.
sanguine draw regions.csv --y region --label --out regions.svg

# Stack one color for each payment method.
sanguine draw fees.csv --bar fees --fill method --out fees.svg
```

The first column names the bars. The input is CSV, TSV, JSON, or a [chart file](docs/chart.md). Without `--out`, the SVG goes to standard output.

## Agents

```sh
# Install a skill that explains the commands.
sanguine skills add

# Register the MCP server.
sanguine mcp add
```

## Development

```sh
# Check types and ownership, then lint and test the workspace.
blood check
blood lint
blood test

# Build the command line.
blood build sanguine.cli.main --release -o dist/sanguine

# Compare the output with the approved images. Add --approve to replace them.
bun install
bun tests/images/compare.ts

# Score the workspace against its targets.
uphill
```

## Requirements

- **Blood:** Version 0.0.26. `workspace.blood` pins it.
- **Clang:** Version 16 or later. Blood uses it to link.
- **incur:** Runs the command line and its MCP server. `src/cli/package.blood` pins a commit of
  [wevm/incur#378](https://github.com/wevm/incur/pull/378), and Blood fetches it.
- **Bun:** Runs the image comparison and the Uphill packs.
- **Uphill:** Scores the workspace.

## License

[MIT](LICENSE)
