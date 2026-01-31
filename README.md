## TulsaSquared

A D3.js module for creating squared cartograms — grid-based geographic visualizations where each area is represented as an equally-sized square. Supports any city through JSON configuration files.

Forked from [After the Flood's London Squared](https://www.github.com/aftertheflood/londonsquared).

**Included cities:** Tulsa (19 squares), Paris (10 squares), Tokyo (20 squares)

### Quick start

```bash
npm install
npm run build

# Preview any city
npm run preview -- --city=tulsa
npm run preview -- --city=paris
npm run preview -- --city=tokyo
```

---

## Adding a New City

### 1. Plan your grid on paper

Before writing any JSON, sketch your city on graph paper or a spreadsheet. Each district/neighborhood gets one cell. Think about:

- **Which areas to include.** You don't need every district. Pick the ones that matter for your data. Paris uses 10 of 20 arrondissements; Tulsa uses 19 ZIP codes.
- **Relative geographic positions.** The grid should roughly mirror how the areas relate spatially — north areas at the top, east areas on the right, etc. It doesn't need to be exact; the goal is recognition, not cartographic accuracy.
- **Grid size.** Count how many columns and rows you need. Smaller grids (4×4, 5×5) are easier to read. Larger grids (8×7, 6×6) work for cities with more districts. Leave gaps where the city has no coverage — not every cell needs to be filled.

### 2. Create your city config

```bash
cp cities/_template.json cities/yourcity.json
```

Open `cities/yourcity.json` and fill it in. Here's what every field means:

#### Top-level fields (all required)

| Field | What it is | Example |
|-------|-----------|---------|
| `name` | Display name of the city | `"Austin"` |
| `metadata.country` | Country | `"United States"` |
| `metadata.codeType` | What kind of code your areas use | `"zip"`, `"borough"`, `"ward"`, `"arrondissement"` |
| `metadata.description` | One-line description | `"Austin neighborhoods by ZIP code"` |
| `grid.columns` | Number of columns in the grid | `6` |
| `grid.rows` | Number of rows in the grid | `5` |

#### viewBox (optional but recommended)

Controls the default SVG dimensions. If omitted, defaults to 600×500.

| Field | What it is | Example |
|-------|-----------|---------|
| `viewBox.width` | Default SVG width in pixels | `600` |
| `viewBox.height` | Default SVG height in pixels | `500` |
| `viewBox.aspectRatio` | Width divided by height | `1.2` |

Tip: set `aspectRatio` to match `columns / rows` for square cells. A 6×5 grid has aspect ratio 1.2. A 5×5 grid has aspect ratio 1.0.

#### squares (required, at least one)

Each square represents one area on the map.

| Field | Required | What it is | Rules |
|-------|----------|-----------|-------|
| `id` | Yes | Unique identifier | **Must be kebab-case**: lowercase letters, numbers, hyphens only. Examples: `downtown`, `north-tulsa`, `quartier-latin`. No spaces, no uppercase, no underscores. |
| `code` | Yes | Official area code | ZIP code, borough code, ward number, etc. Used to join your data to the grid. |
| `name` | Yes | Full display name | Can include any characters (Unicode is fine: `渋谷区`, `Ménilmontant`). |
| `abbreviation` | Yes | Short label shown on the square | Keep to 2-5 characters. |
| `x` | Yes | Column position | 0-indexed integer. `0` is the leftmost column. |
| `y` | Yes | Row position | 0-indexed integer. `0` is the top row. |
| `irregular` | No | Whether this square has a custom shape | `true` or `false` (defaults to `false`). |
| `path` | No | SVG path for irregular shapes | Only used when `irregular` is `true`. See below. |
| `neighborhood` | No | Which group this square belongs to | Used for color-coding in the preview. |

**Common mistakes:**
- Two squares at the same `(x, y)` position — the preview will draw them on top of each other
- Forgetting to set `irregular: true` when providing a `path`
- Using camelCase or spaces in the `id` field (must be `kebab-case`)
- Setting `x` or `y` outside your grid dimensions

#### Irregular shapes (optional)

Most squares are plain rectangles. If you want a square to have a distinctive outline (curved edges, angled corners), set `irregular: true` and provide a `path` string.

The path uses standard SVG path syntax in a **100×100 coordinate space**. The engine scales it to fit the computed cell size at render time. A plain rectangle would be `M0 0V100H100V0Z`.

Some examples from existing cities:

```
# Rounded corners (Passy, Paris)
M0 30V70C0 90 10 100 30 100H100V0H30C10 0 0 10 0 30Z

# Angled cut (Montparnasse, Paris)
M0 0V100H70C90 100 100 90 100 70V0Z

# Notch at top (Chiyoda, Tokyo)
M0 0V100H100V0H60L50 15L40 0Z
```

If you're not sure, skip irregular shapes entirely. Regular rectangles work fine and are much simpler.

#### neighborhoods (required, at least one)

Group your squares into logical neighborhoods for color-coding and organization.

```json
"neighborhoods": [
  {
    "name": "Downtown",
    "squareIds": ["city-center", "convention-district"]
  },
  {
    "name": "Eastside",
    "squareIds": ["east-village", "riverside"]
  }
]
```

Every square should appear in exactly one neighborhood. The preview assigns colors to neighborhoods automatically.

### 3. Preview it

```bash
npm run preview -- --city=yourcity
```

This starts a local server and opens your browser. Check that:
- All squares appear in the right positions
- No squares overlap
- Neighborhoods are color-coded as expected
- Abbreviations and names are readable

### 4. Use it in code

```javascript
import { createCityLayout, bindSquare } from 'tulsasquared';
import cityConfig from './cities/yourcity.json';

const layout = createCityLayout(cityConfig);

// Optionally bind data
layout.data(yourData, d => d.areaCode);

// Render into an SVG
d3.select('svg').call(layout);

// Add visuals to the clipped layer
layout.masked().call(function(parent) {
  parent.append('circle')
    .attr('r', d => scale(d.data.population))
    .attr('cx', layout.centroid()[0])
    .attr('cy', layout.centroid()[1])
    .attr('fill', '#E63946');
});

// Add labels to the unclipped layer
layout.foreground().call(function(parent) {
  parent.append('text')
    .attr('x', 5).attr('y', 15)
    .text(d => d.LSAbbreviation);
});

// Target a specific square by ID
bindSquare('city-center', (selection) => {
  selection.append('rect')
    .attr('width', layout.blockSize())
    .attr('height', layout.blockSize())
    .attr('fill', 'gold');
}, layout);
```

### Complete example: minimal city config

Here's a small working example with 4 squares in a 3×2 grid:

```json
{
  "name": "Example City",
  "metadata": {
    "country": "Testland",
    "codeType": "district",
    "description": "A minimal example city"
  },
  "grid": { "columns": 3, "rows": 2 },
  "viewBox": { "width": 300, "height": 200, "aspectRatio": 1.5 },
  "squares": [
    { "id": "north-hill", "code": "D01", "name": "North Hill", "abbreviation": "NH", "x": 1, "y": 0, "neighborhood": "North" },
    { "id": "west-end", "code": "D02", "name": "West End", "abbreviation": "WE", "x": 0, "y": 1, "neighborhood": "South" },
    { "id": "downtown", "code": "D03", "name": "Downtown", "abbreviation": "DT", "x": 1, "y": 1, "neighborhood": "South" },
    { "id": "east-bay", "code": "D04", "name": "East Bay", "abbreviation": "EB", "x": 2, "y": 1, "neighborhood": "South" }
  ],
  "neighborhoods": [
    { "name": "North", "squareIds": ["north-hill"] },
    { "name": "South", "squareIds": ["west-end", "downtown", "east-bay"] }
  ]
}
```

---

## Existing examples

 * [Tulsa demographics demo](site/index.html)
 * [API documentation](/londonsquared/api)
 * [Design process](/londonsquared/design-process)

---

### Attribution

Originally created by [After the Flood](http://aftertheflood.com/) as [London Squared](https://aftertheflood.com/projects/future-cities-catapult/). Adapted for Tulsa and extended into a multi-city framework.

### Release notes

_v0.3.2_ : dependency security fix
_v0.3.1_ : dependency security fix
