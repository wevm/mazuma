# Recharts Geometry

`golden/` holds the position of each bar, line, area, dot, and reference mark in the examples of Recharts.

The source is version 3.11.3 of the `recharts` package, with the example files of recharts/recharts at `42fa457`. Chromium drew each example at 900 by 900 pixels without motion, and a script read the positions from the chart. The recording took place on 2026-12-30.

`convert.ts` turns a recording into a chart file with the same data, plot, and axis ranges. `src/layout.test.ts` then pairs each recorded shape with a shape of the drawn SVG. Two shapes match when every coordinate lies within 1 pixel.

The comparison covers positions. It does not cover labels, axis text, colors, error bars, or shapes that an example draws with its own code.

`src/paint.images/` holds a picture of the marks in 19 examples about paint. The same version of Recharts drew them in Chromium. The recording hid the text, the axes, the gridlines, the legend, and the tooltip. A pointer was at the middle of `CompareTwoLines`, and on the first name in the legend of `DynamicZIndexLineChart`.

`repaint.ts` adds the paint of each example to its converted chart. `src/paint.test.ts` then compares the pictures. A painted pixel needs a pixel of the same color within 1 pixel in the other picture. An example matches when 0.5% of its painted pixels or fewer have none.

The pictures cover colors, gradients, patterns, dashes, layers, and custom shapes. They do not cover labels, the look of a legend, the content of a tooltip, or motion.

## Round Charts

`round/` holds the shapes, the labels, and the reactions of 31 examples with pies, radars, rings, funnels, trees, and flows. The version, the source, the browser, and the date are the same.

A script pointed at the middle of each shape and kept the text of the tooltip. It also pressed keys, and it clicked in three examples.

`round_charts.ts` turns a recording into a chart file. Three tests read it.

- `src/round/layout.test.ts` pairs the outlines. Two outlines match when each point of one lies within 1 pixel of the other. It also compares the place of each label with the same words, and the marks of a treemap after a click.
- `src/round/paint.test.ts` compares `paint.images/` with the same limits as above. Pictures with `__active` in their name show a chart after a click or below a pointer.
- `bindings/ts/src/internal/round.browser.test.ts` points at the same places, presses the same keys, and clicks. It compares the values.

These parts have another look or another place, so no test compares them.

- The line to a label. Sanguine draws it only when a label moves.
- Text on a curve. Sanguine writes the numbers of rings on a straight line.
- The names in trees. Their default place differs.
- The rectangle behind a whole tree. Its picture leaves it out.
- The needle. The test compares its tip.
- The label of `LabelFunnelPositions` with a place in pixels. The format has no such place.
- The first stop of the keys in a pie with two rings and in a funnel. Sanguine reaches each shape.

## Gestures

`gestures/` holds the state of five examples after each of 140 steps. The version, the source, the browser, and the date are the same.

A script moved a real mouse in Chromium. It pointed at places in the plot and dragged across the plot. It also dragged the brush and pressed keys on the handles. Most of the drags have random lengths.

After each step, the script read the page. It kept the visible rows, the ends of the axes, the place of each mark, and the text of the tooltip.

`gestures.ts` draws the same examples and repeats the steps in Chromium, Firefox, and WebKit. `bindings/ts/src/internal/explore.browser.test.ts` compares the results. The rows, the ends of the axes, and the values of the tooltip are equal. Each mark lies within 1 pixel.

These parts come from the test and not from the library.

- The round end of a value axis. For a largest value of 275, Recharts ends at 280 and Sanguine at 300. The page of the test sets `domain` with the rule of Recharts. An application can do the same.
- The domains of `HighlightAndZoomLineChart`. The code of the example also computes them.
- The margins. The width of the labels decides them in Recharts.

These parts have no comparison.

- A wheel and two fingers. Version 3.11.3 has no such gesture. The examples name a component for them, and the package does not export it.
- The height and the colors of the brush, and the area of a drag.
- A drag that goes past the end of the brush and comes back. Sanguine keeps the distance between the pointer and the handle, and Recharts moves the handle at once.
- The tooltip of a chart whose handle has the focus. Recharts keeps an old position there, so the recording takes the focus away after each step.

## Motion

`motion/` holds the frames of nine examples that move. One example has two styles, and another one has three, so the folder has twelve files. The version, the source, the browser, and the date are the same.

A script replaced the clock of the page. It then stopped each motion at eleven moments, from the start to the end, and read the shapes. In one example the page scrolls in place of the time, and the script stopped at 13 places.

`moves.ts` draws the same charts with the duration and the easing of each example. A function of the mark replaces a motion that the example writes by itself.

`bindings/ts/src/internal/animation.browser.test.tsx` moves the clock to the same moments in Chromium, Firefox, and WebKit. Each shape lies within 1 pixel in each frame, and its opacity within 0.02.

These parts differ.

- A line that enters. Recharts shows a growing part of its length, and Sanguine a growing part of its axis. The test compares the two shares.
- A curved line between two rows. Recharts makes a new curve for each frame, and Sanguine moves the old one. The two lines have the same rows. Between the rows they lie up to 1.8 pixels apart in the middle of a motion.
- A bar that becomes narrow again in `AnimatedBarWidth`. Recharts makes it narrow at once. The bar of the test has a transition for both ways.
- The time of `ScrollAnimateBarChart`. Recharts starts it with the first scroll, so its bars stay 2 pixels short at the end. The clock of the test does the same.

## Tooltips

`hovers.json` holds the words of the tooltip in 83 examples. It has up to 7 places in each chart with straight axes, and 6 places in one radar. In a scatter chart, the pointer is also on three dots.

`hovers.ts` compares the values. `bindings/ts/src/internal/target.browser.test.ts` points at the same places in the three browsers. The values are equal in all examples but two.

- `MultiXAxisExample` has one x axis for each line. The tooltip of Recharts shows the row of each line, and the one of Sanguine shows the values of one axis.
- `ScatterChartPerformance` has two dots that overlap at one of 12 places. Recharts takes the top one, and Sanguine takes the nearest one.

An example with its own tooltip has other words, so the test compares the row. The recorded third value of a scatter chart is not a part of the test, because the converted chart has a diameter in its place.

## Examples

Recharts has 135 named examples: 112 in its gallery, and 23 on its reference pages. An example counts when each mark lies within 1 pixel, for the same plot and the same ranges.

An example that a reader can use counts when the same hover, click, drag, or key also has the same result.

**114 of the 135 examples count.** Sanguine draws all 135. The table has the 21 others.

| Example | Reason |
|---|---|
| `ReferenceLinePositionExample` | Two rules lie in the middle of a name, and not at the start or the end of its band |
| `BoxPlotExample`, `ErrorBarExample` | No test compares the error bars |
| `MultiXAxisExample`, `ScatterChartPerformance` | The tooltip differs, as above |
| `LegendEffectOpacity`, `DynamicZIndexLineChart`, `MixBarChart` | The names in the legend respond to a pointer or a click. The legend of Sanguine does not respond |
| `BarChartWithCustomizedEvent` | No test compares the click on a bar |
| `AreaChartWithCustomEvents`, `PreventRightClickExample` | A mark has events for a mouse, a finger, and the context menu. A chart of Sanguine has a hover and a click. An application listens to the element for the others |
| `TargetPriceChart` | No test compares the label that follows the pointer |
| `LabelFunnelPositions` | One label has a place in pixels, and the format has no such place |
| `TwoLevelPieChart`, `FunnelChartExample` | The keys differ. Sanguine reaches each ring and each stage |
| `LabelCartesianPositions`, `SymbolsTypes`, `ShadowDomExample` | There is no recording. The first one shows labels alone, and the second one symbols alone |
| `CrosshairExample`, `DataSnapExample`, `AxisTicksSnapExample` | There is no recording. They read the scales from code |

The count leaves out these parts, because they belong to all charts and not to one example.

- The arrow keys in charts with straight axes. No test compares them.
- The look of the active mark, the tooltip, and the legend. The themes of the two libraries differ.

## Features

This list compares the exports and the public props of Recharts 3.11.3 with Sanguine. A name in the second column is a key of a [chart file](../../docs/chart.md), an export, or a prop of the [web package](../../bindings/ts/README.md).

### Equal Features

| Recharts | Sanguine |
|---|---|
| `LineChart`, `AreaChart`, `BarChart`, `ComposedChart`, `ScatterChart` with their marks | `line`, `area`, `bar`, and `dot` in one chart |
| `PieChart`, `RadarChart`, `RadialBarChart` | `arc`, and `area` or `bar` with `coordinates` |
| `FunnelChart`, `Treemap`, `SunburstChart`, `Sankey` | `funnel`, `tree`, `flow` |
| `layout="vertical"` | The axis with the names decides |
| `stackId`, `BarStack`, `stackOffset` with `expand`, `sign`, `silhouette`, and `wiggle` | `stack`, `offset` with `percent`, `sign`, `center`, and `wiggle` |
| A `dataKey` with two values, `baseValue` | `y1` with `y2`, or `x1` with `x2` |
| `type` of a line: linear, natural, monotone, step, basis, bump, cardinal | `curve` |
| `connectNulls`, `dot`, `strokeDasharray` | `connect`, `points`, `dash` |
| `barSize`, `maxBarSize`, `barGap`, `barCategoryGap`, `minPointSize`, `background`, `radius` | `size`, `width`, `gap`, `min_length`, `background`, `radius` |
| `Cell`, `shape` of a mark | The functions `style` and `shape` |
| `Symbols`, `ZAxis` | `symbol`, `size` with `size_range` |
| `ErrorBar` | `rule` with two ends and a `cap` |
| `ReferenceLine`, `ReferenceArea`, `ReferenceDot` | `rule`, `rule` or `cell` with two ends, and `dot` |
| `Label`, `LabelList`, `Text` | `label`, `text` |
| `XAxis`, `YAxis`: `type`, `scale` with linear, log, pow, and time, `domain`, `ticks`, `tickCount`, `reversed`, `hide`, `mirror`, `orientation`, `padding`, `angle`, `interval`, `minTickGap`, `label` | `type`, `domain`, `ticks`, `reverse`, `hidden`, `inside`, `side`, `padding`, `rotate`, `labels`, `min_gap`, `title` |
| More than one axis, such as `yAxisId` | `axis` with a name, such as `y2` |
| `CartesianGrid`, `PolarGrid` | `grid` |
| `Tooltip`: `shared`, `cursor`, `defaultIndex` | `tooltip` with `mode`, `cursor`, and `active` |
| `Brush`: `startIndex`, `endIndex`, `onChange`, `onDragEnd` | `zoom` with `brush` and `range`, and `onZoom` |
| `syncId`, `syncMethod` with index and value | `sync` with `match` |
| `ResponsiveContainer`, `responsive` | A chart without `width` follows its element |
| `accessibilityLayer` | On in each chart |
| `ZIndexLayer`, `zIndex` | `layer` |
| `RechartsThemeProvider`, the themes, gradients, and patterns | `theme`, `gradient`, `pattern` |
| `isAnimationActive`, `animationBegin`, `animationDuration`, `animationEasing`, `animateNewValues` | `motion` with `delay`, `enter`, `update`, and `curve` |
| `onAnimationStart`, `onAnimationEnd` | `onMotion` |
| `matchByDataKey`, `animationInterpolateFn`, `AnimationControllerProvider` | `motion.key`, the function `motion` of a mark, `motion.clock` |
| `useActiveTooltipLabel`, `useActiveTooltipDataPoints`, `useActiveTooltipCoordinate`, `useIsTooltipActive` | `useActive` |
| `useXAxisScale`, `useYAxisScale`, their inverse, and the ticks | `useScale` with `px`, `invert`, and `ticks` |
| `usePlotArea`, `useOffset` | `usePlot` |

### Different on Purpose

| Recharts | Sanguine | Reason |
|---|---|---|
| A component for each part | One object, or a component for each mark | The command line and the server read the same chart |
| Functions for labels and ticks, such as `tickFormatter` and `formatter` | A pattern in `format`, or a template | A chart file cannot hold a function |
| `tick`, `tickLine`, `axisLine`, `activeDot`, `activeBar` | The theme decides | A chart has one look on every host |
| `content` of a `Tooltip` | An element that reads `useActive` | The tooltip of a chart needs no React |
| A mark responds to a pointer on it | The nearest value responds | A thin bar is hard to hit |
| Rows without a key match by their index | They match by the base axis | A new first row would move each bar to the value of its neighbor |
| A motion of 1.5 seconds with an easing | A spring of less than 0.5 seconds | The guidelines of Apple ask for short motion |
| A motion with an easing starts again from rest | It keeps its speed | A change of direction has no stop |

### Missing Features

- Events of the legend, and its own content, symbols, and order.
- Events of one mark, a double click, a context menu, and touch events. The element of the chart receives them.
- A tooltip that opens on a click. A fixed place, a portal, and an order of its items.
- A time, a curve, and a delay for one mark. `motion` counts for the chart.
- Two easings that Recharts takes: `spring(…)` with its own numbers, and an easing function.
- `CSSTransitionAnimation`, `matchAppend`, and a match by index. `motion.key` does not receive the index.
- Scales from a function of d3, and `symlog`, `quantile`, `quantize`, `threshold`, and `sequential`.
- Stripes behind the plot, and gridlines at places of their own.
- `reverseStackOrder`, `minAngle` of a pie, and `allowDuplicatedCategory`.
- A brush for an upright axis, a small chart inside the brush, and the width of its handles.
- Snap to the nearest tick from code, such as `useXAxisInverseTickSnapScale`.
- `iterations` and `verticalAlign` of a flow.
- The parts that draw one shape, such as `Sector`, `Rectangle`, `Cross`, `Curve`, and `Layer`. An application writes SVG.
- `getNiceTickValues`, `getRelativeCoordinate`, `useMargin`, `useChartWidth`, `useChartHeight`, and `Customized`.
- Types that connect the fields of a chart to its data, as in `createHorizontalChart`.

The example data comes from Recharts. Its license is below.

```
The MIT License (MIT)

Copyright (c) 2015-present recharts

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
