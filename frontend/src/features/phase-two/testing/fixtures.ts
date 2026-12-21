// Chỉ dùng trong kiểm thử Node. Tất cả số liệu kinh doanh và vùng đi lại đều giả lập.
import { isDeepStrictEqual } from "node:util";
import type { Polygon } from "geojson";
import type {
  AreaOptions, Branch, CompetitionCell, CompetitionQuery, CoverageSummary,
  NetworkPlan, NetworkRequest, PhaseTwoPorts, ServiceArea,
} from "../contracts";

function rectangle(west: number, east: number): Polygon {
  return {
    type: "Polygon",
    coordinates: [[
      [west, 21.025], [east, 21.025], [east, 21.035], [west, 21.035], [west, 21.025],
    ]],
  };
}

// Không trả kết quả cố định cho truy vấn khác, tránh che lỗi truyền tham số giữa các mảng.
function checkRequest(actual: unknown, expected: unknown, signal: AbortSignal) {
  signal.throwIfAborted();
  if (!isDeepStrictEqual(actual, expected)) throw new Error("Không có mẫu cho truy vấn này.");
}

export function createPhaseTwoFixtures() {
  const source = { source: "synthetic", license: "test-only", periodStart: "2025-01-01" };
  const branches: Branch[] = [
    { id: "001", name: "Điểm thử A", brandId: "test", longitude: 105.84, latitude: 21.03 },
    { id: "002", name: "Điểm thử B", brandId: "test", longitude: 105.85, latitude: 21.03 },
  ];
  // Trước bước làm sạch. Dòng 3 trùng mã, dòng 4 đảo tọa độ. Giao dịch T2 bị lặp.
  const importRows = {
    branches: [
      ...branches, { ...branches[0] },
      { id: "003", name: "Điểm thử C", brandId: null, longitude: 21.03, latitude: 105.88 },
    ],
    customers: [{ id: "K1", branchId: "001", longitude: 105.841, latitude: 21.031 }],
    revenue: [
      { id: "T1", branchId: "001", periodStart: source.periodStart, amountVnd: 100000 },
      { id: "T2", branchId: "002", periodStart: source.periodStart, amountVnd: 200000 },
      { id: "T2", branchId: "002", periodStart: source.periodStart, amountVnd: 200000 },
    ],
  };
  // Một điểm có thể sát hai tuyến, mỗi tuyến chỉ tính điểm đó một lần.
  const streets = [
    { id: "S1", lengthMeters: 2000, poiIds: ["A", "B", "B", "C", "D", "E", "F"] },
    { id: "S2", lengthMeters: 1000, poiIds: ["B", "G", "H", "I"] },
    { id: "S3", lengthMeters: 0, poiIds: [] },
  ];
  const options: AreaOptions = {
    kind: "isochrone", travelMode: "walking", durationMinutes: 10, direction: "to-branch",
  };
  const serviceAreas: ServiceArea[] = [
    { ...source, options, branchId: "001", geometry: rectangle(105.835, 105.8475) },
    { ...source, options, branchId: "002", geometry: rectangle(105.8425, 105.855) },
  ];
  const coverage: CoverageSummary = {
    ...source,
    geometry: rectangle(105.835, 105.855),
    overlapGeometry: rectangle(105.8425, 105.8475),
    areaKm2: 2.301807,
    overlapKm2: 0.575452,
    byBranch: branches.map(({ id }) => ({ branchId: id, exclusiveKm2: 0.863177, overlapKm2: 0.575452 })),
    estimatedPopulation: 1000,
    estimatedHouseholds: 250,
    estimatedIncomeMonthlyVnd: null,
  };
  // Chỉ số và tâm ô H3 thật (cấp 8). Ba trường hợp đếm được, bằng 0, thiếu dữ liệu.
  const competition: CompetitionCell[] = [
    { h3Index: "88415cb431fffff", areaKm2: 0.806919, competitorCount: 3 },
    { h3Index: "88415cb43dfffff", areaKm2: 0.806866, competitorCount: 0 },
    { h3Index: "88415cb42dfffff", areaKm2: 0.806666, competitorCount: null },
  ];
  const competitionQuery: CompetitionQuery = {
    ...source, resolution: 8, sector: "fnb", excludedBrandId: "test",
    h3Indexes: competition.map(({ h3Index }) => h3Index),
  };
  const networkRequest: NetworkRequest = {
    areas: serviceAreas,
    coverage,
    competitionQuery,
    candidates: [
      { ...competition[0], center: [105.869925, 21.027544], population: 250, incomeMonthlyVnd: 6000000, accessibility: 0.7 },
      { ...competition[1], center: [105.879196, 21.026364], population: 350, incomeMonthlyVnd: 7000000, accessibility: 0.8 },
      { ...competition[2], center: [105.90321, 21.030845], population: null, incomeMonthlyVnd: null, accessibility: null },
    ],
    weights: { population: 30, income: 20, competition: 25, accessibility: 25 },
    limit: 1,
  };
  const candidate = networkRequest.candidates[1];
  const networkPlan: NetworkPlan = {
    recommendations: [{
      h3Index: candidate.h3Index, center: candidate.center, score: 80,
      additionalPopulation: 300, reason: "Ít cạnh tranh và tiếp cận thêm dân cư ngoài vùng hiện hữu.",
    }],
    populationBefore: 1000,
    populationAfter: 1300,
  };

  const ports: PhaseTwoPorts = {
    async listBranches(signal) {
      signal.throwIfAborted();
      return structuredClone(branches);
    },
    async getServiceArea(point, query, signal) {
      checkRequest(query, options, signal);
      const index = branches.findIndex((branch) => branch.id === point.id &&
        branch.longitude === point.longitude && branch.latitude === point.latitude);
      return structuredClone(serviceAreas[index] ?? null);
    },
    async getCoverage(areas, periodStart, signal) {
      checkRequest([areas, periodStart], [serviceAreas, source.periodStart], signal);
      return structuredClone(coverage);
    },
    async getCompetition(query, signal) {
      checkRequest(query, competitionQuery, signal);
      return structuredClone(competition);
    },
    async optimizeNetwork(request, signal) {
      checkRequest(request, networkRequest, signal);
      return structuredClone(networkPlan);
    },
  };

  // Tách dữ liệu trả cho người viết test khỏi bản chuẩn mà các hàm ở trên dùng để đối chiếu.
  return {
    ports,
    ...structuredClone({
      importRows, streets, branches, serviceAreas, coverage,
      competitionQuery, competition, networkRequest, networkPlan,
    }),
  };
}
