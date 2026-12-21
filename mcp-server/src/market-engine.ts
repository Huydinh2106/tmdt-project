// Pure calculations shared by the map and the read-only assistant.
import { Decimal } from "decimal.js";
import { cellToBoundary, cellToLatLng, getResolution, isValidCell, latLngToCell } from "h3-js";
import boundary from "./hanoi-boundary.json" with { type: "json" };

export type Point = [number, number];
export const sectors = ["fnb", "retail", "health", "education", "finance"] as const;
const supplyKeys = [...sectors, "anchor"] as const;
export type Sector = (typeof sectors)[number];
export const criteria = ["Dân số", "Thu nhập", "Ít cạnh tranh", "Tiện ích", "Ngành bổ trợ"];
export const profiles: Record<Sector, { name: string; weights: number[]; related: Sector[] }> = {
  fnb: { name: "Ăn uống", weights: [25, 20, 25, 15, 15], related: ["education", "retail"] },
  retail: { name: "Bán lẻ", weights: [35, 20, 25, 10, 10], related: ["fnb", "education"] },
  health: { name: "Y tế", weights: [40, 10, 25, 10, 15], related: ["retail", "education"] },
  education: { name: "Giáo dục", weights: [35, 25, 20, 10, 10], related: ["retail", "health"] },
  finance: { name: "Tài chính", weights: [15, 35, 20, 15, 15], related: ["retail", "fnb"] },
};

export type Cell = {
  id: string;
  center: Point;
  ring: Point[];
  population: number | null;
  income: number | null;
  supply: Record<Sector | "anchor", number>;
};
export type Dataset = { cells: Cell[]; period: string; hanoi?: { outside: Set<string> } };
export type Mode = "score" | "gap" | "similar";
export type Search = {
  sector: Sector;
  weights: number[];
  mode: Mode;
  reference: Point | null;
  polygon: Point[];
  minPopulation: number;
  maxSupply: number | null;
};

function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function nonnegative(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
}
export function isPoint(p: unknown): p is Point {
  return (
    Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90
  );
}

function parseCell(item: unknown, period: string): Cell | null {
  if (!record(item) || !record(item.properties) || !record(item.geometry)) return null;
  const { metrics, h3Index, resolution, periodStart, source } = item.properties;
  if (
    resolution !== 8 ||
    periodStart !== period ||
    source !== "webgis_h3_v2" ||
    typeof h3Index !== "string" || !/^[0-9a-f]{15}$/.test(h3Index) ||
    !isValidCell(h3Index) || getResolution(h3Index) !== 8 ||
    !record(metrics) ||
    !record(metrics.sectors) ||
    !Number.isSafeInteger(metrics.poiCount)
  )
    return null;
  const { coordinates, type } = item.geometry;
  if (!Array.isArray(coordinates) || coordinates.length !== 1) return null;
  const ring: unknown =
    type === "MultiPolygon" && Array.isArray(coordinates[0]) && coordinates[0].length === 1
      ? coordinates[0][0]
      : type === "Polygon"
        ? coordinates[0]
        : null;
  if (
    !Array.isArray(ring) ||
    ring.length < 4 ||
    !ring.every(isPoint) ||
    ring[0]![0] !== ring.at(-1)![0] ||
    ring[0]![1] !== ring.at(-1)![1]
  )
    return null;
  // RPC coordinates are rounded to six places. Accept either winding and any first vertex.
  const vertices = cellToBoundary(h3Index, true).slice(0, -1);
  const near = (a: Point, b: Point) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) <= 5.01e-7;
  const n = vertices.length;
  const start = vertices.findIndex((v) => near(v, ring[0]!));
  if (start < 0 || ring.length !== n + 1 || ![1, -1].some((step) =>
    ring.every((v, i) => near(v, vertices[(start + n + step * i) % n]!))
  )) return null;
  const [lat, lng] = cellToLatLng(h3Index);
  const supply = { fnb: 0, retail: 0, health: 0, finance: 0, education: 0, anchor: 0 };
  for (const key of supplyKeys) {
    if (!Object.hasOwn(metrics.sectors, key)) continue;
    const count = nonnegative(metrics.sectors[key]);
    if (count === null || !Number.isSafeInteger(count)) return null;
    supply[key] = count;
  }
  // The ETL omits zero categories. A sparse object is valid only if it accounts for every POI.
  if (Object.values(supply).reduce((sum, count) => sum + count, 0) !== metrics.poiCount) return null;
  return {
    id: h3Index,
    center: [lng, lat],
    ring: vertices,
    population: nonnegative(metrics.populationEst),
    income: nonnegative(metrics.incomeEst),
    supply,
  };
}

export type Tile = { west: number; east: number; south: number; north: number };
export async function loadMarketGrid(
  metadata: unknown,
  fetchTile: (bounds: Tile, period: string) => Promise<unknown>,
): Promise<Dataset> {
  if (!Array.isArray(metadata)) throw new Error("Không đọc được danh mục thị trường.");
  let dataset: { period: string; count: number } | undefined;
  for (const entry of metadata) {
    if (!record(entry) || typeof entry.source !== "string" || !entry.source.trim() ||
        !Number.isInteger(entry.resolution)) throw new Error("Danh mục thị trường không hợp lệ.");
    if (entry.resolution !== 8 || entry.source !== "webgis_h3_v2") continue;
    const { periodStart: period, cellCount: count } = entry;
    if (typeof period !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(period) ||
        !Number.isFinite(Date.parse(period)) || new Date(period).toISOString().slice(0, 10) !== period ||
        typeof count !== "number" || !Number.isSafeInteger(count) || count < 0)
      throw new Error("Kỳ dữ liệu thị trường không hợp lệ.");
    if (!dataset || period > dataset.period) dataset = { period, count };
  }
  if (!dataset || !dataset.count) return { period: "", cells: [] };
  const { period } = dataset;
  // Split Hanoi into strips to stay below get_layer_geojson's 2,000 feature limit.
  const latitudes = [20.53, 20.85, 21.02, 21.18, 21.42];
  const tiles = await Promise.all(
    latitudes
      .slice(1)
      .map((north, i) => fetchTile({ west: 105.27, east: 106.09, south: latitudes[i]!, north }, period)),
  );
  const cells = new Map<string, Cell>();
  const outside = new Set<string>();
  for (const tile of tiles) {
    if (!record(tile) || !Array.isArray(tile.features) || tile.features.length >= 2000)
      throw new Error("Dữ liệu vùng chưa đầy đủ.");
    for (const feature of tile.features) {
      const cell = parseCell(feature, period);
      if (!cell) throw new Error("Ô thị trường không hợp lệ.");
      const prior = cells.get(cell.id);
      if (prior) {
        if (
          prior.population !== cell.population ||
          prior.income !== cell.income ||
          supplyKeys.some((key) => prior.supply[key] !== cell.supply[key])
        )
          throw new Error("Dữ liệu trùng ô không nhất quán.");
        continue;
      }
      if (!inHanoi(cell.center)) outside.add(cell.id);
      cells.set(cell.id, cell);
    }
  }
  if (cells.size !== dataset.count) throw new Error("Lưới thị trường chưa tải đủ.");
  return { period, cells: Array.from(cells.values()), hanoi: { outside } };
}

// Same geographic vintage and calibrated series as the demographic map.
export const marketIncomeFilters = {
  parentId: "bfbb83d3-4861-5483-b844-2f49b301b48b",
  periodStart: "2025-07-01",
  source: "Mô hình ước lượng khu vực nhỏ (SAE) hiệu chuẩn theo Cục Thống kê Hà Nội, NQ 1656/NQ-UBTVQH15 & WorldPop R2025A",
};

function isRing(value: unknown): value is Point[] {
  return Array.isArray(value) && value.length >= 4 && value.every(isPoint) &&
    value[0]![0] === value.at(-1)![0] && value[0]![1] === value.at(-1)![1];
}

function incomePolygons(raw: unknown) {
  const invalid = () => new Error("Thiếu dữ liệu thu nhập theo địa giới Hà Nội.");
  if (!record(raw) || !Array.isArray(raw.features) || raw.features.length !== 126) throw invalid();
  const ids = new Set<string>();
  return raw.features.flatMap((feature: unknown) => {
    if (!record(feature) || !record(feature.geometry) || !record(feature.properties)) throw invalid();
    const { adminUnitId, incomePerCapitaMonthlyVnd, periodStart, source } = feature.properties;
    const income = nonnegative(incomePerCapitaMonthlyVnd);
    if (typeof adminUnitId !== "string" || !adminUnitId || ids.has(adminUnitId) || income === null ||
        periodStart !== marketIncomeFilters.periodStart || source !== marketIncomeFilters.source) throw invalid();
    ids.add(adminUnitId);
    const { type, coordinates } = feature.geometry;
    const parts = type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : null;
    if (!Array.isArray(parts) || !parts.length) throw invalid();
    return parts.map((rings: unknown) => {
      if (!Array.isArray(rings) || !rings.length || !rings.every(isRing)) throw invalid();
      const [outer, ...holes] = rings;
      const xs = outer!.map(([x]) => x);
      const ys = outer!.map(([, y]) => y);
      return { income, outer: outer!, holes, west: Math.min(...xs), east: Math.max(...xs),
        south: Math.min(...ys), north: Math.max(...ys) };
    });
  });
}

// The source H3 income was joined against unsimplified boundaries. Resolve the
// center again against the displayed polygons, never by a list of exceptional IDs.
export async function loadHanoiMarket(
  metadata: unknown,
  fetchTile: Parameters<typeof loadMarketGrid>[1],
  fetchIncome: () => Promise<unknown>,
) {
  const grid = await loadMarketGrid(metadata, fetchTile);
  if (!grid.cells.length) return grid;
  const wards = incomePolygons(await fetchIncome());
  for (const cell of grid.cells) {
    if (cell.income === null) continue;
    const [x, y] = cell.center;
    const ward = wards.find((w) => x >= w.west && x <= w.east && y >= w.south && y <= w.north &&
      contains(w.outer, cell.center) && !w.holes.some((hole) => contains(hole, cell.center)));
    cell.income = ward?.income ?? null;
  }
  return grid;
}

function cross(a: Point, b: Point, c: Point) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}
function onEdge(a: Point, b: Point, p: Point) {
  return (
    Math.abs(cross(a, b, p)) <= 1e-12 &&
    p.every((v, i) => v >= Math.min(a[i]!, b[i]!) - 1e-12 && v <= Math.max(a[i]!, b[i]!) + 1e-12)
  );
}
export function contains(ring: Point[], p: Point) {
  let inside = false;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!,
      b = ring[(i + 1) % ring.length]!;
    if (onEdge(a, b, p)) return true;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]))
      inside = !inside;
  }
  return inside;
}
// Hà Nội 01/07/2025, public.admin_units (EPSG:4326). See docs/DATA_SOURCES.md.
const hanoiRings = boundary as Point[][][];
export function inHanoi(point: Point) {
  return isPoint(point) && hanoiRings.some(([outer, ...holes]) =>
    !!outer && contains(outer, point) && !holes.some((hole) => contains(hole, point)));
}

export function polygonError(points: Point[]) {
  const n = points.length;
  if (n < 3 || n > 50 || !points.every(isPoint)) return "Chọn từ 3 đến 50 đỉnh.";
  if (new Set(points.map((p) => p.join(","))).size !== n) return "Các đỉnh phải khác nhau.";
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = points[i]!,
      b = points[(i + 1) % n]!;
    area += cross(points[0]!, a, b);
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = points[j]!,
        d = points[(j + 1) % n]!;
      if (
        onEdge(a, b, c) ||
        onEdge(a, b, d) ||
        onEdge(c, d, a) ||
        onEdge(c, d, b) ||
        (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0)
      )
        return "Đường biên tự cắt. Hãy lùi một đỉnh.";
    }
  }
  return Math.abs(area) < 1e-10 ? "Vùng quá nhỏ hoặc các đỉnh thẳng hàng." : "";
}

export function polygonBounds(points: Point[]): Tile {
  if (polygonError(points)) throw new Error(polygonError(points));
  const x = points.map((p) => p[0]),
    y = points.map((p) => p[1]);
  return { west: Math.min(...x), east: Math.max(...x), south: Math.min(...y), north: Math.max(...y) };
}

// The POI layer samples dense viewports. Never report a sampled count as an exact total.
export function polygonOutlets(raw: unknown, polygon: Point[], sector: Sector) {
  if (!record(raw) || !Array.isArray(raw.features)) throw new Error("Không đọc được địa điểm.");
  if (raw.features.length >= 2000) return null;
  let total = 0;
  const categories = new Map<string, number>();
  for (const f of raw.features) {
    if (
      !record(f) ||
      !record(f.geometry) ||
      f.geometry.type !== "Point" ||
      !isPoint(f.geometry.coordinates) ||
      !record(f.properties) ||
      typeof f.properties.category !== "string" ||
      f.properties.sector !== sector
    )
      throw new Error("Dữ liệu địa điểm không hợp lệ.");
    if (!contains(polygon, f.geometry.coordinates)) continue;
    total++;
    categories.set(f.properties.category, (categories.get(f.properties.category) ?? 0) + 1);
  }
  return { total, categories: [...categories].sort((a, b) => b[1] - a[1]).slice(0, 5) };
}

// The GeoJSON display layer rounds coordinates. search_pois returns ST_X/ST_Y.
export async function countPolygonOutlets(
  polygon: Point[],
  sector: Sector,
  fetchPage: (args: {
    p_west: number; p_east: number; p_south: number; p_north: number;
    p_sector: Sector; p_limit: number; p_offset: number;
  }) => Promise<unknown>,
) {
  const { west, east, north, south } = polygonBounds(polygon);
  const ids = new Set<string>();
  const features = [];
  const limit = 100;
  let total: number | undefined;
  do {
    const offset = features.length;
    const page = await fetchPage({
      p_west: west, p_east: east, p_north: north, p_south: south,
      p_sector: sector, p_limit: limit, p_offset: offset,
    });
    if (!record(page) || !Array.isArray(page.items) || typeof page.total !== "number" ||
        !Number.isSafeInteger(page.total) || page.total < 0 || page.offset !== offset || page.limit !== limit ||
        (total !== undefined && total !== page.total) || page.items.length !== Math.min(limit, page.total - offset))
      throw new Error("Dữ liệu địa điểm chưa đầy đủ.");
    total = page.total;
    if (total >= 2000) return null;
    for (const item of page.items) {
      if (!record(item) || typeof item.id !== "string" || !item.id || ids.has(item.id))
        throw new Error("Địa điểm thiếu mã hoặc bị trùng.");
      ids.add(item.id);
      features.push({ geometry: { type: "Point", coordinates: [item.lng, item.lat] }, properties: item });
    }
  } while (features.length < total);
  return polygonOutlets({ features }, polygon, sector);
}

function percentile(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const ranks = new Map<number, number>();
  for (let i = 0; i < sorted.length;) {
    let j = i + 1;
    while (j < sorted.length && sorted[i] === sorted[j]) j++;
    ranks.set(sorted[i]!, sorted.length === 1 ? 50 : (50 * (i + j - 1)) / (sorted.length - 1));
    i = j;
  }
  return ranks;
}

export function validWeights(weights: number[], mode: Mode = "score") {
  return (
    weights.length === criteria.length &&
    weights.every((v) => Number.isFinite(v) && v >= 0 && v <= 100) &&
    (mode === "gap" || weights.some((v) => v > 0))
  );
}

export function research(data: Dataset, search: Search) {
  const { sector, weights, reference, polygon, mode, minPopulation, maxSupply } = search;
  if (!validWeights(weights, mode)) throw new Error("Cần ít nhất một trọng số dương.");
  if (polygon.length && polygonError(polygon)) throw new Error(polygonError(polygon));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const weighted = (v: number[]) => v.reduce((sum, value, i) => sum + value * weights[i]!, 0) / totalWeight;
  const complete = data.cells.flatMap((cell) => {
    const { population, income, supply } = cell;
    if (population === null || income === null) return [];
    const related = profiles[sector].related.reduce((sum, s) => sum + supply[s], 0);
    return [{ cell, population, income, count: supply[sector], related }];
  });
  const residents = complete.reduce((s, r) => s + r.population, 0);
  const totals = new Map(sectors.map((key) => [key, complete.reduce((s, r) => s + r.cell.supply[key], 0)]));
  const outlets = totals.get(sector)!;
  const incomeSum = complete.reduce((s, r) => s + r.population * r.income, 0);
  const raw = complete.map(({ population, income, count, cell, related }) => [
    population,
    income,
    -count,
    cell.supply.anchor,
    related,
  ]);
  const ranks = criteria.map((_, i) => percentile(raw.map((v) => v[i]!)));
  const scored = complete.map(({ cell, population, income, count, related }, i) => {
    const factors = raw[i]!.map((v, k) => ranks[k]!.get(v)!);
    // Relative demand proxy: city per-capita supply adjusted for purchasing power.
    const expected =
      residents && incomeSum && outlets
        ? outlets * population * (0.5 / residents + (0.5 * income) / incomeSum)
        : null;
    const gap = expected === null ? null : expected - count;
    return { cell, population, income, count, related, factors, score: totalWeight ? weighted(factors) : null, expected, gap };
  });
  const outsideHanoi = !!(reference && data.hanoi && !inHanoi(reference));
  const refId = reference && data.hanoi && !outsideHanoi ? latLngToCell(reference[1], reference[0], 8) : null;
  const refCell = reference && !outsideHanoi
    ? data.cells.find((c) => refId ? c.id === refId : contains(c.ring, reference))
    : undefined;
  const origin = refCell ? scored.find((r) => r.cell.id === refCell.id) : undefined;
  const sectorGaps =
    origin && residents && incomeSum
      ? sectors
          .flatMap((key) => {
            const expected =
              totals.get(key)! * origin.population * (0.5 / residents + (0.5 * origin.income) / incomeSum);
            if (!expected) return [];
            const observed = origin.cell.supply[key];
            return [{ sector: key, observed, expected, relativeGap: 100 * (1 - observed / expected) }];
          })
          .sort((a, b) => b.relativeGap - a.relativeGap)
      : [];
  const scoped = polygon.length ? scored.filter((r) => contains(polygon, r.cell.center)) : scored;
  const candidates = scoped
    .flatMap((r) => {
      if (data.hanoi?.outside.has(r.cell.id)) return [];
      if (r.population <= 0 || r.population < minPopulation || (maxSupply !== null && r.count > maxSupply))
        return [];
      if (mode === "similar" && (!origin || origin.cell.id === r.cell.id)) return [];
      if (mode === "gap" && (r.gap === null || r.gap <= 0)) return [];
      const similarity = origin && totalWeight
        ? 100 - Math.sqrt(weighted(r.factors.map((f, i) => (f - origin.factors[i]!) ** 2)))
        : null;
      const rank = mode === "similar" ? similarity! : mode === "gap" ? r.gap! : r.score!;
      return [{ ...r, similarity, rank }];
    })
    .sort((a, b) => b.rank - a.rank || (mode === "gap" ? 0 : b.score! - a.score!) || a.cell.id.localeCompare(b.cell.id));
  const included = polygon.length
    ? data.cells.filter((c) => contains(polygon, c.center)).length
    : data.cells.length;
  return {
    origin,
    outsideHanoi,
    refCell,
    sectorGaps,
    candidates,
    included,
    missing: included - scoped.length,
    population: scoped.reduce((s, r) => s + r.population, 0),
    supply: scoped.reduce((s, r) => s + r.count, 0),
  };
}

export const assumptions = {
  capital: 800,
  rent: 25,
  payroll: 35,
  other: 15,
  ticket: 45000,
  cost: 35,
  orders: 150,
  days: 30,
};
export type Finance = typeof assumptions;
const Money = Decimal.clone({ precision: 50 });
export function simulate(input: Finance) {
  const { capital, rent, payroll, other, ticket, cost, orders, days } = input;
  if (
    !Object.values(input).every((v) => Number.isFinite(v) && v >= 0 && v <= 1e8) ||
    !Number.isInteger(orders) ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 31 ||
    cost > 100 ||
    ticket < 1
  )
    return null;
  // Preserve decimal amounts through both threshold decisions. Round only for display.
  const expenses = new Money(rent).plus(payroll).plus(other).times(1e6);
  const margin = new Money(100).minus(cost).times(ticket).div(100);
  const threshold = margin.isZero() ? null : expenses.div(margin.times(days)).ceil();
  // Preserve exact integer digits in JSON when the daily order count is beyond Number.
  const breakEven = threshold === null
    ? (expenses.isZero() ? 0 : null)
    : threshold.gt(Number.MAX_SAFE_INTEGER) ? threshold.toFixed(0) : threshold.toNumber();
  const scenarios = [0.8, 1, 1.2].map((multiplier) => {
    const daily = Math.round(orders * multiplier);
    const revenue = new Money(ticket).times(daily * days).toNumber();
    const net = margin.times(daily * days).minus(expenses);
    const payback = net.gt(0) ? new Money(capital).times(1e6).div(net).toNumber() : null;
    return { daily, revenue, profit: net.toNumber(), payback };
  });
  return { fixed: expenses.toNumber(), breakEven, scenarios };
}
