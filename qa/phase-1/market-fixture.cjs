// Browser-only test data: real H3 geometry around Hanoi, entirely synthetic values.
// Run after npm ci in mcp-server. Nothing is sent to Supabase.
const { createRequire } = require('node:module');
const { resolve } = require('node:path');
const { latLngToCell, gridDisk, cellToBoundary } =
  createRequire(resolve(__dirname, '../../mcp-server/package.json'))('h3-js');

const collection = (features = []) => ({ type: 'FeatureCollection', features });
const polygon = (id, properties, ring) => ({
  id,
  type: 'Feature',
  properties,
  geometry: { type: 'Polygon', coordinates: [ring] },
});
const dataset = { source: 'webgis_h3_v2', periodStart: '2025-12-01', resolution: 8 };
const boundaries = [20.53, 20.85, 21.02, 21.18, 21.42];
const tiles = boundaries.slice(1).map(() => collection());
const ids = gridDisk(latLngToCell(21.02, 105.84, 8), 2);
ids.forEach((id, i) => {
  const ring = cellToBoundary(id, true);
  const sectors = {
    fnb: i < 10 ? 0 : i, retail: i % 4, education: i % 3,
    health: i % 5, finance: i % 6, anchor: i % 2,
  };
  const feature = polygon(id, {
    ...dataset,
    h3Index: id,
    metrics: {
      sectors, poiCount: Object.values(sectors).reduce((a, b) => a + b),
      populationEst: 16000 - i * 250, incomeEst: 15000000 - i * 100000,
    },
  }, ring);
  const latitudes = ring.map(([,lat]) => lat);
  tiles.forEach((tile, j) => {
    if (Math.max(...latitudes) >= boundaries[j] && Math.min(...latitudes) <= boundaries[j+1])
      tile.features.push(feature);
  });
});

const income = collection(gridDisk(ids[0], 7).slice(0, 126).map((id, i) =>
  polygon(id, {
    adminUnitId: id, periodStart: '2025-07-01',
    source: require('../../frontend/src/features/demographics/hanoi-wards.json').source,
    incomePerCapitaMonthlyVnd: 15000000 - i * 100000,
  }, cellToBoundary(id, true))));
process.stdout.write(JSON.stringify({
  income,
  meta: [{ ...dataset, cellCount: ids.length }],
  tiles,
  wards: collection([polygon('qa', { name: 'Phường QA' }, [
    [105.78, 20.95], [105.92, 20.95], [105.92, 21.09], [105.78, 21.09], [105.78, 20.95],
  ])]),
}));
