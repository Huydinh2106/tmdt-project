import assert from "node:assert/strict";
import test from "node:test";
import { canCompareAreas, parseBranch } from "../contracts.ts";
import { createPhaseTwoFixtures } from "./fixtures.ts";

test("DL giữ số 0 đầu và không chuyển tiếp trường ngoài hợp đồng", () => {
  const { branches, importRows } = createPhaseTwoFixtures();
  const [branch] = branches;
  const valid = importRows.branches.map(parseBranch).filter(Boolean);
  assert.equal(valid.length, 3);
  assert.deepEqual([...new Map(valid.map((row) => [row.id, row])).values()], branches);
  assert.deepEqual(parseBranch({ ...branch, id: " 001 ", customerId: "private" }), branch);
  assert.equal(parseBranch({ ...branch, brandId: null })?.id, "001");
  for (const invalid of [null, {}, [], { ...branch, id: 1 }, { ...branch, name: " " },
    { ...branch, longitude: NaN }, { ...branch, latitude: null },
    { ...branch, longitude: branch.latitude, latitude: branch.longitude }]) {
    assert.equal(parseBranch(invalid), null);
  }
});

test("CL từ chối trùng chi nhánh, khác kỳ, nguồn hoặc tham số di chuyển", () => {
  const { serviceAreas: [a, b] } = createPhaseTwoFixtures();
  assert.equal(canCompareAreas([]), false);
  assert.equal(canCompareAreas([a]), false);
  assert.equal(canCompareAreas([a, b]), true);
  for (const mismatch of [a, { ...b, periodStart: "2024-01-01" }, { ...b, source: "other" },
    { ...b, options: { ...b.options, durationMinutes: 5 } },
    { ...b, options: { ...b.options, direction: "from-branch" } },
    { ...b, options: { ...b.options, travelMode: "car" } }]) {
    assert.equal(canCompareAreas([a, mismatch]), false);
  }
  const options = { kind: "buffer", radiusMeters: 500 };
  assert.equal(canCompareAreas([a, { ...b, options }]), false);
  assert.equal(canCompareAreas([{ ...a, options }, { ...b, options }]), true);
});

test("Ghép DL, VT, CL và TM với ML qua đúng mã chi nhánh và ô H3", async () => {
  const { ports, serviceAreas, competitionQuery, networkRequest } = createPhaseTwoFixtures();
  const { signal } = new AbortController();
  const branches = await ports.listBranches(signal);
  const areas = await Promise.all(branches.map(
    (branch) => ports.getServiceArea(branch, serviceAreas[0].options, signal),
  ));
  assert.equal(canCompareAreas(areas), true);
  assert.deepEqual(areas.map((area) => area.branchId), branches.map((branch) => branch.id));
  const coverage = await ports.getCoverage(areas, competitionQuery.periodStart, signal);
  const exclusive = coverage.byBranch.reduce((sum, item) => sum + item.exclusiveKm2, 0);
  assert.ok(Math.abs(coverage.areaKm2 - exclusive - coverage.overlapKm2) < 0.000002);
  const competition = await ports.getCompetition(competitionQuery, signal);
  assert.deepEqual(competition.map((cell) => cell.competitorCount), [3, 0, null]);
  const candidates = networkRequest.candidates.map((candidate) => {
    const cell = competition.find((item) => item.h3Index === candidate.h3Index);
    assert.ok(cell);
    return { ...candidate, ...cell };
  });
  const plan = await ports.optimizeNetwork({ ...networkRequest, areas, coverage, candidates }, signal);
  assert.equal(plan.populationBefore, coverage.estimatedPopulation);
  assert.equal(plan.populationAfter - plan.populationBefore,
    plan.recommendations.reduce((sum, item) => sum + item.additionalPopulation, 0));
});

test("Phân biệt không có tuyến, lỗi truy vấn và yêu cầu bị hủy", async () => {
  const { ports, serviceAreas, branches, competitionQuery } = createPhaseTwoFixtures();
  const controller = new AbortController();
  const { signal } = controller;
  const unknown = { ...branches[0], id: "unknown" };
  assert.equal(await ports.getServiceArea(unknown, serviceAreas[0].options, signal), null);
  await assert.rejects(ports.getCompetition({ ...competitionQuery, resolution: 9 }, signal), /Không có mẫu/);
  controller.abort();
  await assert.rejects(ports.listBranches(signal), { name: "AbortError" });
});
