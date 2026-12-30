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
| `data` | List of objects. Each value is text, a number, a boolean, or null | Required |
| `marks` | List of 1 to 256 marks | Required |
| `axes` | `x` and `y`, each with the keys below | |
| `title`, `subtitle` | Text above the plot | |
| `summary` | `"average"`, `"last"`, or `"total"`: the key number above the plot | |
| `width` | 40 to 4096 pixels | 640 |
| `height` | 40 to 4096 pixels | Follows the content |
| `theme` | The name of a [theme](theme.md), or the theme itself | `"system"` |
| `colors` | 1 to 64 colors in place of the palette of the theme | Follows the theme |
| `radius` | Corners in pixels: a number, or `{ "bar": 6, "card": 20 }` | Follows the theme |
| `legend` | `false` hides the names of the series | `true` |
| `tooltip` | `false`, or an object with the keys below. A picture ignores it | `true` |

## Tooltip

A chart on a web page shows the values at the pointer. These keys change it.

| Key | Value | Default |
|---|---|---|
| `mode` | `"shared"` shows every value at a position. `"mark"` shows the nearest one | Follows the marks |
| `cursor` | `"rule"`, `"band"`, `"cross"`, or `false`: the sign at the position | Follows the marks |
| `active` | The number of the row that is active from the start, from 0 | |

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
| `space` | What the places count from. `"mark"` and `"plot"` go from 0 to 1. `"data"` takes values of the axis | `"mark"` |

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

## Axes

These keys apply to the axis with numbers. An axis with names takes only `hidden`.

| Key | Value |
|---|---|
| `domain` | Two ends, such as `[0, 100]`. A null end follows the data |
| `format` | A pattern: `"$"`, `"$,.2f"`, `".0%"`, or `"~s"` for short units |
| `ticks` | The number of steps to aim for, from 1 to 10 |
| `grid` | `false` hides the gridlines |
| `hidden` | `true` hides the labels |
