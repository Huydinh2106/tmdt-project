import assert from "node:assert/strict";
import test from "node:test";
import { cellToBoundary } from "h3-js";
import {
  assumptions,
  contains,
  polygonOutlets,
  loadMarketGrid,
  polygonError,
  profiles,
  research,
  sectors,
  simulate,
} from "../dist/market-engine.js";

const cell = (id, x, population, income, fnb) => ({
  id,
  center: [x, 21],
  ring: [
    [x - 0.1, 20.9],
    [x + 0.1, 20.9],
    [x + 0.1, 21.1],
    [x - 0.1, 21.1],
  ],
  population,
  income,
  supply: { fnb, retail: 1, education: 0, finance: 0, health: 0, anchor: 2 },
});
const grid = {
  period: "2026-01-01",
  cells: [
    cell("a", 105.5, 1000, 5e6, 0),
    cell("b", 105.75, 1000, 5e6, 0),
    cell("c", 106, 2000, 5e6, 10),
    cell("d", 106.25, 500, null, 2),
    cell("e", 106.5, null, 5e6, 2),
  ],
};
const query = {
  mode: "score",
  sector: "fnb",
  weights: profiles.fnb.weights,
  minPopulation: 0,
  maxSupply: null,
  reference: null,
  polygon: [],
};
test("all sector defaults are valid, scores stay bounded and missing metrics are excluded", () => {
  for (const sector of sectors) {
    const weights = profiles[sector].weights;
    assert.equal(
      weights.reduce((a, b) => a + b, 0),
      100,
    );
    const result = research(grid, { ...query, sector, weights });
    assert.equal(result.missing, 2);
    assert.equal(result.population, 4000);
    assert.equal(result.candidates.length, 3);
    for (const r of result.candidates) assert.ok(r.score >= 0 && r.score <= 100);
  }
});
test("custom weights change ranking, equal cells tie and zero-sum profiles fail", () => {
  const rank = (weights) => research(grid, { ...query, weights }).candidates;
  assert.equal(rank([1, 0, 0, 0, 0])[0].cell.id, "c");
  const candidates = rank([0, 0, 15, 0, 0]);
  assert.equal(candidates[0].cell.id, "a");
  assert.equal(candidates[0].score, candidates[1].score);
  assert.throws(() => rank([0, 0, 0, 0, 0]));
});
test("gap uses city per-capita benchmark even under filters, keeps observed zero and excludes oversupply", () => {
  const result = research(grid, { ...query, mode: "gap", maxSupply: 0 });
  assert.equal(result.candidates.length, 2);
  assert.equal(result.candidates[0].gap, 2.5);
  assert.equal(research(grid, { ...query, mode: "gap", sector: "health" }).candidates.length, 0);
  assert.equal(research(grid, { ...query, minPopulation: 4000 }).candidates.length, 0);
});
test("similarity needs a valid reference, omits itself and compares across polygon boundaries", () => {
  const q = { ...query, mode: "similar" };
  assert.equal(research(grid, q).candidates.length, 0);
  assert.equal(research(grid, { ...q, reference: [106.25, 21] }).candidates.length, 0);
  const result = research(grid, { ...q, reference: [105.5, 21], polygon: grid.cells[1].ring });
  assert.equal(result.included, 1);
  assert.equal(result.candidates[0].cell.id, "b");
  assert.equal(result.candidates[0].similarity, 100);
  assert.equal(result.sectorGaps.find((s) => s.sector === "fnb").relativeGap, 100);
  assert.ok(!result.sectorGaps.some((s) => s.sector === "health"));
});
test("polygon supports concavity and edges, rejects crossings, duplicate vertices and degenerate rings", () => {
  const ring = [
    [0, 0],
    [2, 0],
    [2, 2],
    [1, 1],
    [0, 2],
  ];
  assert.equal(polygonError(ring), "");
  assert.ok(contains(ring, [1, 0]));
  assert.ok(!contains(ring, [1, 1.5]));
  for (const v of [
    [
      [0, 0],
      [2, 2],
      [0, 2],
      [2, 0],
    ],
    [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
    ring.concat([[0, 0]]),
    [],
    [
      [0, 0],
      [0, 1],
      [NaN, 0],
    ],
  ])
    assert.ok(polygonError(v));
});
test("outlet counts respect the drawn boundary and suppress truncated results", () => {
  const polygon = grid.cells[0].ring;
  const point = (coordinates) => ({
    geometry: { type: "Point", coordinates },
    properties: { sector: "retail", category: "A" },
  });
  const data = { features: [point([105.5, 21]), point([105.5, 20.95]), point([106, 20.95])] };
  assert.deepEqual(polygonOutlets(data, polygon, "retail"), { total: 2, categories: [["A", 2]] });
  assert.equal(polygonOutlets({ features: Array(2000).fill({}) }, polygon, "retail"), null);
});
test("finance handles the example, non-profitable months, 100% cost and invalid inputs", () => {
  const result = simulate(assumptions);
  assert.equal(result.breakEven, 86);
  assert.equal(result.scenarios[1].profit, 56625000);
  assert.equal(result.scenarios[1].revenue, 202500000);
  assert.deepEqual(
    result.scenarios.map((r) => r.daily),
    [120, 150, 180],
  );
  assert.equal(simulate({ ...assumptions, cost: 100 }).breakEven, null);
  assert.equal(simulate({ ...assumptions, orders: 0 }).scenarios[1].payback, null);
  for (const patch of [{ days: 32 }, { ticket: 0 }, { rent: -1 }, { days: 1.5 }, { orders: NaN }, { cost: 101 }])
    assert.equal(simulate({ ...assumptions, ...patch }), null);
});
test("metadata pins one vintage and overlapping RPC tiles are deduplicated with full coverage required", async () => {
  const meta = { source: "webgis_h3_v2", resolution: 8, periodStart: "2026-01-01", cellCount: 1 };
  const item = {
    geometry: {
      type: "MultiPolygon",
      coordinates: [[cellToBoundary("88415cb4e5fffff", true)]],
    },
    properties: { ...meta, h3Index: "88415cb4e5fffff", metrics: { poiCount: 1, sectors: { fnb: 1 }, populationEst: 0 } },
  };
  const request = async (_, period) => {
    assert.equal(period, meta.periodStart);
    return { features: [item] };
  };
  const data = await loadMarketGrid([meta, { ...meta, periodStart: "2025-01-01" }], request);
  assert.equal(data.cells.length, 1);
  assert.equal(data.cells[0].population, 0);
  assert.equal(data.cells[0].income, null);
  assert.equal(data.cells[0].supply.retail, 0);
  await assert.rejects(loadMarketGrid([{ ...meta, cellCount: 2 }], request));
  await assert.rejects(loadMarketGrid([meta], async () => ({ features: [{}] })));
  await assert.rejects(loadMarketGrid([meta], async () => ({ features: Array(2000).fill(item) })));
  assert.equal((await loadMarketGrid([], request)).cells.length, 0);
});
