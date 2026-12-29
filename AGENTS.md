# Agent Guidelines

## Project Principles

- **One Blood core draws every chart.** Sanguine turns data into charts for the web, Apple platforms, and the command line. Every host calls the same core, so a chart has the same layout everywhere.
- **The core never decides a color.** It turns data into marks that hold a part, series, datum, value, and geometry. A theme decides how each part looks.
- **Themes are JSON that hosts share.** Every host reads the same file and draws the same look. A look that needs code is an extension of one host, not a part of the format.
- **Hosts stay thin and hold no layout.** A host packs options, calls the core, and draws the marks. Layout logic in a host is a defect, since the other hosts then differ.
- **The core is pure and stateless.** It reads no files, environment, clock, or network. It keeps nothing between calls, so equal input has equal output.
- **Output is deterministic on every platform.** The same input produces the same bytes natively and in WebAssembly. Ties break by authored order, never by hash order or address.
- **Output is inert and safe to embed.** Escape every authored string. Emit no scripts, event handlers, or external references.
- **Performance claims need a reproducible measurement.** Compare equal work on the same machine. Record the command, so that another run can confirm the result.
- **Fix each gap in its owning module.** Extend the owner of the concept. A copy of its logic, or a patch around it, hides the defect.

## Blood Syntax

- **Write only what context cannot infer.** Use plain `let`, and omit semicolons, binder types, generic arguments, and numeric suffixes. Keep one type cue where a literal is ambiguous.
- **Use short variants where types are known.** Write `.Some(v)` and `.None` in values and patterns. For one case, prefer `if x is .Some(v)` over a `match`.
- **Patterns bind names and never compare.** `x is .Some(c)` binds a new `c`, even when `c` exists. Compare with an existing value through `==`.
- **Match every variant of an enum.** Do not add a `_` arm to a closed enum. The compiler then reports each match that a new variant breaks.
- **Prefer comprehensions over loops that push.** Write `[f(x) for x in xs if x.ok]` when the result is one list. Keep a loop when it has other effects.
- **Leave early instead of nesting blocks.** Use `let .Some(v) = x else { return }` for guards. The main path then stays at one indent.
- **Pass capturing closures straight to calls.** A closure that captures cannot be stored or returned. Store a `fn(A) -> B` value, which holds no captures.
- **Comments explain what code cannot show.** Use `//` for a reason and `///` for a contract that the signature omits. Blood has no block comments.

## Blood Ownership

- **Borrow first, move next, and clone last.** Prefer a view, then `move`, then `.to_owned()` or `.to_vec()`, and then `.clone()`. A clone needs a second owner.
- **Look up values without a clone.** `get_view` and `v[i]` borrow, and `Vec.get` and `Map.get` clone on a hit. Use the borrowing form in every loop.
- **Functions take slices for read-only input.** Accept `[T]`, `[u8]`, or `str`, not `Vec<T>` or `Bytes`. Callers then pass any storage without a copy.
- **Reuse buffers inside a hot path.** Clear a buffer with `.clear()`, which keeps its capacity. Reserve the capacity when the size is known.
- **Release each resource beside its creation.** Pair it with `defer` on the next line. Use `errdefer` for cleanup that only a failure needs.
- **Keep unsafe code at host boundaries.** Do not use `std.Unsafe` in the core. State the invariant beside each use that remains.

## Blood Errors

- **Signatures declare failures and host access.** List failures in `fails` and services in `needs`. Never encode either in a name, such as `read_async`.
- **Every failure has a named type.** Define a struct or an enum with the facts that a caller needs. Do not fail with a `str`.
- **Catch only failures that are expected.** Name each one, and let the rest propagate. A catch-all that drops a failure is a defect.
- **A trap is always a bug.** Check input before indexing, slicing, or narrowing. Report bad input as a typed failure instead.
- **Check numbers before converting between types.** An integer conversion wraps, so clamp the value first. A float conversion turns NaN into 0, so test for it.
- **Ask for the narrowest host service.** Request `std.sys.Fs`, not `std.sys.Host`. Wire layers with `provide` only in `main` and in tests.
- **Every package lists its host capabilities.** Set `caps` in each `package.blood`. The core has `caps: []`, so the compiler rejects any host access.

## Blood Types

- **Make illegal states impossible to write.** Use an enum in place of related `bool` fields. Do the same for a `bool` parameter that selects a mode.
- **Return an option for absent values.** Use `Option<T>`, not a sentinel such as `0`, `-1`, or an empty string. The compiler then makes callers handle it.
- **Copy only small and plain values.** Derive `Copy` for values of 64 bytes or less. Larger values borrow or move.
- **Link graph nodes by typed index.** Store each kind of node in one `Vec`. An index type for each kind prevents a mixed lookup.
- **Keep fixed data in constant tables.** Use one `const` array of rows. Parallel vectors and long branches drift apart.
- **Derive common traits instead of writing them.** Use `@derive` for equality, order, display, and codecs. Write an `impl` only for different behavior.
- **Never let map order reach output.** Iterate a `Vec` or a sorted list to produce output. Use a `Map` only when insertion order is the contract.

## Blood Names

- **Read each name with its namespace.** Write `chart.layout`, not `chart.layout_chart`. A name that repeats its path adds no meaning.
- **A verb shows what happens to ownership.** `as_*` borrows, `to_*` copies, and `into_*` consumes. `from_*` constructs, and `with_*` returns a configured value.
- **Case shows the kind of name.** Use `snake_case` for files and functions, and `UpperCamel` for types and variants. Constants use `SCREAMING_SNAKE_CASE`.
- **Spell out words in public names.** Write `Options`, `Config`, and `Context`. Keep only common short forms, such as `id`, `len`, and `svg`.
- **Name helper types after their owner.** Write `Mark.Kind`, not `MarkKind`. The error of a package is `Error`.
- **Mark every item public or private.** Write `pub` on exports, and `priv` on other items and fields. A bare item is public today, so it leaks by accident.
- **Each package holds a single concept.** Do not create `util`, `common`, `helpers`, or `misc`. Fold three or more `x_*` files into a folder named `x`.

## Blood Performance

- **Measure before changing code for speed.** Find the cost with `blood profile`. Compare old and new runs on one machine, with one change between them.
- **Append hot output to one buffer.** Use a `std.bytes.Bytes`, and push slices rather than single bytes. Do not join a list of strings.
- **One function formats every output number.** It uses fixed precision, no trailing zeros, and no negative zero. Output then stays equal across platforms.
- **Keep every layout pass near-linear in time.** Replace a repeated scan with a sorted span or an index. A scan inside a loop over data is a defect.
- **Test that hot paths allocate nothing.** Put `@budget` on a test wrapper. A budget on the hot function itself stops inlining.
- **Watch what each feature adds to WebAssembly.** A float inside string interpolation pulls in tables that cost kilobytes. Compare the module size before and after a change.

## Host Boundary

- **Export a small and flat interface.** Use `@export` with slices and integers only. Send structured input in one call, not one call for each mark.
- **The host owns and grows buffers.** An export returns the full length and writes what fits. The host then grows its buffer and calls again.
- **Generate wire constants from one source.** Blood, TypeScript, and Swift read the same layout. A generated file states its source and is never edited.
- **Discard a WebAssembly instance after a trap.** A trap leaves memory in an unknown state. Report a typed error, and start a new instance on the next call.
- **The WebAssembly module needs no imports.** It then starts synchronously in a browser and on a server. A new import needs a stated reason.

## TigerStyle

- **Functions fit within seventy lines each.** The limit includes the signature and comments. Split a long function by stage, and keep the control flow in the parent.
- **Lines fit within one hundred columns.** Indent Blood with 4 spaces and TypeScript with 2. Break a long line at an operator or an argument.
- **Assert what must always be true.** Check preconditions, postconditions, and invariants. Average two or more assertions per function.
- **Each assertion checks exactly one condition.** Write two assertions in place of one with `&&`. The failure then names the broken condition.
- **Everything that grows has a limit.** Set a bound for each loop, queue, and input. Report a reached limit as a typed error.
- **Use bounded loops instead of recursion.** A function does not call itself, directly or through others. A visible bound proves that the work ends.
- **Each runtime dependency must earn its place.** Measure its size and speed before adding it. Prefer a small module in this repository.
- **Numbers have explicit widths and units.** Use a sized type, such as `u32`. Put the unit in the name, such as `width_px`.

## TypeScript

- **Treat strict compiler settings as design constraints.** Keep `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess` on. Narrow an indexed read before use, and do not assert past it.
- **Every script and source is TypeScript.** Do not add `.js` files. Scripts run directly in Node or Bun, without a build.
- **Imports state their file and purpose.** Include the `.js` extension, and use `import type` for types. Import modules as namespaces, such as `import * as Scene`.
- **Prefer plain types over language extras.** Use `type`, not `interface`, and unions or `as const` objects, not enums. Use `readonly T[]` unless code must mutate the array.
- **Functions take one named options object.** Default it in the signature, and read properties inside the body. Do not destructure parameters.
- **Function types live beside their function.** Put options, return, and error types in a namespace with the function's name. Export a separate type only when functions share it.
- **Use classes only for typed errors.** Keep each error in the module that throws it. Name it with its namespace, such as `Scene.LimitError`.
- **Inference flows from input to output.** Preserve literal types through public helpers. Do not leak `any` through an option, a callback, or a result.
- **Prefer early returns over nested ternaries.** Use an immediately invoked function when a value needs three or more branches. A ternary with two short branches is fine.

## Modules

- **Each module reads as one namespace.** It holds the types, constants, functions, and errors of one concept. Callers read `Module.operation`.
- **Prefer pure functions over stateful instances.** Add a factory only for real state or shared dependencies. It returns a plain object, and its owner disposes of it.
- **Importing a module changes nothing else.** Do not register globals or hold mutable singletons. Bundlers can then drop unused code.
- **Abstract only after three real uses.** Prefer small duplication over flags and modes. A wrapper that only renames a function adds no value.
- **Every fact has only one home.** Keep each constant, schema, and default in one place. Derive or generate every other copy.
- **Internal code stays out of exports.** Keep helpers under `internal/`. Export one only when another module depends on it.
- **Order names alphabetically unless order matters.** Sort imports, exports, properties, and unordered lists. Keep the authored order of data, paint, and precedence.
- **Blank lines separate the logical steps.** Group a lookup with its guard, and separate the work that follows. Do not write section-divider comments.

## Testing

- **Test whole behaviors, and never units.** Write end-to-end, integration, and simulation tests only. Coverage is a hint, not a reason to test a helper.
- **Tests enter through a public door.** Use a public API, the command line, or a host. A test that calls a private function is a unit test.
- **End-to-end tests run the shipped artifact.** Run the built binary, the packed library in a real browser, or a view on a simulator. Do not test a source build in its place.
- **Integration tests connect every real module.** Send realistic input through the full path. Assert the result that a caller observes.
- **Simulation tests explore inputs from a seed.** Generate many charts, and check the invariants of each. A failure prints the seed that replays it.
- **Do not replace real code with mocks.** Mocks, stubs, and fake modules prove nothing about the product. Blood's in-memory layers for host services are the exception.
- **Prove appearance with a real screenshot.** Compare the output of a real renderer with an approved image. An SVG string alone is not proof.
- **Every fix starts with a failing test.** Reproduce the defect through a public entry. Keep the seed or the input that found it.
- **Expected values come from an independent source.** Take them from a reference, a separate calculation, or an invariant. Never copy them from the output under test.
- **A test title states the behavior.** Write a full sentence, such as "a missing value breaks the line". The title alone explains a failure.

## Benchmarks

- **Benchmark from the data to the chart.** Measure cold start, first render, and update. A fast stage inside a slow path helps no one.
- **Compare only charts that look equal.** Check that each library draws the same marks. Turn off animation and unused features in all of them.
- **Report every result, including the losses.** Record the commit, versions, hardware, and sample count. Show the median and the p95.
- **Track the size of every artifact.** Record raw and gzip bytes for each entry point and WebAssembly module. A budget fails the build when one grows past it.

## Prose

- **Describe the code, not the reader.** Use the active voice and precise verbs, such as `returns` or `rejects`. Write in the imperative or a simple tense.
- **Keep sentences, paragraphs, and headings short.** A sentence has 25 words or fewer, and a paragraph 50. A heading has three words or fewer.
- **Choose one common word per thing.** Prefer the short word, and do not vary it for style. Technical names keep their exact spelling.
- **Punctuate with periods, commas, and colons.** Do not use semicolons, em dashes, or emoji. Split a long sentence in two.
- **Guidelines open with a short sentence.** The bold label is a sentence of six or seven words that states the rule. Two or three short sentences then explain it.
- **Public exports document their full contract.** State the purpose, defaults, errors, and side effects. Update the text in the same commit as the code.

## Workflow

- **Run the affected tests while editing.** `blood test` checks the code that the tests reach. It is fast enough to run after each change.
- **Pass the finish gate before each commit.** Run `blood check`, `blood lint`, and `blood test`. Then run `uphill --compare HEAD --compact` to find what became worse.
- **Answer every finding from the linter.** Fix warnings, and fix or justify advice. An `allow` entry in `blood-lint.json` needs a stated reason.
- **Format Blood manually until a formatter exists.** `blood fmt` is not available yet. The TigerStyle limits and the Uphill checks cover the basics.
- **Follow the generated rules from Uphill.** Read @.agents/uphill/rules.md before writing code. Run `uphill rules --write` after a change to a metric.
- **Raise scores with better code only.** Do not weaken a target or remove a metric to pass. Record accepted values with `uphill --update` in the same commit.
- **Report compiler defects before working around them.** Reproduce the defect in a small file, and open an upstream issue. Link the issue beside the workaround.
- **Upgrade the compiler in its own commit.** `workspace.blood` pins the version. Blood has no backward compatibility yet, so review each upgrade alone.

## Git

- **Write conventional commit messages in lowercase.** Start with a type, such as `feat:` or `fix:`. Name what changed, and leave the reason for the body.
- **Commit and push directly to `main`.** Do not force push or amend a pushed commit. Correct a mistake with a new commit.
- **Each commit holds one complete change.** It passes the finish gate on its own. A reader understands it without the conversation that produced it.

## Layout

- **The headless core lives in `src/`.** It is the `sanguine` package. It has no host access.
- **The command line lives in `src/cli/`.** It is the `sanguine.cli` package. It reads input, calls the core, and writes output.
- **The quality metrics live in `.agents/uphill/`.** The folder holds the configuration, baselines, and generated rules. `packs/blood/` scores Blood source.

## Sources

- **Conventions come from two sibling projects.** They adapt `AGENTS.md` in wevm/ondine at `51ba8db`. They also adapt it in wevm/zyzz at `fdafe6c`.
- **Blood guidance comes from its own repository.** It adapts the guides and `docs/style.md` in anomalyco/blood at `bcc35df`. A compiler upgrade includes a review of them.
