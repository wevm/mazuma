# Chart Files

A chart file is JSON. It holds the data and a list of marks. Sanguine paints the marks in their order.

```json
{
  "title": "Net Change",
  "subtitle": "Thousands of accounts",
  "data": [
    { "month": "Jan", "change": 12.5 },
    { "month": "Feb", "change": -4.2 },
    { "month": "Mar", "change": 8.1 }
  ],
  "marks": [
    { "type": "bar", "x": "month", "y": "change", "label": true },
    { "type": "rule", "y": 10, "label": "Goal" }
  ]
}
```

An unknown key is an error. The message names its place, such as `marks[0].colour`. A text outside `data` holds 1,000 bytes or fewer, and so does each label.

## Chart

| Key | Value | Default |
|---|---|---|
| `data` | List of objects. Each value is text, a number, a boolean, or null. A [tree](#tree) and a [flow](#flow) also take an object | Required |
| `marks` | List of 1 to 256 marks | Required |
| `axes` | `x` and `y`, each with the keys below | |
| `coordinates` | An angle and a radius in place of straight axes, as in [Polar Axes](#polar-axes) | |
| `title`, `subtitle` | Text above the plot | |
| `summary` | `"average"`, `"last"`, or `"total"`: the key number above the plot | |
| `width` | 40 to 4096 pixels | 640 |
| `height` | 40 to 4096 pixels | Follows the content |
| `theme` | An own look, as an object with the keys of a [theme](theme.md) | The default theme |
| `colors` | 1 to 64 colors in place of the palette of the theme | Follows the theme |
| `color_order` | Names in the order of the palette, as in [Colors by Name](#colors-by-name) | |
| `radius` | Corners in pixels: a number, or `{ "bar": 6, "card": 20 }` | Follows the theme |
| `legend` | `false` hides the names of the series. A side or an object places them, as in [Legend](#legend) | `true` |
| `tooltip` | `false`, or an object with the keys below. A picture ignores it | `true` |
| `zoom` | `true`, or an object with the keys of [Zoom](#zoom) | `false` |
| `sync` | The name of a group, or an object with the keys of [Linked Charts](#linked-charts) | |
| `events` | `true` adds the mark of each shape to a web page. The [events](../bindings/ts/README.md#events) of a chart from a server need it | `false` |

## Colors by Name

Each series takes the next color of the palette. `color_order` fixes the places, so one name has the same color in two charts.

```json
{
  "color_order": ["Card", "Bank", "Wallet"],
  "data": [
    { "method": "Wallet", "fees": 12300 },
    { "method": "Card", "fees": 41200 }
  ],
  "marks": [{ "type": "arc", "value": "fees" }]
}
```

A name in the list has the color of its place. Another name takes the first place that no name of the chart has. The list holds 1,024 names or fewer, and a mark with its own color ignores it.

## Legend

`legend` is `false`, one of the sides `"top"`, `"right"`, `"bottom"`, and `"left"`, or an object.

| Key | Value | Default |
|---|---|---|
| `side` | One of the four sides | `"bottom"` |
| `focus` | `true` makes the other series pale while a reader points at a name on a web page. A click keeps the name | `false` |

## Tooltip

A chart on a web page shows the values at the pointer. These keys change it. A picture has no tooltip and no motion. The [web package](../bindings/ts/README.md#motion) moves the marks to new data, and a chart file has no key for it.

| Key | Value | Default |
|---|---|---|
| `mode` | `"shared"` shows every value at a position. `"mark"` shows the nearest one | Follows the marks |
| `cursor` | `"rule"`, `"band"`, `"cross"`, or `false`: the sign at the position | Follows the marks |
| `active` | The number of the row that is active from the start, from 0 | |
| `axis` | The base axis with the positions, such as `"x2"`. A mark on another base axis shows the value of the same row | The marks meet at a pixel |
| `order` | `"name"` or `"value"`: the order of the values at one position. The largest value comes first. A round chart ignores it | Follows the marks |
| `trigger` | `"click"` opens the tooltip with a click. A second click, a click beside the chart, or Escape closes it | `"hover"` |
| `target` | What answers a pointer. `"card"` and `"plot"` take the nearest value. `"mark"` needs the pointer on a dot, a slice, or another shape with one value | `"card"` |
| `keys` | `false` leaves the arrow keys to the page | `true` |
| `place` | The top left corner of the tooltip in pixels, such as `[40, 20]` | Follows the marks |

## Zoom

A chart can show a part of its data. A reader changes the part with a pointer, a finger, or a key on a web page. A picture shows the part in `range`.

```json
{
  "data": [
    { "month": "Jan", "revenue": 41200 },
    { "month": "Feb", "revenue": 38900 },
    { "month": "Mar", "revenue": 52300 },
    { "month": "Apr", "revenue": 49800 }
  ],
  "marks": [{ "type": "bar", "x": "month", "y": "revenue" }],
  "zoom": { "brush": true, "range": ["Feb", "Mar"] }
}
```

| Key | Value | Default |
|---|---|---|
| `axis` | `"x"`, `"y"`, or `"xy"`: the axes that zoom | The base axis. Both axes for dots and cells |
| `range` | Two ends in any order, or an object with `x` and `y` for two axes | All the data |
| `brush` | `true` shows the whole x axis below the plot, with two handles | `false` |
| `refit` | `true` fits the value axes to the visible rows | `true` |
| `snap` | `true` starts and ends a range at a row | `false` |
| `by` | The gestures: a list of `"drag"`, `"keys"`, `"pinch"`, and `"wheel"` | Each gesture |
| `drag` | `"select"` enlarges the area of a drag. `"pan"` moves the range | `"select"` |
| `reset` | `false`, or the words of the button that shows all the data | `"Reset"` |

An end is a value of the axis, a date, or `null` for the end of the data. On an axis with names, an end is a name or a number. The number counts the names from 0, and a place between two names is valid.

- An end outside the data moves to the nearest end of the data.
- A range beside the data shows the whole chart.
- A range that is too short becomes longer. It shows one bar, two points of a line, or the distance between two rows.
- Every axis with the same direction shows the same share, such as `x` and `x2`.
- A `domain` with fixed numbers stays the same with `refit`. `"data"` follows the visible rows.
- Totals, stacks, colors, and the legend count all the rows.
- A line runs on to the edge of the plot. With `snap`, it ends at the last visible name.

A chart without straight axes has no zoom.

## Linked Charts

Charts with the same `sync` move together on a web page. When a reader points at one of them, the others show the same position. When a reader changes the range of one, the others with `zoom` follow. A picture ignores `sync`.

| Key | Value | Default |
|---|---|---|
| `group` | The name of the group | Required |
| `match` | `"index"` compares the number of the row. `"value"` compares the position. `"nearest"` takes the nearest position | `"index"` |
| `max_distance` | The largest distance for `"nearest"`, in units of the axis. A date counts in milliseconds | No limit |

`"sync": "sales"` is short for `"sync": { "group": "sales" }`. With `"nearest"`, a name that is a date or a number has the place of that value.

## Bar

One axis names the bars, and the other axis measures them. Bars grow along the axis with numbers.

| Key | Value |
|---|---|
| `x`, `y` | A field. The axis with numbers also takes a list, and each field becomes a series |
| `y1` with `y2`, or `x1` with `x2` | Two fields with the ends of each bar |
| `fill` | A field, `{ "color": "#0088FF" }`, or `{ "series": 1 }` |
| `group` | A field that places bars beside each other |
| `stack` | `true`, `false`, or a name. Marks with the same name share a stack |
| `offset` | `"sign"`, `"zero"`, or `"percent"`: how a stack adds up |
| `label` | `true` writes the value past the end of the bar |
| `name` | The name in the legend |

With a field in `fill`, each value of the field has its own color, and the bars stack. With `"stack": false`, the bars stand beside each other.

## Dot

A dot has `x` and `y`. Each of them is a field, a number, or a fixed name such as `{ "value": "Mar" }`. A list of fields makes one series of each.

```json
{
  "data": [
    { "weight": 84, "price": 45, "votes": 78 },
    { "weight": 57, "price": 48, "votes": 145 },
    { "weight": 94, "price": 78, "votes": 142 }
  ],
  "marks": [{ "type": "dot", "x": "weight", "y": "price", "size": "votes" }]
}
```

| Key | Value | Default |
|---|---|---|
| `size` | The diameter in pixels, or a field that sets the area. A missing number counts as 0 | Follows the theme |
| `size_range` | The diameters of the smallest and of the largest number | `[6, 40]` |
| `symbol` | `"circle"`, `"cross"`, `"diamond"`, `"square"`, `"star"`, `"triangle"`, or `"wye"` | `"circle"` |
| `fill` | A color, or a field. Words make one series each, and numbers make a [color scale](#cell) | |
| `label` | `true` writes the value above the dot | |

## Cell

A cell fills the space of its place on both axes, as in a heatmap. On an axis with dates or with numbers, this space is the smallest distance between two positions.

```json
{
  "data": [
    { "day": "Mon", "hour": "8:00", "calls": 48 },
    { "day": "Mon", "hour": "9:00", "calls": 61 },
    { "day": "Tue", "hour": "8:00", "calls": 41 }
  ],
  "marks": [{ "type": "cell", "x": "hour", "y": "day", "fill": "calls" }]
}
```

`x1` with `x2`, and `y1` with `y2`, are the two ends of an area. Without a place on one axis, the cell reaches from edge to edge.

A field with numbers in `fill` is a color scale. The largest number has the whole color of the series, and the smallest one is almost as pale as the card. The legend shows the scale.

A cell without a number is gray, and such a dot has the color of the text.

## Paint

These keys change how one mark looks. Every mark takes them, except `text`.

| Key | Value |
|---|---|
| `fill` | `{ "color": "#0088FF", "dark": "#0091FF" }`, with an optional color for dark pages |
| `opacity`, `fill_opacity` | 0 to 1: the whole mark, or its inside alone |
| `stroke`, `stroke_width` | The line around a shape: a color as in `fill`, and 0 to 100 pixels |
| `dash` | `true`, `false`, or two lengths such as `[4, 3]` |
| `ends` | `"flat"` or `"round"`: the ends of a line and of its dashes |
| `layer` | A number. Marks with a larger one lie above the others. The default is 0 |

A line around a bar stays inside the bar, so the bar keeps its true length. `text` takes `layer` and a color.

### Gradients

A gradient is a part of `fill`. Each stop has a place, a color, and an opacity.

```json
{
  "type": "area",
  "x": "month",
  "y": "profit",
  "fill": {
    "gradient": {
      "space": "data",
      "stops": [[-30, "#E5484D", 0.8], [0, "#E5484D", 0.1], [0, "#30A46C", 0.1], [40, "#30A46C", 0.8]]
    }
  }
}
```

| Key | Value | Default |
|---|---|---|
| `stops` | 2 to 32 stops in the order of their places. A stop without a color has the color of the series. `"background"` is the color of the card | Required |
| `angle` | Degrees, clockwise from the right. 45 runs from corner to corner | 90 |
| `space` | What the places count from. `"mark"` and `"plot"` go from 0 to 1. `"data"` takes values of the axis, and needs straight axes | `"mark"` |

### Patterns

A pattern separates bars without a color. Patterns are also a part of `fill`, such as `{ "series": 1, "pattern": "dots" }`.

The names are `checkers`, `cross`, `diagonal`, `dots`, `grid`, `level`, and `waves`. An object describes another tile.

| Key | Value | Default |
|---|---|---|
| `path` | An outline in the syntax of an SVG path | Required |
| `size` | The side of the tile, from 2 to 64 pixels | 8 |
| `line` | The width of the line along the outline. Without it, the outline is full | |

## Rule

A rule is a line across the plot. It has `x` or `y`, and an optional `label`. Use a number for a value, or `{ "value": "Mar" }` for a category.

A rule on a category lies in the middle of its band. `"align": "start"` and `"align": "end"` move it to an end of the band.

A rule with two ends and a `cap` is an error bar. `cap` is the length of the short lines in pixels, as in `{ "type": "rule", "x": "month", "y1": "low", "y2": "high", "cap": 8 }`.

## Round Charts

These marks need no axes. A chart holds one or more of them, and no bars or lines beside them. No part of a whole is negative, so a number below zero is an error.

A mark takes the keys of [Paint](#paint), `format`, `layer`, `name`, and its own `data`. `names` is the field with the names. Without it, the first column with text has them.

### Arc

An arc mark draws a pie, a ring, or a gauge. Each row becomes a slice.

```json
{
  "title": "Fees by Method",
  "summary": "total",
  "data": [
    { "method": "Card", "fees": 41200 },
    { "method": "Bank", "fees": 18900 },
    { "method": "Wallet", "fees": 12300 }
  ],
  "marks": [{ "type": "arc", "value": "fees", "inner": 0.62 }]
}
```

| Key | Value | Default |
|---|---|---|
| `value` | The field with the numbers. A chart holds 256 slices or fewer | Required |
| `inner` | The hole, as a share of the radius. From 0.5, the key number stands in it | 0 |
| `outer` | The rim as a share of the radius, or a field with the share of each slice | 1 |
| `start`, `end` | Degrees against the clock from the right | 90 to -270 |
| `center` | Two shares of the plot, such as `[0.5, 1]` | The middle |
| `weight` | A field that sets the angle in place of `value` | |
| `gap` | Degrees between two slices | A gap in pixels from the theme |
| `radius` | Round corners in pixels | Follows the theme |
| `sort` | `true` puts the largest slice first | `false` |

A needle points at one value of a gauge. It takes `value` and `domain`, and the keys of the circle: `start`, `end`, `inner`, `outer`, and `center`. Without `domain`, its scale is the sum of the first arc.

### Funnel

Each row becomes a stage that is as wide as its value. The percentage of a stage counts from the first one.

| Key | Value | Default |
|---|---|---|
| `value` | The field with the numbers | Required |
| `end` | `"flat"` or `"point"`: the shape of the last stage | `"flat"` |
| `direction` | `"down"` or `"up"` | `"down"` |
| `gap` | Pixels between two stages | Follows the theme |
| `width` | The share of the plot that the widest stage fills | 1 |

### Tree

A tree mark reads nested data. A node holds `name` with `value` or `children`. A list of nodes is a tree without a name.

```json
{
  "title": "Bundle Size",
  "data": {
    "name": "app",
    "children": [
      { "name": "react", "children": [{ "name": "dom", "value": 130 }, { "name": "core", "value": 9 }] },
      { "name": "charts", "value": 108 }
    ]
  },
  "marks": [{ "type": "tree", "drill": true }]
}
```

| Key | Value | Default |
|---|---|---|
| `layout` | `"treemap"` or `"sunburst"` | `"treemap"` |
| `value`, `names` | The fields of a node | `"value"`, `"name"` |
| `depth` | The number of levels to show, from 1 to 32 | All |
| `root` | The branch that fills the plot, as a place in each list, such as `[0, 2]` | `[]` |
| `drill` | `true` opens the branch of a node on a click, and shows the way back above the plot | `false` |
| `sort` | `false` keeps the order of the data | `true` |
| `gap`, `padding` | Pixels between two nodes, and between a branch and its children | Follow the theme |
| `header` | `false` hides the names of the branches below the root | `true` |
| `aspect` | The width of a node for each pixel of its height that the layout aims for | 1.5 |

A sunburst also takes the keys of the circle. A tree holds 10,000 nodes or fewer in 32 levels.

### Flow

A flow mark draws amounts that move between nodes, as in a Sankey diagram. Each row is a link.

```json
{
  "title": "Payments",
  "data": [
    { "source": "Card", "target": "Accepted", "value": 420 },
    { "source": "Bank", "target": "Accepted", "value": 130 },
    { "source": "Accepted", "target": "Settled", "value": 550 }
  ],
  "marks": [{ "type": "flow" }]
}
```

| Key | Value | Default |
|---|---|---|
| `source`, `target`, `value` | The fields of a link | The same names |
| `align` | `"start"` keeps a node beside the one before it. `"justify"` moves the last nodes to the end | `"justify"` |
| `node_width`, `node_gap` | Pixels | 10 and 16 |
| `curve` | How far a link stays level, from 0 to 1 | 0.5 |

The data can also be `{ "nodes": [...], "links": [...] }`. A link then names its nodes, or holds their places in the list. A flow that returns to a node is an error that names the node. A flow holds 10,000 nodes and 20,000 links or fewer.

### Polar Axes

`coordinates` turns the axes of areas, bars, and lines into an angle and a radius.

```json
{
  "title": "Skills",
  "coordinates": { "type": "polar" },
  "data": [
    { "skill": "Speed", "a": 80, "b": 60 },
    { "skill": "Range", "a": 90, "b": 50 },
    { "skill": "Price", "a": 60, "b": 72 }
  ],
  "marks": [{ "type": "area", "x": "skill", "y": ["a", "b"] }]
}
```

| Key | Value | Default |
|---|---|---|
| `type` | `"polar"` | Required |
| `angle` | The axis that runs around the circle: `"x"` for a radar or a rose, `"y"` for rings | `"x"` |
| `start`, `end`, `inner`, `outer`, `center` | As in [Arc](#arc) | A whole circle. Rings have 270 degrees and an `inner` of 0.25 |
| `label_angle` | The angle of the numbers on the radius | The start |

Lines between two points are straight. Dots, cells, and rules have no polar form.

### Labels

`label` is `true`, `false`, a template, or an object. Pies, funnels, trees, and flows have labels without it.

| Key | Value |
|---|---|
| `text` | A template with `{name}`, `{value}`, `{percent}`, or a field, such as `"{name} {percent}"` |
| `position` | `"outside"`, `"inside"`, `"center"`, `"end"`, `"inside_start"`, or `"inside_end"`. A funnel also takes the places of a bar |
| `offset`, `dx`, `dy` | Pixels |
| `anchor` | `"start"`, `"middle"`, or `"end"`: the part of the words at a place in pixels |

In a funnel and in a chart with straight axes, `position` can be two numbers, such as `[12, 20]`. They are the pixels from the top left corner of the mark, and the words stand on this point.

A label that has no space moves, and a line leads to its slice. The smallest slices lose their labels first. A pie that is too narrow for labels has a legend instead.

A `text` mark writes words in the middle of the circle: `{ "type": "text", "text": { "value": "65%" } }`.

## Axes

These keys apply to the axis with numbers. An axis with names takes only `hidden`.

| Key | Value |
|---|---|
| `domain` | Two ends, such as `[0, 100]`. A null end follows the data |
| `format` | A pattern: `"$"`, `"$,.2f"`, `".0%"`, or `"~s"` for short units |
| `ticks` | The number of steps to aim for, from 1 to 10 |
| `grid` | `false` hides the gridlines |
| `hidden` | `true` hides the labels |
