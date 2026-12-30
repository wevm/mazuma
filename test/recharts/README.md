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
