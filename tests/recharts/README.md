# Recharts Geometry

`golden/` holds the position of each bar, line, area, dot, and reference mark in the examples of Recharts.

The source is version 3.11.3 of the `recharts` package, with the example files of recharts/recharts at `42fa457`. Chromium drew each example at 900 by 900 pixels without motion, and a script read the positions from the chart. The recording took place on 2026-12-30.

`convert.ts` turns a recording into a chart file with the same data, plot, and axis ranges. `compare.ts` then pairs each recorded shape with a shape of the drawn SVG. Two shapes match when every coordinate lies within 1 pixel.

The comparison covers positions. It does not cover labels, axis text, colors, error bars, or shapes that an example draws with its own code.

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
