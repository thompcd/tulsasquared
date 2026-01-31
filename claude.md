# TulsaSquared — Project Documentation

## Purpose

TulsaSquared is a D3.js module for creating squared cartograms — grid-based geographic visualizations where each area (neighborhood, borough, district) is represented as an equally-sized square on a grid. Originally forked from [After the Flood's London Squared](https://github.com/aftertheflood/londonsquared), this package was adapted to visualize Tulsa, Oklahoma neighborhoods by ZIP code.

The module renders an SVG grid where each cell can contain layered visual elements (background shape, clipped data visualization, foreground labels) and supports both regular rectangles and irregular SVG path shapes for cells that need geographic character.

## Architecture

```
src/
  index.js        — Main module: londonSquared() factory + re-exports of city-layout
  city-layout.js  — City-agnostic engine: createCityLayout(), bindSquare(), applyTheme()
  ls-layout.js    — Static layout data: 19 Tulsa neighborhoods with grid coordinates
  ls-path.js      — SVG path strings for 6 irregular cell shapes
  irregular-cells/ — Tooling for converting between SVG files and path JSON

cities/
  city.schema.json — JSON Schema for city configuration files
  tulsa.json       — Tulsa metro area (19 squares, 8×7 grid)
  paris.json       — Paris arrondissements (10 squares, 5×4 grid)
  tokyo.json       — Tokyo special wards (20 squares, 6×6 grid)
  _template.json   — Annotated template for new cities

scripts/
  preview.js       — Local preview server for any city config

site/
  index.html      — Main interactive demo (Tulsa demographics)
  samples/        — London-era example HTML files (population, PCN, timeseries)
  data/           — CSV datasets for Tulsa and London

dist/
  index.js        — Webpack bundle (var library: window.atf.londonSquared)
```

**Data flow:** User CSV → `accessor(d.code)` → lookup merge with layout → D3 data join → SVG rendering

**SVG structure per cell:**
```
<g class="ls-borough" transform="translate(x, y)">
  <rect class="ls-interaction" />       — invisible event capture
  <rect|path class="ls-background" />   — visible cell shape
  <g class="ls-masked" clip-path="..." /> — clipped content (charts, circles)
  <g class="ls-foreground" />           — unclipped content (labels)
</g>
```

## Key Modules

### `src/index.js` — Core Factory (Legacy API)
- `londonSquared(userConfig)` — returns a callable function `ls(parent)` that renders the Tulsa cartogram into a D3 selection
- Preserved for backward compatibility — existing Tulsa demos work unchanged
- Re-exports `createCityLayout`, `bindSquare`, `applyTheme` from `city-layout.js`

### `src/city-layout.js` — Multi-City Engine
- `createCityLayout(config, opts)` — generates base SVG grid from any city JSON config
- `bindSquare(squareId, bindingFn, layout)` — attaches data/events/visuals to a named square
- `applyTheme(config, theme)` — returns merged theme object for consistent styling
- Grid dimensions, paths, and square data all driven by the city config — nothing hardcoded

### `src/ls-layout.js` — Tulsa Layout Data
- Exports array of 19 objects: `{ LSAbbreviation, x, y, irregular, code, name }`
- Grid positions are 0-indexed integers; actual coordinates span x:[2-5], y:[0-6]
- Codes are Oklahoma ZIP codes (74008–74170)

### `src/ls-path.js` — Tulsa Irregular Paths
- Exports object mapping 6 ZIP codes to SVG path `d` strings
- Paths are defined in a 100×100 unit coordinate space
- Scaled at render time by `config.scaleFactor`

## Current Tulsa Assumptions (Hardcoded Values)

| Location | Hardcoded Value | Description |
|----------|----------------|-------------|
| `src/index.js:36` | `8` columns, `7` rows | Grid dimensions |
| `src/index.js:27` | `1/13` gridGapProportion | Default gap ratio |
| `src/index.js:19` | `classPrefix: 'ls'` | CSS prefix (London Squared legacy) |
| `src/index.js:21` | `borough` class name | Terminology from London |
| `src/ls-layout.js` | 19 Tulsa neighborhoods | Entire layout is Tulsa-specific |
| `src/ls-path.js` | 6 Tulsa ZIP paths | Irregular shapes for Tulsa geography |
| `webpack.config.js:10` | `library: 'atf'` | "After the Flood" namespace |
| `site/index.html:108` | CDN URL `tulsasquared@0.2.0` | Package reference |
| `site/index.html:170` | `atf.londonSquared(...)` | Function name references London |

---

## Multi-City Architecture

The multi-city framework adds a city-agnostic layer on top of the original Tulsa-specific code. City configurations are defined as JSON files in `cities/`, and the abstract engine in `src/city-layout.js` reads these configs to produce identical SVG output to the original `londonSquared()` factory.

```
cities/*.json  →  createCityLayout(config)  →  D3 SVG component
                        ↑                           ↓
                  applyTheme(config, theme)    bindSquare(id, fn, layout)
```

**Key design decisions:**
- The original `londonSquared()` API is untouched — zero regression for Tulsa
- New `createCityLayout()` reads grid dimensions, square positions, and paths from JSON
- Square IDs are kebab-case and unique within a city (e.g. `sand-springs`, `montmartre`, `shibuya`)
- All SVG styling flows through the shared theme system, not per-city CSS
- Irregular shapes (custom SVG paths) are embedded in the city JSON, not separate files

## City Schema Reference

City configs follow `cities/city.schema.json`. Required fields:

```json
{
  "name": "City Name",
  "metadata": {
    "country": "Country",
    "codeType": "zip|borough|arrondissement|ward",
    "description": "Brief description"
  },
  "grid": {
    "columns": 8,
    "rows": 7
  },
  "viewBox": {
    "width": 800,
    "height": 700,
    "aspectRatio": 1.143
  },
  "squares": [
    {
      "id": "kebab-case-id",
      "code": "UNIQUE_CODE",
      "name": "Display Name",
      "abbreviation": "abbr",
      "x": 0,
      "y": 0,
      "irregular": false,
      "path": "M0 0V100H100V0Z",
      "neighborhood": "Group Name"
    }
  ],
  "neighborhoods": [
    {
      "name": "Group Name",
      "squareIds": ["kebab-case-id"]
    }
  ]
}
```

**Square ID rules:**
- Must be kebab-case: lowercase letters, digits, hyphens only
- Must be unique within a city
- Pattern: `^[a-z0-9]+(-[a-z0-9]+)*$`

**Irregular shapes:**
- Set `"irregular": true` and provide a `"path"` field
- Path coordinates use a 100×100 unit space
- The engine scales them to the computed `blockSize` at render time

## Adding a City (Step-by-Step)

1. Copy the template:
```bash
cp cities/_template.json cities/yourcity.json
```

2. Edit the JSON — set name, metadata, grid dimensions, and define squares:
```bash
# Open in your editor
$EDITOR cities/yourcity.json
```

3. Each square needs a unique kebab-case `id`, a `code`, grid position (`x`, `y`), and `name`. For irregular shapes, set `"irregular": true` and add a `"path"` with SVG path data in 100×100 coordinates.

4. Group squares into neighborhoods in the `"neighborhoods"` array.

5. Preview your city:
```bash
npm run preview -- --city=yourcity
```

6. Use in code:
```javascript
import { createCityLayout, bindSquare } from 'tulsasquared';
import cityConfig from './cities/yourcity.json';

const layout = createCityLayout(cityConfig);
svg.call(layout);
```

## Preview Usage

```bash
# Preview a specific city
npm run preview -- --city=tulsa
npm run preview -- --city=paris
npm run preview -- --city=tokyo

# List available cities
npm run preview
```

The preview server:
- Starts an HTTP server on a random available port
- Generates a self-contained HTML page with inline SVG rendering
- Color-codes squares by neighborhood with a legend
- Shows abbreviation and full name labels
- Attempts to open the system browser automatically
- Press Ctrl+C to stop

## Binding API with D3.js Examples

### Basic: Create and render a city layout

```javascript
import { createCityLayout, bindSquare } from 'tulsasquared';
import parisConfig from './cities/paris.json';

const layout = createCityLayout(parisConfig);

// Render into an SVG element
const svg = d3.select('svg');
svg.call(layout);
```

### Bind data and add circles

```javascript
import { createCityLayout, bindSquare } from 'tulsasquared';
import parisConfig from './cities/paris.json';

const layout = createCityLayout(parisConfig);

// Bind CSV data
layout.data(csvData, d => d.Code);

// Render
svg.call(layout);

// Add circles to the masked (clipped) layer
layout.masked()
  .call(function(parent) {
    parent.append('circle')
      .attr('r', d => scale(d.data['Population']))
      .attr('cx', layout.centroid()[0])
      .attr('cy', layout.centroid()[1])
      .attr('fill', '#E63946');
  });
```

### Bind a specific square by ID

```javascript
import { createCityLayout, bindSquare } from 'tulsasquared';
import parisConfig from './cities/paris.json';

const layout = createCityLayout(parisConfig);
svg.call(layout.data(data, d => d.Code));

bindSquare('montmartre', (selection) => {
  selection.append('circle').attr('r', 10).attr('fill', '#E63946');
}, layout);
```

### Add labels to the foreground layer

```javascript
layout.foreground()
  .call(function(parent) {
    parent.append('text')
      .attr('x', 5)
      .attr('y', 15)
      .style('font-size', '12px')
      .style('fill', '#111')
      .text(d => d.LSAbbreviation);
  });
```

### Apply a custom theme

```javascript
import { createCityLayout, applyTheme } from 'tulsasquared';
import tokyoConfig from './cities/tokyo.json';

const theme = applyTheme(tokyoConfig, {
  background: { fill: '#2D3436' },
  foreground: { labelColor: '#DFE6E9', labelFontSize: 12 },
  gridGapProportion: 0.05,
});

// Use theme.gridGapProportion when creating layout
const layout = createCityLayout(tokyoConfig, {
  gridGapProportion: theme.gridGapProportion,
});
```

### Handle interaction events

```javascript
layout.interaction()
  .on('mouseover', function(d) {
    d3.select(this.parentNode).select('.ls-background')
      .attr('stroke', '#333')
      .attr('stroke-width', 2);
  })
  .on('mouseout', function(d) {
    d3.select(this.parentNode).select('.ls-background')
      .attr('stroke', 'none');
  });
```
