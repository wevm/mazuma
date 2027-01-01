# Agent Guidelines

## Project Principles

- **Two engines draw the same bytes.** The Blood core draws for the command line, the native server, and pictures. The engine in `ts/` draws for the web, and it is written in TypeScript. The core is the reference: the tests compare the two byte by byte.
- **A new feature goes into both engines.** One change holds the feature in Blood, in TypeScript, and in the comparison. A part that only one of them has is not complete.
- **The layout never decides a color.** It turns data into marks that hold a part, series, datum, value, and geometry. A theme decides how each part looks.
- **One look comes with the product.** Both engines hold the default theme. A chart can hold an own theme as JSON, and every host then draws the same look. A look that needs code is an extension of one host, not a part of the format.
- **Hosts stay thin and hold no layout.** A host packs options, calls its engine, and draws the marks. Layout logic in a host is a defect. It makes the hosts differ.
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
- **Pass each literal text as a slice.** A `str` argument takes 36 bytes of WebAssembly at each call, and a `[u8]` argument takes 8. `mazuma.text.fill` replaces a text with values in it, because the compiler writes 300 bytes for one.
- **Let the compiler compute each fixed value.** A `const` can call a function. The module then holds the result, and no code for it.

## Host Boundary

- **Export a small and flat interface.** Use `@export` with slices and integers only. Send structured input in one call, not one call for each mark.
- **The host owns and grows buffers.** An export returns the full length and writes what fits. The host then grows its buffer and calls again.
- **Keep the wire constants few and plain.** `src/host/contract.blood` and `src/image/contract.blood` hold them. A host repeats the numbers that it needs, and names the file. The tests of pictures and of the oracle fail when a copy is wrong.
- **Discard a WebAssembly instance after a trap.** A trap leaves memory in an unknown state. Report a typed error, and start a new instance on the next call.
- **The WebAssembly module needs no imports.** It then starts synchronously in a browser and on a server. A new import needs a stated reason.

## TigerStyle

- **Functions fit within seventy lines each.** The limit includes the signature and comments. Split a long function by stage, and keep the control flow in the parent.
- **Lines fit within one hundred columns.** Indent Blood with 4 spaces and TypeScript with 2. Break a long line at an operator or an argument. The formatter wraps TypeScript at 80 columns.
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

[The guide of `ts/`](ts/AGENTS.md) holds the rules of the chart engine.

### Compiler

- **Treat strict compiler settings as design constraints.** Keep `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, and `verbatimModuleSyntax` on. The checks for absent returns, overrides, and cases that fall through also stay on.
- **Every script and source is TypeScript.** Do not add `.js` files. Scripts run directly in Node or Bun, without a build.
- **Use only syntax that erases completely.** Keep `erasableSyntaxOnly` on. It refuses enums, namespaces with code, and parameter properties.

### Types

- **Prefer plain types over language extras.** Use `type`, not `interface`, and unions or `as const` objects, not enums. An `interface` is only for ambient declarations.
- **Data stays read-only unless code mutates.** Write `readonly T[]` and `readonly` properties. A property without `readonly` tells a reader that some code sets it.
- **Optional properties also accept `undefined` values.** Write `width?: number | undefined`. A caller can then pass on a value that is absent.
- **Name a type at its second use.** Write a shape in place until another module needs it. An early name adds a jump for the reader.
- **Shared types live beside their concept.** `Scale.ts` holds `Scale.Scale`. A file with the types of every module hides their owners.
- **Narrow each value before its use.** Use `!` only where the code above proves the value. Do not use `as` to silence an error.

### Inference

- **Inference flows from input to output.** Use `const` type parameters where a helper must keep literal types. Do not leak `any` through an option, a callback, or a result.
- **Let return types do the work.** Do not annotate a local variable when the compiler infers its type. State the return type of each exported function.
- **Check inference with a type test.** Write `expectTypeOf` in a `.test-d.ts` file beside the module. Add one with each change to a public generic type.

### Functions

- **Export functions as declarations, not constants.** Write `export function create(options: create.Options): Mark`. An arrow function is for a callback or for a returned function.
- **Public functions take one options object.** What the function works on comes first, and `options` comes last. Default it in the signature: `options: create.Options = {}`.
- **Internal functions may take plain arguments.** Three arguments are the usual limit. Use more when an options object makes the chart in the size budget larger.
- **Destructure in the body, not signature.** Write `const { inner = 0, label } = options` as the first line. A callback can destructure in place, because its types come from its caller.
- **Function types live beside their function.** Put them in a `declare namespace` with the name of the function, directly below it. Its members are `Options`, `ReturnType`, and `ErrorType`.
- **Prefer early returns over nested ternaries.** Use an immediately invoked function when a value needs three or more branches. A ternary with two short branches is fine.
- **Omit braces around a single statement.** This holds for `if`, `for`, and `while`. A body with a second line or a comment inside takes braces.

### Names

- **Case shows the kind of name.** A public module and its file use `PascalCase`, such as `Scale.ts`. Functions, variables, constants, and files in `internal/` use `camelCase`.
- **Verbs state the direction of work.** `create` makes a value from options, `from*` reads another form, and `to*` writes one. `is*` returns a boolean, and `assert*` throws.
- **Names stay short inside their module.** Write `Marks.bar`, not `Marks.createBar`. Write `options`, not `barOptions`.
- **Values take the name of their property.** The value for an option comes from a namespace with the name of this option. Write `Marks.bar` for `marks`, `Parts.motion` for `parts`, and `Curve.step` for `curve`. A reader types the option, and the editor then lists every choice.
- **A single value can live with its owner.** An option of an axis, a label, or a look with one value of ours has it in this namespace, under the name of the option. Write `title: Axis.title('Revenue')` and `place: Label.place({ position: 'inside_top' })`.
- **No module takes a global name.** Write `Words`, not `Text`, and `Marker`, not `Symbol`. An editor would otherwise offer the global of the browser first.

### Files

- **All TypeScript and JavaScript lives in `ts/`.** The package, its tests, the tests of the command line, and every script are there. The root has no `package.json`, no lock file, and no `node_modules`. The metrics in `.agents/uphill/packs/` are the exception, because Uphill runs them, and they need no package.
- **A public module is one namespace.** It holds the functions, types, constants, and errors of one concept. It has no default export.
- **The index only names the modules.** Each line is `export * as Scale from './Scale.js'`. A flat `export *` mixes the names of two concepts.
- **Each public module has a subpath.** `mazuma/Scale` and `Scale` from the index are the same module. A script writes `exports` in `package.json` from the files.
- **Marks and parts have one public name.** `Bar.ts` holds one mark, and `Marks.ts` gives it out as `Marks.bar` with its comment and its options. The index and the subpaths leave out `Bar`.
- **Imports state their file and purpose.** Include the `.js` extension, and use `import type` for types. Import public modules as namespaces, such as `import * as Scale`. A file of `internal/` can give single names.
- **Read a module from the top.** Public functions come first, private functions follow, and errors come last. A constant stands above its first use.

### Tree Shaking

- **Each thing has its own binding.** An object with every default is one value, and a bundler keeps all of it. Export single constants and functions instead.
- **Mark calls at module scope pure.** Write `/*#__PURE__*/` before each call that makes a constant. Use no static class field, because it stays in every bundle.
- **An option takes values, not flags.** `curve: Curve.step` brings its own code. `curve: 'step'` would bring the code of every curve.
- **Some bundlers keep a whole namespace.** esbuild 0.28 keeps every function of a module that comes through the index. It drops the unused ones after `import * as Marks from 'mazuma/Marks'`.
- **Measure each change to shared code.** A chart with bars, a tooltip, and keys has 5,120 bytes at most. Never shorten a public name to save bytes.

### Errors

- **Use classes only for typed errors.** Each error lives in the module that throws it. Its `name` includes the module, such as `ChartFile.FileError`.
- **Errors carry facts beside their message.** The constructor takes them as an object. The message names the wrong value and what the code expects.
- **Exported functions list their possible errors.** `create.ErrorType` is the union of what `create` throws. A caller sees it without a look at the code.

### Public Comments

- **Every public export has an example.** Its TSDoc comment has a summary, `@example`, each `@param`, and `@returns`. The example includes its import, and shows the result in a comment.
- **A private function needs no example.** The linter checks the exports alone. An export that only the package itself imports takes the tag `@internal` in place of an example.
- **Every option states its own default.** Write one sentence for each property, and then `@default`. A reader sees both in the editor.
- **Write the comment before the code.** A function that is hard to describe has the wrong shape. The comment changes in the same commit as the behavior.
- **Each file starts with its purpose.** Open it with `/** @module … */` in one sentence. The index holds the long description and the examples of each module.

### Module Tests

- **Group the tests by public function.** Each function has a `describe` block with its name. The titles inside it state behaviors.
- **Snapshot an error in the test.** Use `toThrowErrorMatchingInlineSnapshot` for a message. A reader then judges the text beside the input.
- **Assert whole values, not single fields.** Compare the full object after the removal of values that change between runs. A new field then never passes unseen.

### Format

- **Vite+ formats and lints the code.** `bun run check` corrects what it can, and CI runs `vp check` without a correction. The options in `ts/vite.config.ts` are the ones of wevm/ox.
- **Code and comments end at 80 columns.** The formatter wraps the code alone. Wrap each comment by hand, and keep a code span in one piece.
- **The linter has no private exceptions.** Fix a finding, or change the rule for every file with a reason. A comment that turns a rule off needs the reason beside it.

## Modules

- **Prefer pure functions over stateful instances.** Add a factory only for real state or shared dependencies. It returns a plain object, and its owner disposes of it.
- **Importing a module changes nothing else.** Do not register globals or hold mutable singletons. Bundlers can then drop unused code.
- **Abstract only after three real uses.** Prefer small duplication over flags and modes. A wrapper that only renames a function adds no value.
- **Every fact has only one home.** Keep each constant, schema, and default in one place. Derive or generate every other copy.
- **Internal code stays out of exports.** Keep helpers under `internal/`. Export one only when another module depends on it.
- **Order names alphabetically unless order matters.** Sort imports, exports, properties, and unordered lists. Keep the authored order of data, paint, and precedence.
- **Blank lines separate the logical steps.** Group a lookup with its guard, and separate the work that follows. Do not write section-divider comments.

## Testing

- **Test whole behaviors, and never units.** Write end-to-end, integration, and simulation tests only. Coverage is a hint, not a reason to test a helper.
- **Each test lives beside its module.** The name is `<module>.test.ts` or `.test.tsx`, and `<module>_tests.blood` in Blood. A suite about several modules lies beside the one that owns the promise. Its approved images and recorded data lie there too. A TypeScript test of a Blood module lies in `ts/test/blood/`, in the folder that the module has in `src/`.
- **Tests and their tools stay apart.** A test file holds titles, steps, assertions, and small inputs. Servers, generators, page helpers, and comparisons live in `ts/test/`, and the ones for Blood in `src/testing/`. They assert nothing about the product.
- **One command runs every TypeScript test.** `bun run test` in `ts/` packs the package and runs all tests. `bun run test draw` runs the files with that word in their path. `bun run test draw -u` approves new images. Run `bun run build:blood` first after a change in Blood. `blood test` runs the tests in Blood.
- **Interaction tests run inside the browser.** A `.browser.test.tsx` file runs in Chromium, Firefox, and WebKit. A `.test.ts` file runs in Node. It opens a whole page through `ts/test/browsers.ts` to check the network or HTML from a server.
- **Tests enter through a public door.** Use a public API, the command line, or a host. A test that calls a private function is a unit test.
- **End-to-end tests run the shipped artifact.** Run the built binary, the packed library in a real browser, or a view on a simulator. In a test, `mazuma` is the packed library. `MAZUMA_SOURCE=1 bun run test` reads the source for a quick look, and CI refuses it.
- **Integration tests connect every real module.** Send realistic input through the full path. Assert the result that a caller observes.
- **Simulation tests explore inputs from a seed.** Generate many charts, and check the invariants of each. A failure prints the seed that replays it.
- **CI checks the same random inputs.** Each test states its count and uses the seed 1, on every machine. A pass before a push is then a pass in CI.
- **Fuzz the shipped command with broken input.** Run `bun run test fuzz` after a change to a parser or the layout. `FUZZ_RUNS` and `FUZZ_SEED` set a longer search. Move a failing input from `ts/test/dist/fuzz/` to the folder beside the test, such as `ts/test/blood/cli/draw.fuzz/`.
- **Recharts sets the reference for positions.** `ts/src/recharts.test.ts` and `ts/test/blood/layout.test.ts` draw its examples from the same data. Each mark lies within one pixel. A difference that stays has a stated reason.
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
- **Define each term before its use.** Explain it once, and link to it later. Assume knowledge of charts and of the host language, but not of Mazuma.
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
- **Pass the finish gate before each commit.** Run `blood check`, `blood lint`, and `blood test`, and in `ts/` `bun run check` and `bun run check:types`. Then run `uphill --compare HEAD --compact` to find what became worse.
- **Answer every finding from the linter.** Fix warnings, and fix or justify advice. An `allow` entry in `blood-lint.json` needs a stated reason.
- **Format Blood manually until a formatter exists.** `blood fmt` is not available yet. The TigerStyle limits and the Uphill checks cover the basics.
- **Follow the generated rules from Uphill.** Read @.agents/uphill/rules.md before writing code. The guide in `ts/` names the rules for TypeScript. Run `uphill rules --write` after a change to a metric.
- **Raise scores with better code only.** Do not weaken a target or remove a metric to pass. Record accepted values with `uphill --update` in the same commit.
- **Report compiler defects before working around them.** Reproduce the defect in a small file, and open an upstream issue. Link the issue beside the workaround.
- **Upgrade the compiler in its own commit.** `workspace.blood` pins the version. `.blood-release` names the build of the wevm fork. Blood has no backward compatibility yet. Review each upgrade alone.

## Git

- **Write conventional commit messages in lowercase.** Start with a type, such as `feat:` or `fix:`. Name what changed, and leave the reason for the body.
- **Commit and push directly to `main`.** Do not force push or amend a pushed commit. Correct a mistake with a new commit.
- **Each commit holds one complete change.** It passes the finish gate on its own. A reader understands it without the conversation that produced it.

## Layout

- **The headless core lives in `src/`.** It is the `mazuma` package. It has no host access.
- **Charts without straight axes live in `src/round/`.** The namespace `mazuma.round` is a part of the core. It lays out circles, funnels, trees, and flows, and it uses the axes, labels, and paint of the core.
- **The command line lives in `src/cli/`.** It is the `mazuma.cli` package. It reads input, calls the core, and writes output. Commands use `incur`. `testing.blood` replaces its host services in a test, and no build contains this file.
- **The default theme lives in `src/preset.blood`.** `src/theme_file.blood` reads an own theme from JSON. The `mazuma.theme` namespace holds both, and it paints with them.
- **The theme rules have a test of their own.** `ts/test/blood/theme.test.ts` draws the default theme and `ts/test/theme.json` in light and dark. It checks contrast, color blindness, and the size of the text. Only the tests have the second theme.
- **The approved images lie beside their tests.** `ts/test/blood/cli/draw.images/` holds the charts of the command line, `ts/src/panel.look.images/` the tooltips, and `ts/src/recharts.paint.images/` the examples of Recharts. `ts/test/charts.json` lists the shared charts. Look at each new image before `-u` replaces an old one.
- **The tools for tests live in `ts/test/`.** `browsers.ts` opens whole pages, and `browser/` serves the tests inside a page. `package.ts` packs and installs the package. `fuzz/`, `server/`, and `recharts/` hold generators, hosts, and recordings. `dist/` holds what a run makes, and no commit has it.
- **The tools for tests in Blood live in `src/testing/`.** It is the package `mazuma.testing`. Only `test_deps` name it, so no build contains it.
- **Each test project has one CI job.** `ts/vite.config.ts` puts each file into `core`, `server`, `typescript`, or `typescript-browser`. The first two hold `ts/test/blood/`, and `server` also holds `ts/src/server/hosts.test.ts`. The job Browsers runs the last one.
- **The oracle lives in `src/abi/`.** It is the core as one WebAssembly library with one function, and only the tests load it. It returns a picture, the scene, or what a tooltip shows. `src/host/` is the package `mazuma.host`: it writes the JSON, the mistakes, and the buffers of the two WebAssembly libraries.
- **The chart server lives in `src/server/`.** It is the `mazuma.server` package. It owns the addresses, limits, and headers, and `src/cli/serve.blood` is its host. `ts/src/server/Handler.ts` has the same rules for a web application.
- **The pixels live in `src/image/`.** It is the `mazuma.image` package. It paints the scene of a chart, and it writes PNG and WebP files. The command line, the server, and `src/image/abi/` hold it, and the core does not. `shapes.blood` reads the shapes of a host that places its charts itself. `ts/scripts/generate_font.ts` copies the letters of Inter into `letters.blood`. `ts/test/blood/image/picture.test.ts` compares each shared chart with the drawing of Chromium.
- **The preview in a terminal lives in `src/cli/preview.blood`.** It finds what the terminal can show. `src/image/blocks.blood` draws the chart with letters and blocks for the other terminals.
- **The npm package lives in `ts/`.** It draws charts in TypeScript, without WebAssembly. Each part of a chart is a value that an app imports, and no module knows every part except `ChartFile.ts`. [Its guide](ts/AGENTS.md) states how to add a part. `ts/test/sizes/` holds a size budget and the list of modules for each kind of chart.
- **Zile builds the npm package.** `ts/package.json` names the source of each entry, and Zile writes the compiled files and the fields for npm. The keys above `[!start-pkg]` never reach npm. `bun run build` changes `package.json` in its place, so do not commit this change.
- **Two WebAssembly libraries come from Blood.** `bun run build:blood` in `ts/` builds the command line, the oracle, and `ts/src/image.wasm`. The last one holds the pixels and the letters, and only `mazuma/image` loads it.
- **The core is the oracle for `ts/`.** `ts/src/render.fuzz.test.ts` compares the SVG of both byte by byte. `ts/test/oracle.ts` calls the core. `ts/test/parity/` holds the comparison and the search for a smaller chart. Each file in `ts/test/parity/parts/` makes the random charts of one part. When the two differ, the wrong one changes, and the commit holds a test.
- **Numbers in `ts/` are equal in every engine.** The code uses `+`, `-`, `*`, `/`, `Math.sqrt`, and rounding in the order of the core. Powers of ten come from the parser of numbers. `**`, `Math.log10`, and `toLocaleString` differ between engines.
- **The npm package proves its own contents.** `ts/test/package.test.ts` checks the packed files, their types, and the size budgets.
- **The server tests live in `ts/test/blood/server/`.** `serve.test.ts` sends the same requests to the native server, and to the handler in workerd, Node, and Bun. `reply.test.ts` checks the headers in browsers. `ts/test/blood/cli/serve.test.ts` checks slow clients.
- **The Recharts recordings live in `ts/test/recharts/`.** `golden/` holds the recorded positions, `gestures/` the results of gestures, `motion/` the frames of motions, `hovers.json` the words of tooltips, and `events.json` the results of events. `README.md` states their source, counts the examples, and compares the features. It also names the test of each recording.
- **One workflow releases every package.** `release.yml` runs when Verify passes on main. A manual run builds and tests the same files, and it publishes nothing.
- **Each package has a job of its own.** The job `version` reads `src/version.blood` and the time of the push, and all tags of one push have this number. A package that fails stops no other one. A new package needs one more job.
- **The tags start with the package.** An example is `cli@0.0.1-20261230044400`. Only the CLI takes the "latest" mark, because its install command reads it.
- **The incur action builds the CLI.** The job `cli` calls `wevm/incur/release`. It builds the programs, the checksums, and the installer. It tests the Linux programs, and creates the release.
- **npm trusts the workflow by its name.** The job `npm-pack` builds the package, and the job `npm` publishes this file without running code of the project. Before a new name for `release.yml`, change the setting on npm.
- **The quality metrics live in `.agents/uphill/`.** The folder holds the configuration, baselines, and generated rules. `packs/blood/` scores Blood source.
- **The TypeScript metrics live in `ts/.agents/uphill/`.** The TypeScript pack reads `package.json` and `tsconfig.json` from its own folder. Run `uphill` in `ts/` for its scores.
- **Vendored design skills live in `.agents/skills/`.** They are copies with their license. Update them from their source, and do not edit them here.

## Sources

- **Conventions come from four sibling projects.** General rules adapt `AGENTS.md` in wevm/ondine at `51ba8db` and wevm/zyzz at `fdafe6c`. Writing rules adapt wevm/zeptos at `67db6d3` and wevm/zembed at `eafbc1c`.
- **TypeScript rules come from wevm/ox.** They adapt its `AGENTS.md` and its code at `67f62c8`. Where the two differ, the code decided.
- **Blood guidance comes from its own repository.** It adapts the guides and `docs/style.md` in anomalyco/blood at `bcc35df`. A compiler upgrade includes a review of them.
- **Design rules come from published sources.** They adapt Apple's Human Interface Guidelines, read on 2026-12-30, and emilkowalski/skills at `3ee2f06`. Chart motion draws on benjitaylor/liveline at `0698995`.
