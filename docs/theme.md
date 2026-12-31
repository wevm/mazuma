# Themes

A theme is one JSON file with the colors, the fonts, the sizes, and the motion of a chart. The command line, the server, and the web package read the same file. They draw the same picture from it.

## Included Themes

| Name | Look |
|---|---|
| `system` | Colors of Apple, square corners, and the font of the platform. This is the default |
| `ink` | Black ink on paper, one red accent, serif titles, and dotted gridlines |
| `soft` | Round corners, wide lines, areas that fade, and slow motion |
| `blueprint` | White lines on blue, bars with patterns, hollow points, and equal-width letters |

The files are in [`themes/`](../themes). A test measures each of them in light and dark. All text has a contrast of 4.5 to 1 or more. Two series stay apart for a reader with color blindness.

## Choose a Theme

A chart file names a theme, or it holds the theme itself.

```json
{
  "theme": "ink",
  "data": [{ "month": "Jan", "revenue": 41200 }],
  "marks": [{ "type": "bar", "x": "month", "y": "revenue" }]
}
```

```sh
# Draw with an included theme, and with a theme file.
sanguine draw sales.csv --theme soft --out sales.svg
sanguine draw sales.csv --theme ./brand.json --out sales.svg
```

`--theme` wins over the theme of the chart. `radius` and `colors` of a chart win over its theme.

## Write a Theme

A theme file holds only what it changes. Every other key keeps the value of `system`.

```json
{
  "name": "brand",
  "colors": {
    "background": { "light": "#FFFFFF", "dark": "#10131A" },
    "series": [
      { "light": "#3E63DD", "dark": "#849DFF" },
      { "light": "#AD5700", "dark": "#FFB224", "pattern": "diagonal" }
    ]
  },
  "bar": { "radius": 4 },
  "fonts": { "title": { "families": ["Georgia", "serif"] } }
}
```

An unknown key is an error, and so is a value outside its limits. The message names the place, such as `theme.bar.radius`.

### Colors

A color is `"#RRGGBB"`, or an object with `light` and `dark`. The object also takes `light_opacity` and `dark_opacity` from 0 to 1.

| Key | Purpose |
|---|---|
| `colors.background` | The card. It takes no opacity |
| `colors.label` | The strongest text |
| `colors.quiet` | Text that steps back, such as the labels of an axis |
| `colors.grid`, `colors.baseline` | The gridlines, and the line at zero |
| `colors.series` | 1 to 64 colors. Each of them can have a `pattern` for bars and areas |

[Chart files](chart.md#patterns) list the names of the patterns.

### Fonts

`fonts.text`, `fonts.title`, and `fonts.number` each hold 1 to 16 `families`. The first font that a reader has wins. `system` stands for the font of the platform. A name has 1 to 64 letters, digits, spaces, and hyphens.

A server cannot measure a font. It assumes the widths of the system font. `stretch` multiplies them, from 0.5 to 2. `letter` replaces them for a font with equal widths. Its unit is the size of the text, from 0.2 to 2.

### Text

The keys of `text` are `axis`, `caption`, `label`, `legend`, `summary`, `title`, `tooltip`, and `tooltip_title`. Each of them takes these keys.

| Key | Value |
|---|---|
| `size`, `line` | The size of the text and the height of its line, in pixels |
| `weight` | `"regular"`, `"semibold"`, or `"bold"` |
| `font` | `"text"`, `"title"`, or `"number"` |
| `case` | `"authored"`, `"capitalize"`, or `"upper"`. It changes the letters from A to Z only |

### Shapes

Sizes are in pixels, and shares are from 0 to 1.

| Key | Purpose |
|---|---|
| `area.opacity`, `area.fade` | The opacity of an area below its line, and the share of it at the base |
| `bar.share`, `bar.max_width` | The share of a category that one bar fills, and its largest width |
| `bar.group_share`, `bar.group_gap` | The same share for a group, and the space between its bars |
| `bar.stack_gap` | The space between the parts of a stack |
| `bar.radius`, `card.radius` | The corners |
| `bar.edge`, `card.edge` | The width of the line around the shape. 0 draws none |
| `bar.opacity` | The opacity of the inside of a bar |
| `cell.gap` | The space between the cells of a heatmap |
| `dot.size`, `dot.edge`, `dot.hollow` | The points |
| `line.width` | The lines |
| `grid.width`, `grid.dash` | The gridlines. `dash` is `[4, 3]`, or `null` for a solid line |
| `rule.width`, `rule.dash` | The reference lines |
| `space.padding`, `space.header` | The space inside the card, and the space below the title |
| `space.label`, `space.legend` | The space beside the labels of an axis, and above the legend |
| `space.inset` | The space before the first point of a line, and after the last one |
| `space.row`, `space.swatch` | The height of one name beside level bars, and the size of a legend sample |

### Tooltip and Motion

A picture ignores these keys. The web package uses them.

| Key | Purpose |
|---|---|
| `tooltip.background`, `tooltip.highlight` | The surface, and the area behind the active row |
| `tooltip.radius` | The corners. `null` takes `card.radius` |
| `tooltip.edge`, `tooltip.shadow` | The line around the tooltip, and the strength of its shadow |
| `hover.veil` | How much the marks at the other positions step back |
| `hover.dim` | The opacity of the other marks at the active position |
| `hover.line` | The width of the cursor |
| `motion.pointer_s`, `motion.key_s` | The time to follow a pointer and a key, from 0 to 2 seconds |
| `motion.fade_s` | The time to appear, from 0 to 2 seconds |
| `motion.enter_s`, `motion.update_s` | The time for the marks to enter, and to move to new values, from 0 to 2 seconds. 0 turns the motion off |

## Safety

A theme can come from an untrusted request. It holds no address, and the core checks each text before it reaches CSS.

A color has six digits. The name of a font has no quote. The outline of a pattern has the letters and the numbers of an SVG path only.
