#!/usr/bin/env node

/**
 * Preview script for city squared cartograms.
 * Usage: node scripts/preview.js --city=<name>
 *
 * Generates a temporary HTML file and serves it locally.
 * The city name must match a JSON file in cities/ (e.g. tulsa, paris, tokyo).
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

// Parse --city argument
const args = process.argv.slice(2);
const cityArg = args.find(a => a.startsWith('--city='));
if (!cityArg) {
  console.error('Usage: npm run preview -- --city=<name>');
  console.error('Available cities:');
  const citiesDir = path.join(__dirname, '..', 'cities');
  fs.readdirSync(citiesDir)
    .filter(f => f.endsWith('.json') && !f.startsWith('_') && f !== 'city.schema.json')
    .forEach(f => console.error(`  ${f.replace('.json', '')}`));
  process.exit(1);
}

const cityName = cityArg.split('=')[1].toLowerCase();
const cityPath = path.join(__dirname, '..', 'cities', `${cityName}.json`);

if (!fs.existsSync(cityPath)) {
  console.error(`City config not found: ${cityPath}`);
  console.error('Available cities:');
  const citiesDir = path.join(__dirname, '..', 'cities');
  fs.readdirSync(citiesDir)
    .filter(f => f.endsWith('.json') && !f.startsWith('_') && f !== 'city.schema.json')
    .forEach(f => console.error(`  ${f.replace('.json', '')}`));
  process.exit(1);
}

const cityConfig = JSON.parse(fs.readFileSync(cityPath, 'utf8'));

// Generate the preview HTML with embedded city config and inline D3/rendering logic
const html = generatePreviewHTML(cityConfig);

// Serve on a random available port
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});

server.listen(0, () => {
  const port = server.address().port;
  const url = `http://localhost:${port}`;
  console.log(`Preview: ${cityConfig.name} cartogram`);
  console.log(`Server running at ${url}`);
  console.log('Press Ctrl+C to stop');

  // Try to open browser
  const { exec } = require('child_process');
  const platform = process.platform;
  const openCmd = platform === 'darwin' ? 'open'
    : platform === 'win32' ? 'start'
    : 'xdg-open';
  exec(`${openCmd} ${url}`, () => {
    // Silently ignore if browser can't open (e.g. headless server)
  });
});

function generatePreviewHTML(config) {
  const gridCols = config.grid.columns;
  const gridRows = config.grid.rows;
  const vbWidth = (config.viewBox && config.viewBox.width) || 600;
  const vbHeight = (config.viewBox && config.viewBox.height) || 500;

  // Build squares data for inline JS
  const squaresJSON = JSON.stringify(config.squares);

  // Color palette for neighborhoods
  const neighborhoods = config.neighborhoods || [];
  const neighborhoodColors = [
    '#4E79A7', '#F28E2B', '#E15759', '#76B7B2',
    '#59A14F', '#EDC948', '#B07AA1', '#FF9DA7',
    '#9C755F', '#BAB0AC'
  ];
  const neighborhoodColorMap = {};
  neighborhoods.forEach((n, i) => {
    n.squareIds.forEach(id => {
      neighborhoodColorMap[id] = neighborhoodColors[i % neighborhoodColors.length];
    });
  });
  const colorMapJSON = JSON.stringify(neighborhoodColorMap);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${config.name} — Squared Cartogram Preview</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #f8f9fa;
      color: #333;
      padding: 24px;
    }
    h1 { font-size: 24px; margin-bottom: 4px; }
    .subtitle { color: #666; font-size: 14px; margin-bottom: 20px; }
    .legend { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; }
    .legend-item { display: flex; align-items: center; gap: 6px; font-size: 13px; }
    .legend-swatch { width: 14px; height: 14px; border-radius: 2px; }
    svg { background: white; border: 1px solid #e0e0e0; border-radius: 4px; }
    .square-label { font-size: 11px; fill: #fff; font-weight: 600; pointer-events: none; }
    .square-name { font-size: 9px; fill: rgba(255,255,255,0.85); pointer-events: none; }
    .square-bg { stroke: #fff; stroke-width: 1.5; }
    .square-bg:hover { stroke: #333; stroke-width: 2; }
  </style>
</head>
<body>
  <h1>${config.name}</h1>
  <p class="subtitle">${config.metadata.description || ''} — ${config.squares.length} squares, ${gridCols}×${gridRows} grid</p>
  <div class="legend" id="legend"></div>
  <svg id="cartogram" width="${vbWidth}" height="${vbHeight}" viewBox="0 0 ${vbWidth} ${vbHeight}"></svg>

  <script>
    (function() {
      var squares = ${squaresJSON};
      var colorMap = ${colorMapJSON};
      var neighborhoods = ${JSON.stringify(neighborhoods)};
      var neighborhoodColors = ${JSON.stringify(neighborhoodColors)};
      var gridCols = ${gridCols};
      var gridRows = ${gridRows};
      var svgWidth = ${vbWidth};
      var svgHeight = ${vbHeight};

      // Compute grid scale
      var gapProportion = 1/13;
      var availableSize = svgWidth;
      var availableBlocks = gridCols;
      if ((svgWidth / svgHeight) >= (gridCols / gridRows)) {
        availableSize = svgHeight;
        availableBlocks = gridRows;
      }
      var cellTotal = availableSize / availableBlocks;
      var blockSize = cellTotal * (1 - gapProportion);
      var gridGap = cellTotal * gapProportion;
      var scaleFactor = blockSize / 100;

      function gridX(col) { return col * cellTotal; }
      function gridY(row) { return row * cellTotal; }

      // Build legend
      var legendEl = document.getElementById('legend');
      neighborhoods.forEach(function(n, i) {
        var item = document.createElement('div');
        item.className = 'legend-item';
        var swatch = document.createElement('div');
        swatch.className = 'legend-swatch';
        swatch.style.background = neighborhoodColors[i % neighborhoodColors.length];
        item.appendChild(swatch);
        item.appendChild(document.createTextNode(n.name));
        legendEl.appendChild(item);
      });

      // Render SVG
      var svg = document.getElementById('cartogram');
      var ns = 'http://www.w3.org/2000/svg';

      // Defs for clip paths
      var defs = document.createElementNS(ns, 'defs');
      squares.forEach(function(sq) {
        var clip = document.createElementNS(ns, 'clipPath');
        clip.setAttribute('id', 'clip-' + sq.id);
        if (sq.irregular && sq.path) {
          var p = document.createElementNS(ns, 'path');
          p.setAttribute('d', sq.path);
          p.setAttribute('transform', 'scale(' + scaleFactor + ')');
          clip.appendChild(p);
        } else {
          var r = document.createElementNS(ns, 'rect');
          r.setAttribute('width', blockSize);
          r.setAttribute('height', blockSize);
          clip.appendChild(r);
        }
        defs.appendChild(clip);
      });
      svg.appendChild(defs);

      // Draw squares
      squares.forEach(function(sq) {
        var g = document.createElementNS(ns, 'g');
        g.setAttribute('transform', 'translate(' + gridX(sq.x) + ',' + gridY(sq.y) + ')');

        var color = colorMap[sq.id] || '#999';
        var offset = gridGap / 2;

        // Background shape
        if (sq.irregular && sq.path) {
          var bg = document.createElementNS(ns, 'path');
          bg.setAttribute('d', sq.path);
          bg.setAttribute('transform', 'translate(' + offset + ',' + offset + ') scale(' + scaleFactor + ')');
          bg.setAttribute('fill', color);
          bg.setAttribute('class', 'square-bg');
          g.appendChild(bg);
        } else {
          var bg = document.createElementNS(ns, 'rect');
          bg.setAttribute('x', offset);
          bg.setAttribute('y', offset);
          bg.setAttribute('width', blockSize);
          bg.setAttribute('height', blockSize);
          bg.setAttribute('fill', color);
          bg.setAttribute('class', 'square-bg');
          g.appendChild(bg);
        }

        // Label
        var label = document.createElementNS(ns, 'text');
        label.setAttribute('x', offset + 5);
        label.setAttribute('y', offset + 16);
        label.setAttribute('class', 'square-label');
        label.textContent = sq.abbreviation;
        g.appendChild(label);

        // Name
        var name = document.createElementNS(ns, 'text');
        name.setAttribute('x', offset + 5);
        name.setAttribute('y', offset + blockSize - 5);
        name.setAttribute('class', 'square-name');
        name.textContent = sq.name;
        g.appendChild(name);

        svg.appendChild(g);
      });
    })();
  </script>
</body>
</html>`;
}
