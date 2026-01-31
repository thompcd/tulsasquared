# TulsaSquared — Project Documentation

## Purpose

TulsaSquared is a D3.js module for creating squared cartograms — grid-based geographic visualizations where each area (neighborhood, borough, district) is represented as an equally-sized square on a grid. Originally forked from [After the Flood's London Squared](https://github.com/aftertheflood/londonsquared), this package was adapted to visualize Tulsa, Oklahoma neighborhoods by ZIP code.

The module renders an SVG grid where each cell can contain layered visual elements (background shape, clipped data visualization, foreground labels) and supports both regular rectangles and irregular SVG path shapes for cells that need geographic character.

## Architecture

```
src/
  index.js        — Main module: londonSquared() factory, SVG generation, chainable API
  ls-layout.js    — Static layout data: 19 Tulsa neighborhoods with grid coordinates
  ls-path.js      — SVG path strings for 6 irregular cell shapes
  irregular-cells/ — Tooling for converting between SVG files and path JSON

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

### `src/index.js` — Core Factory
- `londonSquared(userConfig)` — returns a callable function `ls(parent)` that renders the cartogram into a D3 selection
- `rescale()` — computes grid scale, block size, gap from width/height; hardcodes 8 columns × 7 rows
- Chainable API: `.data()`, `.width()`, `.height()`, `.masked()`, `.foreground()`, `.background()`, `.interaction()`, `.centroid()`, `.blockSize()`
- Uses D3 v5 (`d3-scale` imported)

### `src/ls-layout.js` — Layout Data
- Exports array of 19 objects: `{ LSAbbreviation, x, y, irregular, code, name }`
- Grid positions are 0-indexed integers; actual coordinates span x:[2-5], y:[0-6]
- Codes are Oklahoma ZIP codes (74008–74170)

### `src/ls-path.js` — Irregular Paths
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
