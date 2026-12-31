# Agent Guidelines

## Project Principles

- **One Blood core draws every chart.** Sanguine turns data into charts for the web, Apple platforms, and the command line. Every host calls the same core. A chart then has the same layout everywhere.
- **The core never decides a color.** It turns data into marks that hold a part, series, datum, value, and geometry. A theme decides how each part looks.
- **One look comes with the product.** The core holds the default theme. A chart can hold an own theme as JSON, and every host then draws the same look. A look that needs code is an extension of one host, not a part of the format.
- **Hosts stay thin and hold no layout.** A host packs options, calls the core, and draws the marks. Layout logic in a host is a defect. It makes the hosts differ.
- **The core is pure and stateless.** It reads no files, environment, clock, or network. It keeps nothing between calls. Equal input has equal output.
- **Output is deterministic on every platform.** The same input produces the same bytes natively and in WebAssembly. Ties break by authored order, never by hash order or address.
- **Output is inert and safe to embed.** Escape every authored string. Emit no scripts, event handlers, or external references.
- **Performance claims need a reproducible measurement.** Compare equal work on the same machine. Record the command. Another run can then confirm the result.
- **Fix each gap in its owning module.** Extend the owner of the concept. A copy of its logic, or a patch around it, hides the defect.

## Research

- **Work like a top professional would.** Ask what a top professional in the field would do here that the request does not ask for. Name the specific methods, tools, and resources that they would use, and use them. Do this for each domain in the work.
- **Research prior art before the design.** Look up the top open source projects, libraries, resources, articles, and blog posts on the subject. Open each source, and state which choice it informs.
- **Learn the principles, then write anew.** Find the reasons behind an approach, and write new code from them. Do not copy the code, structure, or text of another project.
- **Check each claim at its source.** Read the code, the standard, or the paper at a named version. A summary or a memory of it is not evidence.
- **Record why the other options lost.** Describe the problem, the alternatives, and the reason for the choice. State what would change the decision.

## Blood Syntax

- **Write only what context cannot infer.** Use plain `let`, and omit semicolons, binder types, generic arguments, and numeric suffixes. Keep one type cue where a literal is ambiguous.
- **Use short variants where types are known.** Write `.Some(v)` and `.None` in values and patterns. For one case, prefer `if x is .Some(v)` over a `match`.
- **Patterns bind names and never compare.** `x is .Some(c)` binds a new `c`, even when `c` exists. Compare with an existing value through `==`.
- **Match every variant of an enum.** Do not add a `_` arm to a closed enum. The compiler then reports each match that a new variant breaks.
- **Prefer comprehensions over loops that push.** Write `[f(x) for x in xs if x.ok]` when the result is one list. Keep a loop when it has other effects.
- **Leave early instead of nesting blocks.** Use `let .Some(v) = x else { return }` for guards. The main path then stays at one indent.
- **Pass capturing closures straight to calls.** A closure that captures cannot be stored or returned. Store a `fn(A) -> B` value. It holds no captures.
- **Comments explain what code cannot show.** Use `//` for a reason and `///` for a contract that the signature omits. Blood has no block comments.

## Blood Ownership

- **Borrow first, move next, and clone last.** Prefer a view, then `move`, then `.to_owned()` or `.to_vec()`, and then `.clone()`. A clone needs a second owner.
- **Look up values without a clone.** `get_view` and `v[i]` borrow, and `Vec.get` and `Map.get` clone on a hit. Use the borrowing form in every loop.
- **Functions take slices for read-only input.** Accept `[T]`, `[u8]`, or `str`, not `Vec<T>` or `Bytes`. Callers then pass any storage without a copy.
- **Reuse buffers inside a hot path.** Clear a buffer with `.clear()`. This keeps its capacity. Reserve the capacity when the size is known.
- **Release each resource beside its creation.** Pair it with `defer` on the next line. Use `errdefer` for cleanup that only a failure needs.
- **Keep unsafe code at host boundaries.** Do not use `std.Unsafe` in the core. State the invariant beside each use that remains.

## Blood Errors

- **Signatures declare failures and host access.** List failures in `fails` and services in `needs`. Never encode either in a name, such as `read_async`.
- **Every failure has a named type.** Define a struct or an enum with the facts that a caller needs. Do not fail with a `str`.
- **Catch only failures that are expected.** Name each one, and let the rest propagate. A catch-all that drops a failure is a defect.
- **A trap is always a bug.** Check input before indexing, slicing, or narrowing. Report bad input as a typed failure instead.
- **Check numbers before converting between types.** An integer conversion wraps. Clamp the value first. A float conversion turns NaN into 0. Test for NaN first.
- **Ask for the narrowest host service.** Request `std.sys.Fs`, not `std.sys.Host`. Wire layers with `provide` only in `main` and in tests.
- **Every package lists its host capabilities.** Set `caps` in each `package.blood`. The core has `caps: []`. The compiler then rejects any host access.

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
- **Mark every item public or private.** Write `pub` on exports, and `priv` on other items and fields. A bare item is public today. It leaks by accident.
- **Each package holds a single concept.** Do not create `util`, `common`, `helpers`, or `misc`. Fold three or more `x_*` files into a folder named `x`.

## Blood Performance

- **Measure before changing code for speed.** Find the cost with `blood profile`. Compare old and new runs on one machine, with one change between them.
- **Append hot output to one buffer.** Use a `std.bytes.Bytes`, and push slices rather than single bytes. Do not join a list of strings.
- **One function formats every output number.** It uses fixed precision, no trailing zeros, and no negative zero. Output then stays equal across platforms.
- **Keep every layout pass near-linear in time.** Replace a repeated scan with a sorted span or an index. A scan inside a loop over data is a defect.
- **Test that hot paths allocate nothing.** Put `@budget` on a test wrapper. A budget on the hot function itself stops inlining.
- **Watch what each feature adds to WebAssembly.** A float inside string interpolation pulls in tables that cost kilobytes. Compare the module size before and after a change.
- **Pass each literal text as a slice.** A `str` argument takes 36 bytes of WebAssembly at each call, and a `[u8]` argument takes 8. `sanguine.text.fill` replaces a text with values in it, because the compiler writes 300 bytes for one.
- **Let the compiler compute each fixed value.** A `const` can call a function. The module then holds the result, and no code for it.

## Host Boundary

- **Export a small and flat interface.** Use `@export` with slices and integers only. Send structured input in one call, not one call for each mark.
- **The host owns and grows buffers.** An export returns the full length and writes what fits. The host then grows its buffer and calls again.
- **Generate wire constants from one source.** Blood, TypeScript, and Swift read the same layout. A generated file states its source and is never edited.
- **Discard a WebAssembly instance after a trap.** A trap leaves memory in an unknown state. Report a typed error, and start a new instance on the next call.
- **The WebAssembly module needs no imports.** It then starts synchronously in a browser and on a server. A new import needs a stated reason.
- **The small core stops at rare charts.** It draws the bytes of the whole core, or it traps. This trap is no bug. The host then loads the whole core, and that core draws the chart or states the mistake.

## TigerStyle

- **Functions fit within seventy lines each.** The limit includes the signature and comments. Split a long function by stage, and keep the control flow in the parent.
- **Lines fit within one hundred columns.** Indent Blood with 4 spaces and TypeScript with 2. Break a long line at an operator or an argument.
- **Assert what must always be true.** Check preconditions, postconditions, and invariants. Average two or more assertions per function.
- **Each assertion checks exactly one condition.** Write two assertions in place of one with `&&`. The failure then names the broken condition.
- **Everything that grows has a limit.** Set a bound for each loop, queue, and input. Report a reached limit as a typed error.
- **Use bounded loops instead of recursion.** A function does not call itself, directly or through others. A visible bound proves that the work ends.
- **Each runtime dependency must earn its place.** Measure its size and speed before adding it. Prefer a small module in this repository.
- **Numbers have explicit widths and units.** Use a sized type, such as `u32`. Put the unit in the name, such as `width_px`.

## Design

- **Apple's guidelines shape the default theme.** Read the Human Interface Guidelines on charts, color, typography, motion, and accessibility before visual work. Apply them on every host, not only on Apple platforms.
- **The data outranks everything around it.** Axes, gridlines, and labels stay thin and gray. Draw three or four gridlines, and place value labels on the trailing edge.
- **Lead with the answer, then details.** A title and one key number sit above the plot. Interaction adds detail, and never holds the only copy of a fact.
- **Color never carries meaning by itself.** Add a label, a shape, or a position. Separate touching areas with a gap.
- **Test each palette for color blindness.** Simulate the three common types in light and dark mode. Apple's blue and indigo almost match under one of them. The theme does not place them together.
- **Text meets the contrast minimum everywhere.** Text up to 17 points needs a ratio of 4.5 to 1. Check light, dark, and increased contrast.
- **Use system fonts and equal-width digits.** Each host draws with the font of its platform. Changing numbers then keep their width. Text is 11 points or larger.
- **Key numbers use the plain system font.** Size and weight set them apart from other text.
- **Titles stay quieter than the key number.** A title is regular and gray above a bold number. Without a number, the title takes the primary color.
- **Translucent material stays on floating parts.** A tooltip can blur what is behind it. Marks, axes, and cards stay solid, and the tooltip is solid when a reader reduces transparency.
- **The whole plot is one target.** A reader does not need to hit a thin bar or a small point. The nearest value responds to a pointer, a finger, or a key.
- **Review each look on small screens.** Look at real renders in light and dark, at phone and desktop widths. Compare hover, focus, empty, and loading states too.

## Animation

- **Every animation has a stated purpose.** It connects two states, shows a change, or confirms input. Remove an animation that only decorates the data.
- **Values change now, and positions follow.** Tooltip text shows the new value at once. The tooltip, rule, and points then glide to their place. Motion never delays a reading.
- **Nothing on screen jumps or restarts.** A new target continues from the current position and speed. Test this with quick changes in the middle of a motion.
- **Use springs that do not bounce.** Critically damped springs settle without overshoot. A mark then never shows a false value. Bounce is only for a flick that has momentum.
- **Keep frequent motion short and quiet.** A pointer move settles in about 0.2 seconds, and a key press in about 0.1. A data change settles in under 0.5 seconds. No motion blocks input.
- **Free scrubbing follows the pointer exactly.** Do not smooth a cursor that reads a continuous line. Smooth it only when it snaps between separate values.
- **Points travel along the drawn curve.** A point that moves between two values stays on its line. A straight path would show values that do not exist.
- **Marks keep their identity across updates.** Bars split, merge, and grow from their old shape. The axis moves with them. The scale stays readable during the change.
- **Reduced motion keeps fades, not movement.** Follow the setting of the reader on every host. Positions then change at once, and short fades remain.
- **Charts that keep moving can pause.** A live chart has a visible pause control. It also stops its work while it is off screen.
- **The theme owns every motion value.** Hosts read colors and response times from the theme. A number in the code of a host is a defect.
- **Judge motion by frames, not code.** Record positions for each frame, and check overshoot, settle time, and interruption. Then watch it at one fifth of the speed.
- **Read the design skills before animating.** Load `emil-design-eng` or `apple-design` from `.agents/skills/` first. This file wins where a skill differs.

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
- **Each test lives beside its module.** The name is `<module>.test.ts` or `.test.tsx`, and `<module>_tests.blood` in Blood. A suite about several modules lies beside the one that owns the promise. Its approved images and recorded data lie there too.
- **Tests and their tools stay apart.** A test file holds titles, steps, assertions, and small inputs. Servers, generators, page helpers, and comparisons live in `test/`. They assert nothing about the product.
- **One command runs every test file.** `bun run test` builds the artifacts and runs all tests. `bun run test chart` runs the files with that word in their path. `bun run test panel -u` approves new images.
- **Interaction tests run inside the browser.** A `.browser.test.tsx` file runs in Chromium, Firefox, and WebKit. A `.test.ts` file runs in Node. It opens a whole page through `test/browsers.ts` to check the network or HTML from a server.
- **Tests enter through a public door.** Use a public API, the command line, or a host. A test that calls a private function is a unit test.
- **End-to-end tests run the shipped artifact.** Run the built binary, the packed library in a real browser, or a view on a simulator. In a test, `@wevm/sanguine` is the packed library. `bun run test:source` reads the source for a quick look, and CI refuses it.
- **Integration tests connect every real module.** Send realistic input through the full path. Assert the result that a caller observes.
- **Simulation tests explore inputs from a seed.** Generate many charts, and check the invariants of each. A failure prints the seed that replays it.
- **Fuzz the shipped command with broken input.** Run `bun run test fuzz` after a change to a parser or the layout. `FUZZ_RUNS` and `FUZZ_SEED` set the search. Move a failing input from `dist/fuzz/` to the folder beside the test, such as `src/cli/draw.fuzz/`.
- **Recharts sets the reference for positions.** `src/layout.test.ts` draws its examples from the same data. Each mark lies within one pixel. A difference that stays has a stated reason.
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

- **These rules apply to all text.** They cover Markdown, comments, error messages, command output, commits, and pull requests. Code blocks and inline code are exempt.
- **Write in Simplified Technical English.** Follow the writing rules of ASD-STE100. Use common words, short sentences, and one meaning for each word.
- **Each sentence states only one fact.** Do not attach a second fact with a comma and `which`, `who`, `so`, or `since`. This attached fact is a non-restrictive clause. Write "Version 0.0.29. `workspace.blood` pins it."
- **Describe the code, not the reader.** Avoid second person outside interface copy. Describe behavior in technical terms, not by the experience that it produces.
- **Use precise verbs in simple tenses.** Write `returns`, `rejects`, or `emits` in place of a conversational verb. Avoid progressive and perfect forms.
- **Write sentences in the active voice.** Name what performs each action. Use the passive voice only when the agent is unknown or not important.
- **Choose one common word per thing.** Prefer the short word, and do not vary it for style. The terms here are core, host, mark, scene, theme, and part.
- **Keep every sentence and paragraph short.** An instruction has 20 words or fewer, and a description 25. A paragraph holds one topic in 50 words or fewer.
- **Put a condition before its instruction.** Write "If Clang is missing, install it first". One sentence holds one instruction.
- **Do not stack more than three nouns.** A preposition breaks a longer chain, and a technical name is exempt. Keep "the", "a", and "this". They show structure.
- **Punctuate with periods, commas, and colons.** Do not use semicolons, em dashes, or emoji. Split a long sentence in two.
- **State only what code cannot show.** Write invariants, reasons, and limits. Leave out a justification that the code already makes plain.
- **Numbers have a unit and a source.** Write "19,166 bytes, gzip level 9", and name the command. A bare number cannot be checked again.
- **Describe only behavior that exists today.** Mark a planned feature with a `> [!NOTE]` callout. Text that mixes plans with facts misleads.
- **Guidelines open with a short sentence.** The bold label is a sentence of six or seven words that states the rule. Two or three short sentences then explain it.

## Documentation

- **Update documents together with the code.** Change the README, contracts, and examples in the same commit as the behavior. Check each fact against the code.
- **Public exports document their full contract.** State the purpose, defaults, errors, and side effects. Leave the internal wiring to comments beside it.
- **Define each term before its use.** Explain it once, and link to it later. Assume knowledge of charts and of the host language, but not of Sanguine.
- **Pick the form that fits content.** Use bullets for lists, tables for comparisons, and numbered lists for steps. Use a diagram for a flow, with 12 nodes at most.
- **Headings are short and use Title Case.** Limit each to three words that name a topic. Do not write a question or a claim as a heading.
- **The README covers only the basics.** It shows what the project is, one example for each host, and how to install it. Longer guides live in the manual.

## Examples

- **Polish examples until nothing is extra.** An example is the most-read part of a document. Remove each line that does not teach its one idea.
- **Every example performs a real task.** Draw a chart that an application needs, with real names and data. Do not use `foo`, `x`, or `test`.
- **Every example runs exactly as written.** Include its imports, and run it before each release. Show its output as a chart, or in a comment.
- **Write single-use values where they go.** Pass data and options inline at the call. Name a value only when the example reads it twice.
- **Hosts show the same example alike.** Use the same task, order, and names in each language. State a difference only when the language forces it.
- **Open each code block with a comment.** One comment states the step. Add another only for a fact that the code cannot show. JSON is exempt.

## Workflow

- **Run the affected tests while editing.** `blood test` checks the code that the tests reach. It is fast enough to run after each change.
- **Pass the finish gate before each commit.** Run `blood check`, `blood lint`, and `blood test`. Then run `uphill --compare HEAD --compact` to find what became worse.
- **Answer every finding from the linter.** Fix warnings, and fix or justify advice. An `allow` entry in `blood-lint.json` needs a stated reason.
- **Format Blood manually until a formatter exists.** `blood fmt` is not available yet. The TigerStyle limits and the Uphill checks cover the basics.
- **Follow the generated rules from Uphill.** Read @.agents/uphill/rules.md before writing code. Run `uphill rules --write` after a change to a metric.
- **Raise scores with better code only.** Do not weaken a target or remove a metric to pass. Record accepted values with `uphill --update` in the same commit.
- **Report compiler defects before working around them.** Reproduce the defect in a small file, and open an upstream issue. Link the issue beside the workaround.
- **Upgrade the compiler in its own commit.** `workspace.blood` pins the version. `.blood-release` names the build of the wevm fork. Blood has no backward compatibility yet. Review each upgrade alone.

## Git

- **Write conventional commit messages in lowercase.** Start with a type, such as `feat:` or `fix:`. Name what changed, and leave the reason for the body.
- **Commit and push directly to `main`.** Do not force push or amend a pushed commit. Correct a mistake with a new commit.
- **Each commit holds one complete change.** It passes the finish gate on its own. A reader understands it without the conversation that produced it.

## Layout

- **The headless core lives in `src/`.** It is the `sanguine` package. It has no host access.
- **Charts without straight axes live in `src/round/`.** The namespace `sanguine.round` is a part of the core. It lays out circles, funnels, trees, and flows, and it uses the axes, labels, and paint of the core. The command line and the server hold both parts.
- **The command line lives in `src/cli/`.** It is the `sanguine.cli` package. It reads input, calls the core, and writes output. Commands use `incur`. `testing.blood` replaces its host services in a test, and no build contains this file.
- **The default theme lives in `src/preset.blood`.** `src/theme_file.blood` reads an own theme from JSON. The `sanguine.theme` namespace holds both, and it paints with them.
- **The theme rules live beside the theme.** `src/theme.test.ts` draws the default theme and `test/theme.json` in light and dark. It checks contrast, color blindness, and the size of the text. Only the tests have the second theme.
- **The approved images lie beside their tests.** `src/cli/draw.images/` holds the charts of the command line, and `panel.images/` holds the tooltips. `test/charts.json` lists the shared charts. Look at each new image before `-u` replaces an old one.
- **The tools for tests live in `test/`.** `browsers.ts` opens whole pages, and `browser/` serves the tests inside a page. `fuzz/`, `server/`, and `recharts/` hold generators, hosts, and recordings. `blood/` is the package `sanguine.testing`, and no build contains it.
- **Each test project has one CI job.** `vitest.config.ts` puts each file into `core`, `server`, `web`, `browser`, `typescript`, or `typescript-browser`. The job Web runs `web` and `browser`, and the job TypeScript runs the last two. `core` takes every file that no other project names.
- **One constant makes the core small.** `src/edition.blood` holds it. `bindings/ts/scripts/wasm.ts` sets it in a copy of the source, and builds `small.wasm` from that copy. Code for a rare option starts with `sanguine.edition.leave` or `is_rare`. `RARE_WORDS` in `src/page/contract.blood` tells a host which charts need the whole core.
- **The WebAssembly host lives in `src/abi/`.** It is the `sanguine.abi` package. It exports one function for charts with straight axes. `src/round/abi/` exports the same function for the others, so a page loads one of the files. `src/page/` writes the SVG, the HTML, and the scene for both. The style of the tooltip is part of it.
- **The chart server lives in `src/server/`.** It is the `sanguine.server` package. It owns the addresses, limits, and headers. `src/cli/serve.blood` is its native host, and `src/server/abi/` exports it for the handler in TypeScript.
- **The pixels live in `src/image/`.** It is the `sanguine.image` package. It paints the scene of a chart, and it writes PNG and WebP files. The command line, the server, and `src/image/abi/` hold it, and the core does not. `shapes.blood` reads the shapes of a host that places its charts itself. `scripts/generate_font.ts` copies the letters of Inter into `letters.blood`. `picture.test.ts` compares each shared chart with the drawing of Chromium.
- **The preview in a terminal lives in `src/cli/preview.blood`.** It finds what the terminal can show. `src/image/blocks.blood` draws the chart with letters and blocks for the other terminals.
- **The web package lives in `bindings/ts/`.** `bun run build` compiles the core and packs the library. `src/internal/abi.ts` and `server_abi.ts` come from `scripts/generate_abi.ts`. `small.wasm` holds the common charts, `sanguine.wasm` each chart with straight axes, and `round.wasm` the others. `image.wasm` holds the pixels and the letters, and only `@wevm/sanguine/image` loads it. The server has its own `.wasm` file, and browsers never load it.
- **A second implementation lives in `ts/`.** It draws charts with straight axes in TypeScript, without WebAssembly. Each part of a chart is a value that an app imports, and no module knows every part except `json.ts`. [Its guide](ts/AGENTS.md) states how to add a part. `test/sizes/` holds a size budget and the list of modules for each kind of chart.
- **The core is the oracle for `ts/`.** `ts/src/render.fuzz.test.ts` compares the SVG of both byte by byte. `test/parity/` holds the comparison and the search for a smaller chart. Each file in `test/parity/parts/` makes the random charts of one part. When the two differ, the wrong one changes, and the commit holds a test.
- **Numbers in `ts/` are equal in every engine.** The code uses `+`, `-`, `*`, `/`, `Math.sqrt`, and rounding in the order of the core. Powers of ten come from the parser of numbers. `**`, `Math.log10`, and `toLocaleString` differ between engines.
- **Rare parts of the client load on demand.** `src/internal/attach.ts` loads `explore.ts` for a chart with such a part. `explore.ts` starts `zoom.ts`, `sync.ts`, `events.ts`, `legend.ts`, and `reach.ts`. `spot.ts` and `round.ts` hold the charts that answer with one mark. The small client has a budget of 5,500 bytes, so a new part has a module of its own.
- **The code for motion moves the numbers of two pictures.** `redraw.ts` loads `animation.ts` when a chart moves. `names.ts` names the shapes, `match.ts` pairs them, `ways.ts` finds their ways, `ring.ts` keeps a pie closed, and `player.ts` runs the frames. The core draws the start and the end, and the last frame has its exact text.
- **The core draws each frame of a zoom.** `explorer.ts` moves the range, and `frame.ts` asks the core for a frame. `gestures.ts` turns pointers, wheels, and keys into ranges. `src/zoom.blood` cuts the axes, and `src/page/request.blood` describes the input of a frame. `bun test/frames.ts` measures these frames, and the ones of a data change.
- **The web package proves its own contents.** `scripts/package.test.ts` checks the packed files and the size budgets. `src/index.test.ts` compares the library with the command line. `src/index.fuzz.test.ts` draws random charts in each form. `src/react/` holds the tests for React.
- **The server tests live in `src/server/`.** `serve.test.ts` sends the same requests to the native server, and to both handlers in workerd, Node, and Bun. `reply.test.ts` checks the headers in browsers. `src/cli/serve.test.ts` checks slow clients.
- **The Recharts recordings live in `test/recharts/`.** `golden/` holds the recorded positions, `gestures/` the results of gestures, `motion/` the frames of motions, `hovers.json` the words of tooltips, and `events.json` the results of events. `README.md` states their source, counts the examples, and compares the features. `src/layout.test.ts` compares the positions. `src/paint.test.ts` compares the paint of 19 examples. `src/round/` holds the same two tests for 32 charts without straight axes.
- **Each package has its own release workflow.** Its tags start with its name, such as `cli@0.0.1-20261230044400`. Only the CLI takes the "latest" mark, because its install command reads it.
- **Every push to main releases the CLI.** `release-cli.yml` runs when Verify passes. The version is the one in `src/version.blood` and the time of the push. A manual run does the same without publishing.
- **The incur action builds each CLI release.** `release-cli.yml` calls `wevm/incur/release`. It builds the programs, the checksums, and the installer. It tests the Linux programs, and creates the release.
- **The quality metrics live in `.agents/uphill/`.** The folder holds the configuration, baselines, and generated rules. `packs/blood/` scores Blood source.
- **Vendored design skills live in `.agents/skills/`.** They are copies with their license. Update them from their source, and do not edit them here.

## Sources

- **Conventions come from four sibling projects.** General rules adapt `AGENTS.md` in wevm/ondine at `51ba8db` and wevm/zyzz at `fdafe6c`. Writing rules adapt wevm/zeptos at `67db6d3` and wevm/zembed at `eafbc1c`.
- **Blood guidance comes from its own repository.** It adapts the guides and `docs/style.md` in anomalyco/blood at `bcc35df`. A compiler upgrade includes a review of them.
- **Design rules come from published sources.** They adapt Apple's Human Interface Guidelines, read on 2026-12-30, and emilkowalski/skills at `3ee2f06`. Chart motion draws on benjitaylor/liveline at `0698995`.
