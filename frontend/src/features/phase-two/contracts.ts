import type { MultiPolygon, Polygon } from "geojson";
import type { BufferDemographicsSummary } from "@/features/buffer/types";
import type { H3DatasetOption } from "@/features/h3/types";

/** DL chỉ bàn giao các điểm đã định vị. Giữ mã dạng chuỗi, kể cả số 0 đầu. */
export type Branch = {
  id: string;
  name: string;
  brandId: string | null;
  longitude: number;
  latitude: number;
};

/** Chọn đúng các trường cần chuyển tiếp, kể cả khi nguồn có dữ liệu khách hàng. */
export function parseBranch(value: unknown): Branch | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { id, name, brandId, longitude, latitude } = value as Record<string, unknown>;
  if (
    typeof id !== "string" || !id.trim() ||
    typeof name !== "string" || !name.trim() ||
    (brandId !== null && (typeof brandId !== "string" || !brandId.trim())) ||
    typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
    typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > 90
  ) return null;
  return { id: id.trim(), name: name.trim(), brandId: brandId?.trim() ?? null, longitude, latitude };
}

type DataSource = { source: string; license: string; periodStart: string };
type AreaGeometry = Polygon | MultiPolygon; // EPSG:4326, [kinh độ, vĩ độ]

export type AreaOptions =
  | { kind: "buffer"; radiusMeters: number }
  | {
      kind: "isochrone";
      travelMode: "walking" | "motorbike" | "car";
      direction: "to-branch" | "from-branch";
      durationMinutes: number;
    };

export type ServiceArea = DataSource & {
  branchId: string;
  options: AreaOptions;
  geometry: AreaGeometry;
};

/** CL chỉ so các chi nhánh khác nhau với cùng bộ tham số. */
export function canCompareAreas(areas: readonly ServiceArea[]): boolean {
  if (areas.length < 2 || new Set(areas.map((a) => a.branchId)).size !== areas.length) return false;
  const first = areas[0];
  const ref = first.options;
  return areas.every(({ options, periodStart, source }) => {
    if (periodStart !== first.periodStart || source !== first.source) return false;
    if (ref.kind === "buffer") {
      return options.kind === "buffer" && Number.isFinite(ref.radiusMeters) &&
        ref.radiusMeters > 0 && options.radiusMeters === ref.radiusMeters;
    }
    return options.kind === "isochrone" && options.direction === ref.direction &&
      options.travelMode === ref.travelMode && Number.isFinite(ref.durationMinutes) &&
      ref.durationMinutes > 0 && options.durationMinutes === ref.durationMinutes;
  });
}

export type CoverageSummary = DataSource & Pick<BufferDemographicsSummary,
  "estimatedPopulation" | "estimatedHouseholds" | "estimatedIncomeMonthlyVnd"
> & {
  geometry: AreaGeometry;
  areaKm2: number;
  // Phần được ít nhất hai chi nhánh phục vụ, tính một lần cả khi có giao ba.
  overlapGeometry: AreaGeometry | null;
  overlapKm2: number;
  byBranch: { branchId: string; exclusiveKm2: number; overlapKm2: number }[];
};

export type CompetitionQuery = DataSource & Pick<H3DatasetOption, "resolution"> & {
  sector: string;
  excludedBrandId: string | null;
  h3Indexes: readonly string[];
};

export type CompetitionCell = {
  h3Index: string;
  areaKm2: number;
  competitorCount: number | null; // 0 là đã đếm, null là chưa có dữ liệu
};

export type NetworkCandidate = CompetitionCell & {
  center: [longitude: number, latitude: number];
  population: number | null;
  incomeMonthlyVnd: number | null;
  accessibility: number | null; // 0 đến 1
};

export type NetworkRequest = {
  areas: readonly ServiceArea[];
  competitionQuery: CompetitionQuery;
  coverage: CoverageSummary;
  candidates: readonly NetworkCandidate[];
  weights: { population: number; income: number; competition: number; accessibility: number };
  limit: number;
};

export type NetworkPlan = {
  recommendations: (Pick<NetworkCandidate, "h3Index" | "center"> & {
    score: number;
    additionalPopulation: number | null;
    reason: string;
  })[];
  populationBefore: number | null;
  populationAfter: number | null;
};

/** Mỗi repository cung cấp hàm tương ứng. Phân quyền bằng phiên và RLS tại nguồn. */
export interface PhaseTwoPorts {
  listBranches(signal: AbortSignal): Promise<Branch[]>;
  // null khi không có tuyến. Lỗi nguồn dữ liệu phải được chuyển thành lỗi truy vấn.
  getServiceArea(
    point: Pick<Branch, "id" | "longitude" | "latitude">,
    options: AreaOptions,
    signal: AbortSignal,
  ): Promise<ServiceArea | null>;
  getCoverage(areas: readonly ServiceArea[], periodStart: string, signal: AbortSignal): Promise<CoverageSummary>;
  getCompetition(query: CompetitionQuery, signal: AbortSignal): Promise<CompetitionCell[]>;
  optimizeNetwork(request: NetworkRequest, signal: AbortSignal): Promise<NetworkPlan>;
}
