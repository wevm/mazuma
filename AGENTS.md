# Agent Guidelines

## Project Principles

- **Purpose:** Sanguine turns data into charts. One Blood core serves the web, Apple platforms, and the command line.
- **Headless core:** The core turns data into marks. A mark holds its part, series, datum, value, and geometry, and never a color.
- **Themes:** A theme is plain JSON that every host reads. A look that needs code is an extension of one host.
- **Thin hosts:** A host packs options, calls the core, and draws marks. Layout logic in a host is a defect.
- **Pure core:** The core reads no files, environment, clock, or network, and keeps no state between calls.
- **Deterministic output:** The same input produces the same bytes on every platform. Ties break by authored order.
- **Inert output:** Escape every authored string. Emit no scripts, event handlers, or external references.
- **Evidence:** Never claim a size or speed advantage without a reproducible measurement of equal work.
- **Fix the owner:** Extend the module that owns a concept. Never copy its logic or patch around its gap.

## Blood Syntax

- **Bindings:** Write plain `let`. Omit semicolons, binder types, generic arguments, and numeric suffixes that context fixes.
- **Variants:** Write `.Some(v)` and `.None` where the type is known, and `if x is .Some(v)` for one case.
- **Shadowed patterns:** `x is .Some(c)` binds a new `c`. Compare with an existing value through `==`.
- **Matches:** Name every variant of a closed enum. Do not add a `_` arm.
- **Comprehensions:** Prefer `[f(x) for x in xs if x.ok]` over a loop that only pushes.
- **Early exits:** Use `let .Some(v) = x else { return }` in place of nested blocks.
- **Closures:** Pass a capturing closure straight to a call. Store only `fn(A) -> B` values without captures.
- **Comments:** Use `//` for a reason and `///` for a contract that the signature omits. Blood has no block comments.

## Blood Ownership

- **Clone ladder:** Borrow first, then `move`, then `.to_owned()` or `.to_vec()`, and `.clone()` last.
- **Lookups:** Use `get_view` or `v[i]` to borrow. `Vec.get` and `Map.get` clone on a hit.
- **Parameters:** Take `[T]`, `[u8]`, or `str` for read-only input, not `Vec<T>` or `Bytes`.
- **Buffers:** Reuse a buffer with `.clear()`, and reserve its capacity when the size is known.
- **Cleanup:** Pair each resource with `defer`, and use `errdefer` for cleanup on failure.
- **Unsafe:** Write no `std.Unsafe` outside a host boundary. State the invariant beside each use.

## Blood Errors

- **Signatures:** Declare failures in `fails` and host access in `needs`. Never encode either in a name.
- **Failure types:** Define a named struct or enum for each failure. Do not fail with a `str`.
- **Catches:** Name the expected failures and let the rest propagate. A catch-all that drops a failure is a defect.
- **Traps:** A trap is a bug, not an error path. Check input before indexing, slicing, or narrowing.
- **Conversions:** Clamp a value before an integer conversion, which wraps. Check a float for NaN, which converts to 0.
- **Services:** Ask for the narrowest `std.sys.*` service. Wire layers with `provide` only in `main` and tests.
- **Capabilities:** List `caps` in every `package.blood`. The core package has `caps: []`.

## Blood Types

- **Illegal states:** Use an enum in place of related `bool` fields or a `bool` mode parameter.
- **Absence:** Return `Option<T>`, not a sentinel such as `0`, `-1`, or an empty string.
- **Copy types:** Derive `Copy` only for values of 64 bytes or less.
- **Graphs:** Store nodes in one `Vec` per kind, and link them by a typed index.
- **Tables:** Put fixed data in a `const` array of rows, not in parallel vectors or branches.
- **Derives:** Prefer `@derive` over a handwritten `impl` for equality, order, display, and codecs.
- **Output order:** Never iterate a `Map` or `Set` to produce output, unless insertion order is the contract.

## Blood Names

- **Path first:** Read a name with its namespace. Write `chart.layout`, not `chart.layout_chart`.
- **Verbs:** `as_*` borrows, `to_*` copies, `into_*` consumes, `from_*` constructs, and `with_*` configures.
- **Case:** Use `snake_case` for files and functions, `UpperCamel` for types, and `SCREAMING_SNAKE_CASE` for constants.
- **Full words:** Write `Options`, `Config`, and `Context`. Keep only common short forms, such as `id`, `len`, and `svg`.
- **Companions:** Name a helper type after its owner, such as `Mark.Kind`. A package error is `Error`.
- **Visibility:** Write `pub` on exports and `priv` on every other item and field. Leave nothing bare.
- **Packages:** Limit a package to one concept. Do not create `util`, `common`, `helpers`, or `misc`.
- **Folders:** Fold three or more `x_*` files into a folder named `x`.

## Blood Performance

- **Measure first:** Profile with `blood profile` before a change, and compare runs on one machine.
- **Hot output:** Append to one `std.bytes.Bytes`. Push slices, not single bytes.
- **Numbers:** Format every number through one function with fixed precision and no negative zero.
- **Linear passes:** Keep each layout pass near-linear. Replace a repeated scan with a sorted span or an index.
- **Budgets:** Assert zero allocations with `@budget` on a test wrapper, never on a hot function.
- **Wasm size:** Do not interpolate a float into a string in code that WebAssembly reaches. Its tables add kilobytes.

## Host Boundary

- **Exports:** Export a small C ABI of slices and integers with `@export`. Pass structured input in one call.
- **Buffers:** Return the full length and write what fits. The host grows its buffer and calls again.
- **Shared layout:** Generate the constants of the wire layout for every host from one source.
- **Traps:** After a WebAssembly trap, discard the instance and report a typed error.
- **Imports:** The WebAssembly module has no imports, so it starts synchronously in a browser or on a server.

## TigerStyle

- **Function length:** Keep each function to 70 lines, with its signature and comments.
- **Line length:** Keep each line to 100 columns, and indent with 4 spaces in Blood.
- **Assertions:** Assert preconditions, postconditions, and invariants, with two or more per function on average.
- **Single conditions:** Check one condition in each assertion.
- **Bounds:** Set a limit for every loop, queue, and input. Report a limit as a typed error.
- **Recursion:** Do not write a function that calls itself. Use a loop with a visible bound.
- **Dependencies:** Add no runtime dependency without a size and speed measurement.
- **Sized integers:** Use an explicit width, such as `u32`, and a unit in the name when a number has one.

## TypeScript

- **Strictness:** Treat `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess` as design constraints.
- **Language:** Write every source file and script in TypeScript. Do not add `.js` files.
- **Imports:** Include `.js` extensions, use `import type` for types, and import modules as namespaces.
- **Shapes:** Use `type`, not `interface`, and unions or `as const` objects, not enums.
- **Arrays:** Use `readonly T[]` unless mutation is part of the contract.
- **Options:** Take one `options` object, and default it in the signature. Do not destructure parameters.
- **Function types:** Put options, return, and error types in a namespace that matches the function.
- **Errors:** Use classes only for errors, and keep each in the module that throws it.
- **Inference:** Preserve literal types from input to output. Do not leak `any` through a public API.
- **Branches:** Use an immediately invoked function with early returns in place of a nested ternary.
- **Constants:** Name constants in `camelCase` unless they mirror an external protocol.

## Modules

- **One concept:** Organize a module as one namespace of types, constants, functions, and errors.
- **Functions first:** Prefer pure functions over instances. Add a factory only for real state or shared dependencies.
- **No side effects:** Do not register globals or hold mutable singletons at module scope.
- **Abstraction:** Wait for three concrete uses. Prefer small duplication over flags and modes.
- **One source:** Keep each constant, schema, and default in one place, and derive the rest.
- **Internal code:** Keep helpers under `internal/`, and export only what another module needs.
- **Order:** Alphabetize imports, exports, properties, and unordered lists. Keep any order that output depends on.
- **Spacing:** Separate logical steps with one blank line. Do not write section-divider comments.

## Testing

- **Scope:** Write end-to-end, integration, and simulation tests only. Do not write unit tests.
- **Public entry:** Drive each test through a public API, the command line, or a host. Never call a private helper.
- **End-to-end:** Run the shipped artifact: a binary, a packed library in a real browser, or a view on a simulator.
- **Integration:** Send real input through every collaborating module, and assert the observable result.
- **Simulation:** Generate input from a seed, check invariants, and replay a failure from its seed.
- **No mocks:** Do not mock, stub, or replace modules. Blood's in-memory layers for host services are the exception.
- **Rendering:** Prove appearance with a screenshot from a real renderer. An SVG string alone is not proof.
- **Regressions:** Add a failing scenario before each fix, and keep the seed or input that found it.
- **Expected values:** Never derive an expected value from the code under test.
- **Titles:** Name a test with a sentence that states the behavior.

## Benchmarks

- **Complete workflows:** Measure from data to drawn chart: cold start, first render, and update.
- **Equal work:** Check that each library draws the same chart before a comparison.
- **Records:** Report the commit, versions, hardware, sample count, median, and p95. Keep the losses.
- **Sizes:** Record raw and gzip sizes for every entry point and WebAssembly module.

## Prose

- **Voice:** Write about the code in the active voice, not about the reader.
- **Length:** Keep a sentence to 25 words, a paragraph to 50, and a heading to three.
- **Words:** Use the short, common word, and one word for each thing.
- **Verbs:** Use the imperative or a simple tense, with precise verbs such as `returns` or `rejects`.
- **Punctuation:** Do not use semicolons, em dashes, or emoji in prose.
- **Guidelines:** Write each entry in this file as a bullet with a bold label and a short description.
- **Contracts:** Document the purpose, defaults, errors, and side effects of every public export.

## Workflow

- **Inner loop:** Run `blood test` while editing. It checks the code that the tests reach.
- **Finish gate:** Run `blood check`, `blood lint`, `blood test`, and `uphill --compare HEAD --compact`.
- **Lint:** Fix every warning, and answer every advice finding. An `allow` entry needs a stated reason.
- **Formatting:** Format to the TigerStyle limits manually until `blood fmt` exists.
- **Uphill:** Follow the [Uphill rules](.agents/uphill/rules.md) in @.agents/uphill/rules.md, which `uphill rules --write` generates.
- **Scores:** Raise a score by better code, never by a weaker target.
- **Upstream gaps:** Reproduce a Blood defect in a small file, and report it before adding a workaround.
- **Toolchain:** `workspace.blood` pins the compiler. Upgrade it in its own commit.

## Git

- **Messages:** Use lowercase conventional commits, such as `feat: add stacked areas`.
- **Subjects:** Name what changed, and leave out the reason.
- **Branch:** Commit and push to `main`. Never force push, and never amend a pushed commit.
- **Size:** Keep each commit to one change that passes the finish gate.

## Layout

- **`apps/sanguine-cli/`:** The command-line host.
- **`pkg/sanguine/`:** The headless core library.
- **`.agents/uphill/`:** Metrics, targets, and the generated rules.
- **`.agents/uphill/packs/blood/`:** The local pack that scores Blood source.

## Sources

- **Conventions:** Adapted from `AGENTS.md` in wevm/ondine at `51ba8db` and wevm/zyzz at `fdafe6c`.
- **Blood:** Adapted from the guides and `docs/style.md` in anomalyco/blood at `bcc35df`.
