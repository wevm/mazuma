# Guide for the TypeScript Charts

Follow the [Uphill rules](.agents/uphill/rules.md), which `uphill rules --write` rewrites from each metric's description: @.agents/uphill/rules.md

The rules of the [repository](../AGENTS.md) hold here too. This guide states how to add a part, how to compare it with the core, and which files it needs.

## Shape of the Code

- **A chart passes through three functions.** `internal/layout.ts` calls each mark with the scene. It fits the scales, and then it calls the frame. Last, it draws.
- **A mark reads first and draws later.** It adds its values to `scene.sources`, and it returns a function. This function runs when the axes have their pixels, and it adds shapes to `scene.shapes`.
- **Two frames place the axes.** `internal/upright.ts` is small, and every chart has it. `internal/frame.ts` holds each option, and `axes`, `level`, or `theme` bring it.
- **The types share one file.** They name each other, so `internal/types.ts` holds them. `chart.ts` holds the types that an app writes.
- **The usual chart pays for no other part.** A shared module has a hook, such as `track.ends` or `options.look?.bars`. A rare part sets the hook, and it brings the code.

## A New Part

A part needs new files, and one line in two or three lists. Two engineers then never edit one function.

1. Write the part, such as `src/marks/dot.ts`. Start with `/** @module … */`.
2. Export it with one line in `src/index.ts`.
3. Write `src/json/dot.ts` with a `Registration`, and add its name to `parts` in `src/json.ts`.
4. Write `test/parity/parts/dots.ts`. It exports `part` with a generator and with the names of the shared charts in `test/charts.json` that it draws.
5. Write `test/sizes/dots.ts`. It exports `cases` with a budget and with the modules of each bundle.
6. Write `src/marks/dot.browser.test.ts` when the part answers a reader. The random charts test the picture.
7. Add one row to the table of parts in `README.md`.
8. Add one line to `src/react/marks.ts` or to `src/react/parts.ts`, and export the component in `src/react.tsx`.

`src/marks/rule.ts`, `src/json/rule.ts`, and `test/parity/parts/rules.ts` are an example of steps 1 to 4. The tests find the files of steps 4 and 5 by their folder.

If a part needs a new hook in a shared module, add the hook alone in a commit of its own. Measure the chart with bars, a tooltip, and keys before and after. Its limit is 5,120 bytes.

## Extension Points

The types are in `src/internal/types.ts`, unless the table names a file. Each proof uses the public types alone, or it is a part of the library.

| Extension | Contract | Proof |
|---|---|---|
| A mark | `Mark` in `chart.ts`: `(scene) => () => void`. `internal/entries.ts` reads fields and series | `marks/rule.ts`, `marks/area.ts` |
| Items on two axes | `read` in `internal/spots.ts` finds the places of a mark, and `internal/items.ts` adds series, colors, and values. A mark without a value for each position stays out of `scene.sources` until the end of the drawing | `marks/dot.ts`, `marks/cell.ts`, `marks/rule.ts` |
| A scale | `Scale`: `fit` sets `lo`, `hi`, and `labels` of a track. A scale that bends its values also sets `bend`. Every other number stays in the units of the data | `extend.test.ts`, compared with the core |
| A curve | `Curve` in `curve.ts` returns the path of one run. `ends` names the ends of its parts, when they are not the points | `curves/basis.ts` |
| A direction | A function that takes the place of `axes`, with `isLevel` or with an own frame | `level.ts` |
| A paint | `Look` draws the shapes of a mark. `addServer` in `internal/defs.ts` adds a gradient or a pattern, and returns the `fill` | `look.ts`, `pattern.ts` |
| A label | `Label` in `label.ts`: `(scene, source, preset) => (entries) => void`. The first call reserves space, and the second one writes to `scene.texts`. Bars call it once, and a line calls it for the entries of each series. `preset` is the place on a mark without a direction | `label.ts`, `extend.test.ts` |
| The place of words | `Place` in `label.ts`: `write` adds the words, and `isFixed` keeps them where they are | `place.ts` |
| Labels of an axis | `Labels` and `Title` state their space, and then they draw | `labels.ts`, `axis_title.ts` |
| Charts without straight axes | A mark sets `scene.frame`, or an app passes `axes: { frame }`. The frame sets `scene.plot`, and returns the function that draws the card. `internal/round.ts` has the frame of every round mark. A mark with straight axes sets `scene.frame ??= upright` | `marks/funnel.ts`, `extend.test.ts` |
| A legend | `Legend`: the first call reserves space, and the second one draws | `legend.ts`, `named.ts` |
| A tooltip | `Part` in `chart.ts`: `(stage) => (() => void) \| void`. It sets `stage.positions` and `stage.select`. The returned function runs after each drawing | `tooltip.ts`, `panel.ts`, `extend.browser.test.ts` |
| A pointer in two directions | `scene.find` returns the place in `stage.positions` below a point | `internal/round.ts` |
| How a panel answers | `Mode` in `panel.ts`: it lists the stops, finds one for a pointer, and places the panel. A chart without straight axes sets `scene.round` | `shared.ts`, `single.ts`, `around.ts` |
| Events and links | A part that wraps `stage.select` of the part before it, and passes every argument on | `cursor.ts`, `events.ts`, `linked.ts` |
| A range that other charts follow | A part calls `stage.zoomed(visible)` after each change of its reader, and `stage.zoom(range, isMoving)` moves it. `linked.ts` wraps the first one, and it reads `scene.zoom.axes` | `linked.browser.test.ts` |
| Another chart in place of each new one | A part that wraps `stage.draw`. A wrapped `stage.destroy` removes the listeners outside the element | `extend.browser.test.ts` |
| Motion | `name` and `open` in `internal/identity.ts` name each shape. A part keeps the shapes of the last drawing, and pairs them. A mark sets `entry.shape`, or the last item of the `Shape`, so that a shape follows its value | `motion.ts`, `extend.browser.test.ts` |
| Motion without straight axes | `turn.ts` names each shape with `open`, and `find` returns the ways. `Round.show` gives a shape its value, and `entry.slice` holds the angles. `Round.claim` gives the words of a value the same entry, so that they turn with it. `write` of a `Form` puts numbers that are no attributes on the page | `turn.browser.test.ts` |
| Zoom | `Control` in `explore.ts`: `(explorer) => (() => void) \| void`. It calls `move` of `internal/explorer.ts`, and `internal/spans.ts` computes the ranges. `scene.zoom` holds the ranges, and `stage.zoom` moves them | `wheel.ts`, `brush.ts` |
| A range of an axis | `internal/cut.ts` changes the axes before the frame places them. It sets `track.cut` for bars, `track.whole` for the space of the labels, and `scene.trim` for lines | `zoom.ts`, `extend.browser.test.ts` |
| A mark around another one | `each` in `internal/drawn.ts` runs a function for each shape of a mark, and replaces it | `styled.ts`, `shaped.ts` |
| A picture from a server | `isDrawn` of the stage states that the page shows the picture already. Then no part moves it at the start | `hydrate.ts` |
| A child of `<Chart>` | `asMark` and `asPart` in `react/children.ts` make a component from a function. `layer` draws on top of the chart | `react/shaped.tsx` |
| A picture as pixels | `image.ts` sends the shapes to `src/image/shapes.blood`. It knows `circle`, `line`, `path`, `rect`, `svg`, `text`, and the two paints in `defs` | `image.test.ts` |
| A key of a chart file | `Registration` in `json/registry.ts`: `marks`, `scales`, or keys of the chart. `file` reads a whole file in another way | `json/rule.ts`, `json/time.ts`, `json/legend.ts` |

These rules hold for each of them.

- **Elements of a part precede the picture.** The picture is the last child of `stage.root`. A new drawing replaces it, and the other elements stay.
- **An entry with a shape is one element.** `entry.shape` is the place of its shape from 1, because the title is the first child of the picture. `entry.box` is its place in pixels, also for a point of a line.
- **A paint server is a shape too.** Its element is `defs`. Its name comes from its content, so two charts on one page can share it.
- **A shape names its values.** `entry.shape` is the shape of one value. A line, a point, and a label have their entries as the fifth item of the shape. A panel, the events, and the legend read them.
- **The core writes what a panel shows, too.** `panel.test.ts` compares the positions, the words, and the signs with the JSON from the core. `test/parity/stops.ts` holds the comparison.
- **`runLate(scene, step)` runs after every mark.** Labels use it to leave out the ones that cover each other.
- **The theme has a size for every part.** `Sizes` holds the numbers of `docs/theme.md`, also for cells, tooltips, and motion. A part holds the default of each size that it reads.

## Numbers

- **Keep the order of the core.** `a * b / c` and `a * (b / c)` can differ in the last bit, and a pixel can then differ in its last digit. Follow the source in Blood step by step.
- **Use operations that are exact by the standard.** These are `+`, `-`, `*`, `/`, `Math.sqrt`, `Math.floor`, `Math.ceil`, and `Math.round` of a positive number. Engines disagree about `**`, `Math.exp`, `Math.log`, `Math.log10`, and `toLocaleString`.
- **`Numbers.power` returns a power of ten.** The parser of numbers makes it, so each engine has the same double.
- **`raise` in `internal/bent.ts` computes other powers.** It multiplies square roots, and the core has the same function. `log10` in `scales/log.ts` has the steps of the standard library of Blood.
- **`Math.sin` and `Math.cos` take degrees times π, divided by 180.** They can differ in the last bit, and the rounding to two decimals hides it, unless a pixel lies in the middle of two results. Only a multiple of 30 degrees makes such pixels. There, the exact value is 0.08 units of the last place or more away from the middle of two doubles. Each engine with an error below 0.58 units then returns the same double. `render.browser.test.ts` compares turned labels and round charts with the core in three engines.
- **A decision never depends on the last bit.** A sum of angles can pass 360 or a multiple of 60 by one bit. `internal/circle.ts` has a small tolerance at each of these places, and the core has the same one.
- **Every number of the output passes `internal/numbers.ts`.** `px` rounds half away from zero, and `toFixed` does not.

## The Oracle

The core in Blood draws each random chart, and so does this package. Both texts must have the same bytes. `test/oracle.ts` calls the core. Every command of this guide runs in `ts/`.

The tests import `@wevm/sanguine`, and this name means the packed package. Zile compiles it and npm packs it at the start of each run, so a test never reads an old build.

```sh
# Build the command line and the core for the tests. Repeat this after a change in Blood.
bun run build:blood

# Draw 20,000 random charts of each part. A new seed finds new charts.
FUZZ_RUNS=20000 FUZZ_SEED=7 bun run test --project typescript fuzz

# Draw them in Chromium, Firefox, and WebKit.
bun run test --project typescript-browser render
```

A change of the code alone keeps every picture and every message. `test/compare.ts` compares two builds of the package.

```sh
# Keep the build before the change, and compare the new one with it.
bun test/compare.ts keep /tmp/before
bun test/compare.ts /tmp/before
```

A test title names the part, so `-t "charts of rules"` runs one generator. A generator takes its random numbers from `random` alone. The seed and the number of the run then repeat each chart.

## A Failure

1. Read the message. It holds the seed, the first line that differs, and the smallest chart that still differs. `test/parity/shrink.ts` finds this chart, and `test/dist/fuzz/` holds it as a file.
2. Draw the file with the core: `../dist/sanguine draw chart.json`.
3. Find the owner of the difference in `../src/*.blood`, and compare it with the module here.
4. Decide which one is wrong. [The chart format](../docs/chart.md) states what a chart means.
5. Move the file to `src/render.fuzz/` with a name that states the behavior. The test draws every file of this folder.

A chart that the core refuses as too small has no comparison. `refused` in `test/parity/oracle.ts` lists these messages. Do not add a message for another reason.

## A Mistake of the Core

The core can be wrong. An example is a stack that took the last of two rows.

1. Reproduce the mistake with a test in `../src/cli/draw_tests.blood`, and watch it fail.
2. Correct the core in a commit of its own, with this test. Describe the behavior of the core alone.
3. Build the core again: `bun run build:blood`.
4. If the picture of a shared chart can change, run `test/blood/cli/draw.test.ts` and `src/panel.test.ts` once. Look at each new image before you approve it.
5. Keep the right behavior here. Never copy a mistake to make the bytes equal.

## Sizes

`bun run test package` prints each chart that is over its budget. Compare a change with the size before it, because gzip makes the cost of one line hard to guess. [The rules for tree shaking](../AGENTS.md#tree-shaking) come first, and these habits then keep the code small.

- **Hold one list, and pass it on.** A second pass over the data is often shorter than a second list.
- **Repeat a phrase that the bundle already has.** gzip then writes a short reference.
- **Keep plain arguments in shared modules.** An options object in `internal/text.ts`, `internal/header.ts`, `internal/upright.ts`, and `internal/entries.ts` adds 119 bytes to the chart with bars.
