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

# Score the workspace against its targets.
uphill
```

## Requirements

- **Blood:** Version 0.0.26, which `workspace.blood` pins.
- **Clang:** Version 16 or later, which Blood uses to link.
- **Uphill:** Scores the workspace. Its packs need Bun.

## License

[MIT](LICENSE)
