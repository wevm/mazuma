# Rules

Uphill writes these rules from each metric's `description`. Write code that meets them. `uphill` scores each metric against its target, and `uphill --compare HEAD --compact` lists what a change made worse.

## Style

- Format each TypeScript file with the project's formatter and its own configuration.
- Avoid enums. Use unions or `as const` objects.
- Declare shapes with `type`, not `interface` (oxlint `typescript/consistent-type-definitions`).
- Annotate arrays as `readonly T[]`. Keep an array mutable only where code mutates the binding or a function's result.
- Name the file extension in each import, so the source stays valid under NodeNext (oxlint `import/extensions`).
- Use `import type` and `export type` for type-only imports and exports.
- Name module constants in camelCase, not UPPER_CASE.
- Default option bags in the signature (`options: fn.Options = {}`), not with `options?`.
- Name option bags `options`, not `args`, `opts`, or `params`.
- Do not destructure parameters in the signature. Take each parameter whole and destructure it in the body.
- Avoid nested ternaries. Use an IIFE with early returns (oxlint `eslint/no-nested-ternary`).
- Do not annotate local variables with inline object types. Name the type above the use.
- Put a function's types in its namespace (`create.Options`), not beside it (`CreateOptions`).
- Return values directly. Do not bind a value only to return it on the next line.
- Derive a fallible value in an IIFE, not in a `let` assigned across `try` and `catch`.
- Do not write section-divider comments, such as `// ----`.

## Testing

- Test with real implementations. Do not use `vi.mock`, `vi.fn`, fake timers, stubbed globals, or mocking packages (oxlint restricted-method and restricted-import rules).
- Keep snapshots inline. Do not commit snapshot files.
- Wait for observable conditions in tests, not with `setTimeout` or `Bun.sleep` (oxlint restricted-global and restricted-property rules).
- Write one test file per module. Do not split it into `Module.context.test.ts` files.

## Correctness

- Fix every type error. Run the project's `tsc` or `tsgo` to check.
- Set `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, and `verbatimModuleSyntax` in tsconfig.json. Treat them as design constraints.
- Avoid `any`. Use a precise type, validation, or narrowing (oxlint `typescript/no-explicit-any`).
- Fix every report of the project's linter with its own configuration.
- Use `crypto.getRandomValues()`, not `Math.random()` (oxlint `eslint/no-restricted-properties`).
- Do not log through `console` in files under `src/` (oxlint `eslint/no-console`).

## Architecture

- Avoid import cycles. No module may import itself through other modules (oxlint `import/no-cycle`).
- Import module-shaped files, such as `./Store.js`, as namespaces (`import * as Store`). Types and components may use named imports.
- Import Node built-ins as namespaces (`import * as fs from 'node:fs'`).
- Re-export modules as namespaces (`export * as Store`). Do not flatten them into a barrel with `export *` or `export { … } from`.
- Use static imports. Use a dynamic import only at a real runtime or bundle boundary.
- Do not import modules for their side effects, such as `import './register.js'` (oxlint `import/no-unassigned-import`).
- Use functions and plain data. Limit classes to errors and framework entrypoints.
- Set a namespaced `name` on each error class, such as `'Config.InvalidError'`.
- Use `this` only in classes. Make factories close over their state.
- Keep only constants at module scope. Do not use a module-scope `let` or an empty `Map` or `Set` cache.

## Documentation

- Start each TypeScript file with a TSDoc `@module` comment that describes its responsibility.
- Document every export with TSDoc. Overloads share the comment on the first signature.
- Document every property of an exported type with TSDoc.

## Configuration

- Write source files in TypeScript, not JavaScript. Configuration files are exempt.
- Declare `sideEffects` as a boolean or a file-pattern list in each named, non-private package.
- Reference dependency versions with `catalog:` in each package.json of a pnpm workspace.
- Run TypeScript scripts directly, not through `tsx` or `ts-node`.
- Keep the dependencies and scripts of each package.json in alphabetical order.

## Footprint

- Keep the gzipped bundle small for a consumer that imports one export. Do not pull unrelated modules or packages into an export. At most 8 kB.
- Make each entry point bundle to nothing when unused. Annotate top-level calls with `/*#__PURE__*/`, and avoid runtime TypeScript namespaces and static class fields.
- Keep the gzipped bundle of each hot item especially small. At most 5 kB.
