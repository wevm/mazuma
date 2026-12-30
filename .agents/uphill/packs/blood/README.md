# Blood

The pack measures TigerStyle, deslop, and test rules in Blood source that Git tracks. Its categories merge with those of the shared packs.

## Coverage

`blood lint` supplies the lint findings, and `blood map` supplies the module graph. The script measures length, assertions, and self-calls. No Blood tool reports these.

The script scans tokens and does not resolve names. It counts a direct self-call, but not a cycle through other functions. A test fails `test-scope` when it names a `priv` function of its package.

## Requirements

- **Bun:** Runs the script.
- **Blood:** Supplies the lint findings and the module graph.
