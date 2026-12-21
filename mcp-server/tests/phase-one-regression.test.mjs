import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { cellToBoundary, gridDisk } from "h3-js";
import { assumptions, countPolygonOutlets, loadHanoiMarket, loadMarketGrid, marketIncomeFilters, profiles, research, simulate } from "../dist/market-engine.js";

const meta = { periodStart: "2026-12-13", resolution: 8, source: "webgis_h3_v2" };
const central = "88415cb4e5fffff";
const neighbor = "88415cb433fffff";
const feature = (id, count = 1) => ({
  geometry: {
    type: "Polygon",
    coordinates: [cellToBoundary(id, true).map((p) => p.map((v) => Number(v.toFixed(6))))],
  },
  properties: {
    ...meta, h3Index: id,
    metrics: { poiCount: count, sectors: count ? { fnb: count } : {}, populationEst: 24032, incomeEst: 8000000 },
  },
});
function load(...items) {
  const ids = new Set(items.map((f) => f.properties.h3Index));
  let tile = 0;
  return loadMarketGrid([{ ...meta, cellCount: ids.size }], async () => ({ features: items.slice(tile, ++tile) }));
}
const search = {
  sector: "fnb", mode: "score", weights: profiles.fnb.weights,
  polygon: [], reference: null, minPopulation: 0, maxSupply: null,
};

test("FIN-B1 exact break-even, no spurious payback at zero profit, ±1 đồng", () => {
  for (const [rent, payroll, other, orders] of [[20.1, 25.3, 10.1, 37], [20.2, 25.4, 11.4, 38]]) {
    for (const delta of [-1, 0, 1]) {
      const result = simulate({
        ...assumptions, rent, payroll, orders, other: (other * 1e6 + delta) / 1e6, ticket: 100000, cost: 50,
      });
      assert.equal(result.breakEven, orders + (delta === 1 ? 1 : 0));
      assert.equal(result.scenarios[1].profit, delta === 0 ? 0 : -delta);
      assert.equal(result.scenarios[1].payback, delta < 0 ? 800000000 : null);
    }
  }
});

// Expected IDs and coordinates are independent h3-py / PostGIS observations from the audit.
test("GIS-01 a valid border cell must not authorize a point outside Hanoi", async () => {
  const grid = await load(feature("8841437739fffff"), feature(central));
  const result = research(grid, { ...search, mode: "similar", reference: [105.66812305470636, 20.674736] });
  assert.equal(result.outsideHanoi, true);
  assert.equal(result.refCell, undefined);
  assert.equal(result.origin, undefined);
  assert.deepEqual(result.candidates, []);
});
test("GIS-02 missing positive category vs sparse zero counts", async () => {
  assert.equal((await load(feature(central, 0))).cells[0].supply.retail, 0);
  const bad = feature(central);
  delete bad.properties.metrics.sectors.fnb;
  await assert.rejects(load(bad));
  await assert.rejects(load(feature(central, 0.5)));
});
test("GIS-03 a rounded edge must not pick a different ID after reversing tiles", async () => {
  for (const ids of [[central, neighbor], [neighbor, central]]) {
    const grid = await load(...ids.map((id) => feature(id)));
    for (const reference of [[105.85601909919997, 21.02931348737592], [105.856019, 21.0293135]]) {
      assert.equal(research(grid, { ...search, reference }).refCell.id, central);
    }
  }
});
test("GIS-04 include the H3 center exactly on the western boundary", async () => {
  const grid = await load(feature(central, 1540));
  const w = 105.85138355887777;
  const region = (x) => [[x,21.0294],[105.852,21.0294],[105.852,21.0304],[x,21.0304]];
  const result = research(grid, { ...search, polygon: region(w) });
  assert.deepEqual([result.included, result.population, result.supply], [1, 24032, 1540]);
  assert.equal(research(grid, { ...search, polygon: region(w + 0.000001) }).included, 0);
});
test("GIS-05 never silently replace conflicting duplicates", async () => {
  const first = feature(central);
  const second = feature(central);
  assert.equal((await load(first, second)).cells.length, 1);
  second.properties.metrics.populationEst++;
  await assert.rejects(load(first, second));
  await assert.rejects(load(second, first));
  await assert.rejects(load(first, feature(central, 2)));
});
test("GIS-06 reject malformed IDs, wrong resolutions and mismatched rings", async () => {
  for (const id of ["bogus", "87415cb4effffff", neighbor]) {
    const bad = feature(central);
    bad.properties.h3Index = id;
    await assert.rejects(load(bad));
  }
  const reversed = feature(central);
  reversed.geometry.coordinates[0].reverse();
  assert.equal((await load(reversed)).cells[0].id, central);
});
test("UI-02 gap works without a score and remains independent of weights", async () => {
  const grid = await load(feature(central, 0), feature(neighbor, 10));
  const zero = { ...search, weights: [0, 0, 0, 0, 0] };
  const result = research(grid, { ...zero, mode: "gap", reference: [105.852, 21.03] });
  assert.deepEqual(result.candidates.map((r) => [r.cell.id, r.rank, r.score, r.similarity]), [[central, 5, null, null]]);
  assert.throws(() => research(grid, zero));
  assert.throws(() => research(grid, { ...zero, mode: "similar" }));
});
test("AI-01 the actual MCP schema exposes coordinate arrays to the AI host", async (t) => {
  const client = new Client({ name: "schema-test", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ["dist/index.js"], env: {} }));
  const tool = (await client.listTools()).tools.find((item) => item.name === "recommend_sites");
  assert.equal(tool.annotations.readOnlyHint, true);
  const fields = tool.inputSchema.properties;
  for (const point of [fields.polygon.items, fields.reference.anyOf.find((v) => v.type === "array")]) {
    assert.equal(point.items.type, "number");
    assert.equal(point.minItems, 2);
    assert.equal(point.maxItems, 2);
  }
  const result = await client.callTool({ name: tool.name, arguments: { sector: "retail", reference: [21, 105] } });
  assert.equal(result.isError, true);
});

test("FIN-C the threshold remains exact after JSON serialization", () => {
  const output = simulate({ ...assumptions, rent: 99999999, payroll: 0, other: 0, ticket: 7, cost: 99.99, days: 1 });
  assert.equal(JSON.parse(JSON.stringify(output)).breakEven, "142857141428571429");
});

test("NET-B malformed catalogs cannot masquerade as empty or fall back to an older period", async () => {
  const tile = () => assert.fail("No tile request expected");
  assert.deepEqual((await loadMarketGrid([], tile)).cells, []);
  const valid = { ...meta, cellCount: 1 };
  for (const periodStart of [undefined, "2026-02-29", "2026-13-01", 20261215]) {
    await assert.rejects(loadMarketGrid([valid, { ...valid, periodStart }], tile), /Kỳ dữ liệu/);
  }
});

test("GIS-03 rejoin only known estimates with the published ward containing the H3 center", async () => {
  const wards = gridDisk(central, 7).slice(0, 126).map((id) => ({
    geometry: { type: "Polygon", coordinates: [cellToBoundary(id, true)] },
    properties: { ...marketIncomeFilters, adminUnitId: id, incomePerCapitaMonthlyVnd: 10165000 },
  }));
  const missing = feature(neighbor);
  delete missing.properties.metrics.incomeEst;
  const fetchGrid = () => loadHanoiMarket(
    [{ ...meta, cellCount: 2 }], async () => ({ features: [feature(central), missing] }),
    async () => ({ features: wards }),
  );
  const grid = await fetchGrid();
  assert.deepEqual(grid.cells.map((c) => c.income), [10165000, null]);
  wards.pop();
  await assert.rejects(fetchGrid(), /thu nhập/);
});

test("GIS-01 count the original coordinates on the boundary and reject broken pages", async () => {
  const x = 105.8400004;
  const polygon = [[x, 21], [105.85, 21], [105.85, 21.01], [x, 21.01]];
  const rows = Array.from({ length: 101 }, (_, i) => ({
    id: String(i), lng: i ? x : x - 1e-7, lat: 21.005, sector: "fnb", category: "cafe",
  }));
  const fetch = (alter) => countPolygonOutlets(polygon, "fnb", async ({ p_offset: offset, p_limit: limit }) => {
    const page = { offset, limit, total: rows.length, items: rows.slice(offset, offset + limit) };
    if (offset) alter?.(page);
    return page;
  });
  assert.equal((await fetch()).total, 100);
  await assert.rejects(fetch((page) => page.items.pop()));
  await assert.rejects(fetch((page) => { page.items[0] = rows[1]; }));
  await assert.rejects(fetch((page) => { page.total++; }));
});
