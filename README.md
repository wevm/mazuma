# Sanguine

Headless charts with a Blood core.

> [!NOTE]
> Sanguine is at an early stage. The repository holds the workspace and its conventions, and no charts.

## Development

```sh
# Check types and ownership, then lint and test the workspace.
blood check
blood lint
blood test

# Run the command line.
blood run sanguine.cli.main -- --version

# Start it as an MCP server on standard input and output.
blood run sanguine.cli.main -- --mcp

# Score the workspace against its targets.
uphill
```

## Requirements

- **Blood:** Version 0.0.26. `workspace.blood` pins it.
- **Clang:** Version 16 or later. Blood uses it to link.
- **incur:** Runs the command line and its MCP server. `src/cli/package.blood` pins a commit of
  [wevm/incur#378](https://github.com/wevm/incur/pull/378), and Blood fetches it.
- **Uphill:** Scores the workspace. Its packs need Bun.

## License

[MIT](LICENSE)
