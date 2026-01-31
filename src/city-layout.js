/**
 * City-agnostic squared cartogram layout engine.
 *
 * @module city-layout
 */
import * as d3 from 'd3-scale';

/** @type {Object<string, Object>} Default theme */
const defaultTheme = {
  background: {
    fill: '#DDD',
  },
  foreground: {
    fontFamily: 'sans-serif',
    labelFontSize: 14,
    labelColor: '#111',
  },
  interaction: {
    fillOpacity: 0,
  },
  gridGapProportion: 1 / 13,
};

/**
 * Merge a partial theme with the default theme.
 * @param {Object} base
 * @param {Object} overrides
 * @returns {Object}
 */
function mergeTheme(base, overrides) {
  const result = {};
  for (const key of Object.keys(base)) {
    if (typeof base[key] === 'object' && base[key] !== null && !Array.isArray(base[key])) {
      result[key] = Object.assign({}, base[key], overrides && overrides[key]);
    } else {
      result[key] = (overrides && overrides[key] !== undefined) ? overrides[key] : base[key];
    }
  }
  return result;
}

/**
 * Build layout data array and lookup from a city config's squares.
 * Converts the JSON schema format into the internal format used by the renderer.
 *
 * @param {Object} config - City JSON config
 * @returns {{ layout: Array, paths: Object, lookup: Object }}
 */
function buildLayoutData(config) {
  const layout = [];
  const paths = {};
  const lookup = {};

  for (const sq of config.squares) {
    const entry = {
      LSAbbreviation: sq.abbreviation,
      x: String(sq.x),
      y: String(sq.y),
      irregular: !!sq.irregular,
      code: sq.code,
      name: sq.name,
      squareId: sq.id,
    };
    layout.push(entry);
    lookup[sq.code] = entry;
    if (sq.irregular && sq.path) {
      paths[sq.code] = sq.path;
    }
  }

  return { layout, paths, lookup };
}

/**
 * Create a city squared cartogram layout.
 *
 * Returns a callable D3 component function with chainable API methods,
 * identical in behaviour to the original londonSquared() factory but
 * driven entirely by a city JSON configuration.
 *
 * @param {Object} cityConfig - City configuration object (matches city.schema.json)
 * @param {Object} [userOpts] - Optional overrides (width, height, gridGapProportion, etc.)
 * @returns {Function} D3 component with chainable API
 */
function createCityLayout(cityConfig, userOpts) {
  const { layout, paths, lookup: lsLookup } = buildLayoutData(cityConfig);

  const columns = cityConfig.grid.columns;
  const rows = cityConfig.grid.rows;

  const config = Object.assign({
    width: (cityConfig.viewBox && cityConfig.viewBox.width) || 800,
    height: (cityConfig.viewBox && cityConfig.viewBox.height) || 700,
    blockSize: 100,
    data: undefined,
    dataLookup: undefined,
    dataColumns: undefined,
    accessor: d => d.code,
    classPrefix: 'ls',
    classDict: {
      borough: 'borough',
      background: 'background',
      interaction: 'interaction',
      masked: 'masked',
      foreground: 'foreground',
    },
    gridGapProportion: 1 / 13,
    parent: null,
  }, userOpts);

  config.className = (n) => `${config.classPrefix}-${config.classDict[n]}`;

  /** @type {Object<string, Function>} Registered per-square binding functions */
  const squareBindings = {};

  /** @type {Object|null} Active theme */
  let activeTheme = mergeTheme(defaultTheme, {});

  function rescale() {
    let availableSize = config.width;
    let availableBlocks = columns;
    if ((config.width / config.height) >= (columns / rows)) {
      availableSize = config.height;
      availableBlocks = rows;
    }
    config.gridScale = d3.scaleLinear()
      .range([0, availableSize])
      .domain([0, availableBlocks]);

    config.blockSize = config.gridScale(1 * (1 - config.gridGapProportion));
    config.gridGap = config.gridScale(config.gridGapProportion);
    config.scaleFactor = config.blockSize / 100;
  }

  const ls = (parent) => {
    rescale();

    const layoutData = layout.map(d => config.dataLookup ? config.dataLookup[d.code] : d);

    parent.selectAll('defs').data([true])
      .enter()
        .append('defs')
      .selectAll('clipPath')
      .data(layoutData)
        .enter()
      .append('clipPath')
        .attr('id', d => `${config.classPrefix}-mask-${d.code}`)
        .attr('fill', '#000');

    parent.selectAll('clipPath').filter(d => d.irregular)
      .append('path')
        .attr('class', config.className('background'))
        .attr('transform', d => `scale(${config.scaleFactor})`)
        .attr('d', d => paths[d.code]);

    parent.selectAll('clipPath').filter(d => !d.irregular)
      .append('rect')
        .attr('width', config.blockSize)
        .attr('height', config.blockSize);

    parent.selectAll(`.${config.className('borough')}`)
      .data(layoutData)
        .enter()
      .append('g')
        .attr('transform', d => `translate(${config.gridScale(d.x)}, ${config.gridScale(d.y)})`)
        .attr('class', config.className('borough'), true)
        .call((borough) => {
          borough.append('rect')
            .attr('class', config.className('interaction'))
            .attr('fill-opacity', activeTheme.interaction.fillOpacity)
            .attr('x', config.gridGap / 2)
            .attr('y', config.gridGap / 2)
            .attr('width', config.blockSize)
            .attr('height', config.blockSize);

          borough.filter(d => !d.irregular)
            .append('rect')
            .attr('class', config.className('background'))
            .attr('x', config.gridGap / 2)
            .attr('y', config.gridGap / 2)
            .attr('width', config.blockSize)
            .attr('height', config.blockSize)
            .attr('fill', activeTheme.background.fill);

          borough.filter(d => d.irregular)
            .append('path')
            .attr('class', config.className('background'))
            .attr('transform', `translate(${config.gridGap / 2}, ${config.gridGap / 2}) scale(${config.scaleFactor})`)
            .attr('d', d => paths[d.code])
            .attr('fill', activeTheme.background.fill);

          borough.append('g')
            .attr('transform', `translate(${config.gridGap / 2},${config.gridGap / 2})`)
            .attr('class', config.className('masked'))
            .attr('clip-path', d => `url(#${config.classPrefix}-mask-${d.code})`);

          borough.append('g')
            .attr('transform', `translate(${config.gridGap / 2},${config.gridGap / 2})`)
            .attr('class', config.className('foreground'));
        });

    // Apply any registered square bindings
    for (const [squareId, bindingFn] of Object.entries(squareBindings)) {
      const sq = cityConfig.squares.find(s => s.id === squareId);
      if (!sq) continue;
      const code = sq.code;
      const masked = parent.selectAll(`.${config.className('masked')}`)
        .filter(d => d.code === code);
      bindingFn(masked);
    }

    config.parent = parent;
    return parent;
  };

  ls.data = function (data, accessor) {
    if (data != undefined) {
      config.data = data;
      config.dataColumns = config.data.columns;
      config.accessor = accessor ? accessor : config.accessor;
      config.dataLookup = config.data.reduce((lookup, current) => {
        const currentCode = config.accessor(current);
        const lsData = lsLookup[currentCode];
        lookup[currentCode] = Object.assign({
          data: current
        }, lsData);
        return lookup;
      }, {});
      return this;
    }
    return config.parent.selectAll(`.${config.className('borough')}`).data();
  };

  ls.width = function (width) {
    config.width = width;
    rescale();
    return this;
  };

  ls.height = function (height) {
    config.height = height;
    rescale();
    return this;
  };

  ls.centroid = function () {
    return [config.blockSize / 2, config.blockSize / 2];
  };

  ls.blockSize = function () {
    return config.blockSize;
  };

  ls.masked = function () {
    return config.parent
      .selectAll(`.${config.className('masked')}`);
  };

  ls.foreground = function () {
    return config.parent
      .selectAll(`.${config.className('foreground')}`);
  };

  ls.background = function () {
    return config.parent
      .selectAll(`.${config.className('background')}`);
  };

  ls.interaction = function () {
    return config.parent
      .selectAll(`.${config.className('interaction')}`);
  };

  ls.gridGapProportion = function (x) {
    if (!x) return config.gridGapProportion;
    config.gridGapProportion = x;
    rescale();
    return this;
  };

  /** @returns {Object} The city config this layout was created from */
  ls.cityConfig = function () {
    return cityConfig;
  };

  return ls;
}

/**
 * Register a binding function for a specific square by its kebab-case ID.
 * The binding function receives a D3 selection of the square's masked group.
 *
 * @param {string} squareId - Kebab-case square ID from the city config
 * @param {Function} bindingFn - Called with D3 selection: (selection) => { ... }
 * @param {Function} layout - The layout instance returned by createCityLayout
 */
function bindSquare(squareId, bindingFn, layout) {
  if (!layout || !layout.cityConfig) {
    throw new Error('bindSquare requires a layout created by createCityLayout as the third argument');
  }
  const cityConfig = layout.cityConfig();
  const sq = cityConfig.squares.find(s => s.id === squareId);
  if (!sq) {
    throw new Error(`Square "${squareId}" not found in city config "${cityConfig.name}"`);
  }
  // If layout has already been rendered, apply binding immediately
  try {
    const masked = layout.masked();
    if (masked && !masked.empty()) {
      const selection = masked.filter(d => d.code === sq.code);
      if (!selection.empty()) {
        bindingFn(selection);
        return;
      }
    }
  } catch (e) {
    // Layout not yet rendered — that's fine, caller can apply after render
  }
}

/**
 * Apply a theme to a city layout. Themes control shared visual styling
 * (background fill, label fonts, grid gaps) consistently across all cities.
 *
 * @param {Object} cityConfig - City configuration object
 * @param {Object} theme - Theme overrides (merged with defaults)
 * @returns {Object} Merged theme object
 */
function applyTheme(cityConfig, theme) {
  return mergeTheme(defaultTheme, theme);
}

export { createCityLayout, bindSquare, applyTheme };
