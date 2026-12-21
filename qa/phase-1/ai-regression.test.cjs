// Build mcp-server, then run node --test qa/phase-1/ai-regression.test.cjs.
// No API key, database, browser or live AI provider is needed.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const { test } = require("node:test");
const { compileFunction } = require("node:vm");

const root = resolve(__dirname, "../..");
const fromMcp = createRequire(resolve(root, "mcp-server/package.json"));
const { Client } = fromMcp("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = fromMcp("@modelcontextprotocol/sdk/client/stdio.js");
const ts = fromMcp("typescript");

// Keep frontend aliases local to the module being tested.
function loadFeature(path) {
  const filename = resolve(root, "frontend/src/features", path);
  const fromFeature = createRequire(filename);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  });
  const feature = {};
  const dependencies = (name) =>
    name === "@market" ? fromMcp("./dist/market-engine.js") : fromFeature(name);
  compileFunction(outputText, ["exports", "require"], { filename })(feature, dependencies);
  return feature;
}

const loadParser = () => loadFeature("ai-assistant/types.ts");

test("AI-02 simulate_business rejects tickets below one đồng and accepts the lower bound", async (t) => {
  const client = new Client({ name: "qa-finance", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [resolve(root, "mcp-server/dist/index.js")],
    env: {},
  }));
  const simulate = (ticket) => client.callTool({
    name: "simulate_business",
    arguments: { ticket, capital: 1, rent: 1, payroll: 0, other: 0, cost: 0, orders: 100, days: 20 },
  });
  for (const price of [0, 0.5, 0.999]) {
    const result = await simulate(price);
    assert.equal(result.isError, true, `ticket ${price} must return a tool error`);
    assert.ok(result.content[0].text.trim() && result.content[0].text.trim() !== "null");
  }
  const valid = await simulate(1);
  assert.ok(!valid.isError);
  assert.equal(JSON.parse(valid.content[0].text).breakEven, 50_000);
});

test("FIN-B1 simulate_business preserves both exact thresholds and ±1 order or đồng", async (t) => {
  const client = new Client({ name: "qa-break-even", version: "1" });
  t.after(() => client.close());
  await client.connect(new StdioClientTransport({
    command: process.execPath, args: [resolve(root, "mcp-server/dist/index.js")], env: {},
  }));
  for (const [rent, payroll, fixedOther, threshold] of [[20.1, 25.3, 10.1, 37], [20.2, 25.4, 11.4, 38]]) {
    for (const [expenseDelta, orderDelta] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const other = (fixedOther * 1e6 + expenseDelta) / 1e6;
      const response = await client.callTool({
        name: "simulate_business",
        arguments: { capital: 800, rent, payroll, other, ticket: 100000, cost: 50, days: 30, orders: threshold + orderDelta },
      });
      assert.ok(!response.isError);
      const data = JSON.parse(response.content[0].text);
      assert.equal(data.breakEven, threshold + Number(expenseDelta > 0));
      const profit = 1500000 * orderDelta - expenseDelta;
      assert.equal(data.scenarios[1].profit, profit);
      assert.equal(data.scenarios[1].payback, profit > 0 ? 8e8 / profit : null);
    }
  }
});

const mark = (lng, lat) => ({ type: "markSite", lng, lat });
// Stable points from the Hanoi grid. The south-west corner lies in the
// rectangular viewport but outside all 126 wards in the July 2025 boundaries.
const first = mark(105.859408, 20.976078);
const second = mark(105.7400855, 21.044021);
const outside = mark(105.28, 20.54);
const other = { type: "clearBuffer" };

test("AI-01 bind pins to verified tool order, including multi-industry replies", () => {
  const { bindRankedSites } = loadParser();
  const unverified = mark(105.84, 21.03);
  const reply = [second, other, unverified, first];
  assert.deepEqual(bindRankedSites(reply, []), [other]);
  assert.deepEqual(bindRankedSites(reply, [[]]), [other]);
  assert.deepEqual(bindRankedSites([], [[first, second]]), [first, second]);
  assert.deepEqual(bindRankedSites(reply, [[first, second]]), [other, first, second]);
  assert.deepEqual(bindRankedSites(reply, [[first], [second], [first]]), [other, first, second]);
  assert.deepEqual(bindRankedSites([second], [[first], [second]]), [second]);
});

test("AI-03 rejects out-of-area and malformed markers while preserving valid commands", () => {
  const { parseMapAiActions } = loadParser();
  assert.deepEqual(
    parseMapAiActions([outside, first, mark(106.7, 10.75), mark(21, 105), mark(NaN, 21), other, second]),
    [first, other, second],
  );
});

test("AI-03 keeps the first occurrence in rank order in a new reply and during replay", () => {
  const { parseAiAssistantReply, parseMapAiActions } = loadParser();
  const actions = [first, other, { ...first }, second, { ...second }, outside];
  const expected = [first, other, second];
  const response = JSON.stringify({ answerMarkdown: "Hai vị trí", mapActions: actions });
  assert.deepEqual(parseAiAssistantReply(response).mapActions, expected);
  assert.deepEqual(parseMapAiActions(actions), expected);
  assert.deepEqual(parseMapAiActions(expected), expected);

  // Invalid and duplicate entries must not consume any of the ten pin slots.
  const points = Array.from({ length: 11 }, (_, i) => mark(105.84 + i * 0.001, 21.03));
  const repeated = points.flatMap((p) => [p, outside, { ...p }]);
  assert.deepEqual(parseMapAiActions([...repeated, other]), [...points.slice(0, 10), other]);
});

test("AI-01 repeated sites in different tables share one number despite rounded coordinates", () => {
  const { bindRankedSites, withSiteLabels } = loadParser();
  const rows = [second, first, second].map(({ lng, lat }) =>
    ({ lng: +lng.toFixed(5), lat: +lat.toFixed(5), cells: ["Ngành"] }));
  const visuals = [{ type: "table", rows: rows.slice(0, 2) }, { type: "table", rows: rows.slice(2) }];
  const actions = bindRankedSites([], [[first], [second]], visuals);
  assert.deepEqual(actions, [second, first]);
  const labels = withSiteLabels(visuals, actions).flatMap((v) => v.rows.map((row) => row.cells[0]));
  assert.deepEqual(labels, ["Ghim 1 · Ngành", "Ghim 2 · Ngành", "Ghim 1 · Ngành"]);
  assert.equal(rows[0].cells[0], "Ngành");
});

test("Selecting an AI table row highlights just that site and preserves nearby pin numbers", () => {
  const { withSiteLabels } = loadParser();
  const { showSites } = loadFeature("market-research/overlay.ts");
  const adjacent = mark(first.lng + 0.00003, first.lat);
  const pins = [first, adjacent, second];
  const points = pins.map(({ lng, lat }) => [lng, lat]);
  const rows = [
    { cells: ["A"], lng: adjacent.lng, lat: adjacent.lat },
    { cells: ["B"], lng: +second.lng.toFixed(4), lat: +second.lat.toFixed(4) },
  ];
  const [table] = withSiteLabels([{ type: "table", rows }], pins);
  for (const [i, row] of table.rows.entries()) {
    const focus = { at: [row.lng, row.lat], label: rows[i].cells[0] };
    const { features } = showSites(points, focus);
    assert.equal(features.length, 3);
    assert.deepEqual(features[0].geometry.coordinates, points[i + 1]);
    assert.equal(features[0].properties.label, String(i + 2));
    assert.equal(features[0].properties.focusLabel, focus.label);
    assert.ok(features.slice(1).every((site) => !site.properties.focusLabel));
  }
  const standalone = showSites([], { at: points[0], label: "A" });
  assert.equal(standalone.features.length, 1);
  assert.equal(standalone.features[0].properties.focusLabel, "A");
  assert.deepEqual(showSites(points).features.map((site) => site.properties.label), ["1", "2", "3"]);
});
