import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createUserScopedSupabase } from "./supabase-client.js";

const server = new McpServer({
  name: "webgis-vietnam-readonly",
  version: "0.1.0",
});

const READ_ONLY_TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

function okJson(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function failText(message: string) {
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: message,
      },
    ],
  };
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message;
  }
  return "Lỗi truy vấn dữ liệu WebGIS.";
}

// 1. Workspace overview
server.registerTool(
  "get_workspace_overview",
  {
    description:
      "Lấy số liệu tổng quan toàn hệ thống WebGIS (tổng đơn vị hành chính, tổng POI, số bản ghi dân số, top 6 nhóm POI) và danh sách các lớp bản đồ khả dụng (bao gồm lớp riêng của người dùng theo RLS).",
    inputSchema: {},
    annotations: READ_ONLY_TOOL_ANNOTATIONS,
  },
  async () => {
    try {
      const supabase = createUserScopedSupabase();
      const [summaryRes, layersRes] = await Promise.all([
        supabase.rpc("get_workspace_summary"),
        supabase
          .from("layer_catalog")
          .select("slug, name, description, kind")
          .order("sort_order", { ascending: true })
          .order("slug", { ascending: true }),
      ]);
      if (summaryRes.error) return failText(errorMessage(summaryRes.error));
      if (layersRes.error) return failText(errorMessage(layersRes.error));
      return okJson({
        summary: summaryRes.data,
        layers: layersRes.data ?? [],
      });
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 2. Search administrative units
server.registerTool(
  "search_admin_units",
  {
    description:
      "Tra cứu tỉnh/thành phố, quận/huyện (lịch sử) hoặc phường/xã theo tên tiếng Việt có dấu/không dấu hoặc mã địa bàn tại một ngày tham chiếu. Trả về id, code, name, level, parentName, regionName, hiệu lực và bounds (không trả polygon nặng).",
    inputSchema: {
      query: z.string().default("").describe("Từ khóa tên hoặc mã địa bàn (VD: 'Hà Nội', 'Đà Nẵng', '79')."),
      asOfDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .describe("Ngày tham chiếu YYYY-MM-DD (mặc định hôm nay; dùng '2024-06-01' cho địa giới trước sáp nhập 07/2025)."),
      level: z
        .enum(["province", "district", "commune"])
        .optional()
        .describe("Lọc cấp hành chính: province (Tỉnh/TP), commune (Phường/Xã), district (Quận/Huyện lịch sử)."),
      limit: z.number().int().min(1).max(15).default(10).describe("Số kết quả tối đa (1–15)."),
    },
    annotations: READ_ONLY_TOOL_ANNOTATIONS,
  },
  async ({ query, asOfDate, level, limit }) => {
    try {
      const supabase = createUserScopedSupabase();
      const { data, error } = await supabase.rpc("search_admin_units", {
        search_query: query.trim(),
        as_of_date: asOfDate ?? new Date().toISOString().slice(0, 10),
        level_filter: level ?? null,
        max_results: Math.min(limit, 15),
      });
      if (error) return failText(errorMessage(error));
      return okJson(data);
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 3. Detailed admin unit profile + demographics + lineage (geometry stripped)
server.registerTool(
  "get_admin_unit_profile",
  {
    description:
      "Đọc hồ sơ chi tiết của một phiên bản địa bàn theo UUID: siêu dữ liệu, bounds, lịch sử biến động (tiền thân/kế thừa), tóm tắt chỉ số mới nhất (dân số, số hộ, thu nhập bình quân) và toàn bộ chuỗi thời gian nhân khẩu & thu nhập (tự động nối chuỗi lịch sử 1-1 trước 07/2025 cho các địa bàn giữ nguyên phạm vi như Hà Nội).",
    inputSchema: {
      unitId: z.string().uuid().describe("UUID phiên bản địa bàn lấy từ search_admin_units hoặc rank_market_opportunities."),
    },
    annotations: READ_ONLY_TOOL_ANNOTATIONS,
  },
  async ({ unitId }) => {
    try {
      const supabase = createUserScopedSupabase();
      const [detailRes, seriesRes] = await Promise.all([
        supabase.rpc("get_admin_unit_detail", { unit_id: unitId }),
        supabase.rpc("get_unit_demographics_series", { p_unit_id: unitId, p_include_lineage: true }),
      ]);

      if (detailRes.error) return failText(errorMessage(detailRes.error));
      if (!detailRes.data || typeof detailRes.data !== "object") {
        return failText("Không tìm thấy địa bàn với unitId đã cung cấp.");
      }

      type NormalizedDemoRow = {
        periodStart: string;
        periodEnd: string;
        source: string;
        population: number | null;
        households: number | null;
        incomePerCapitaMonthlyVnd: number | null;
        isHistoricalPredecessor: boolean;
      };

      let boundaryChange: unknown = null;
      let demographicsRows: NormalizedDemoRow[] = [];

      if (!seriesRes.error && seriesRes.data && typeof seriesRes.data === "object" && !Array.isArray(seriesRes.data)) {
        const payload = seriesRes.data as Record<string, unknown>;
        boundaryChange = payload.boundaryChange ?? null;
        const rawRecords = Array.isArray(payload.records) ? payload.records : [];
        demographicsRows = rawRecords.slice(0, 30).map((item) => {
          const rec = (item ?? {}) as Record<string, unknown>;
          return {
            periodStart: String(rec.periodStart ?? ""),
            periodEnd: String(rec.periodEnd ?? ""),
            source: String(rec.source ?? ""),
            population: rec.population === null || rec.population === undefined ? null : Number(rec.population),
            households: rec.households === null || rec.households === undefined ? null : Number(rec.households),
            incomePerCapitaMonthlyVnd:
              rec.incomePerCapitaMonthlyVnd === null || rec.incomePerCapitaMonthlyVnd === undefined
                ? null
                : Number(rec.incomePerCapitaMonthlyVnd),
            isHistoricalPredecessor: rec.isHistoricalPredecessor === true,
          };
        });
      } else {
        const demoRes = await supabase
          .from("demographics_timeseries")
          .select("period_start, period_end, source, population, households, income_per_capita_monthly_vnd")
          .eq("admin_unit_id", unitId)
          .order("period_end", { ascending: false })
          .order("period_start", { ascending: false })
          .order("source", { ascending: true })
          .limit(30);
        if (demoRes.error) return failText(errorMessage(demoRes.error));
        demographicsRows = (demoRes.data ?? []).map((row) => ({
          periodStart: String(row.period_start),
          periodEnd: String(row.period_end),
          source: String(row.source),
          population: row.population === null ? null : Number(row.population),
          households: row.households === null ? null : Number(row.households),
          incomePerCapitaMonthlyVnd:
            row.income_per_capita_monthly_vnd === null ? null : Number(row.income_per_capita_monthly_vnd),
          isHistoricalPredecessor: false,
        }));
      }

      const latestPop = demographicsRows.find((r) => r.population !== null) ?? null;
      const latestHh = demographicsRows.find((r) => r.households !== null) ?? null;
      const latestInc = demographicsRows.find((r) => r.incomePerCapitaMonthlyVnd !== null) ?? null;

      // Strip heavy MultiPolygon geometry before returning to the LLM.
      const detailRecord = { ...(detailRes.data as Record<string, unknown>) };
      delete detailRecord.geometry;

      return okJson({
        unit: detailRecord,
        boundaryChange,
        latestMetrics: {
          population: latestPop
            ? {
                value: latestPop.population,
                periodStart: latestPop.periodStart,
                periodEnd: latestPop.periodEnd,
                source: latestPop.source,
              }
            : null,
          households: latestHh
            ? {
                value: latestHh.households,
                periodStart: latestHh.periodStart,
                periodEnd: latestHh.periodEnd,
                source: latestHh.source,
              }
            : null,
          incomePerCapitaMonthlyVnd: latestInc
            ? {
                value: latestInc.incomePerCapitaMonthlyVnd,
                periodStart: latestInc.periodStart,
                periodEnd: latestInc.periodEnd,
                source: latestInc.source,
              }
            : null,
        },
        demographics: demographicsRows,
      });
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 4. POI summary (unbounded count + top sectors/categories + sample points)
server.registerTool(
  "summarize_pois",
  {
    description:
      "Thống kê tổng số điểm quan tâm (POI) và phân bố theo ngành/nhóm ngành (không bị cắt bởi giới hạn vẽ trên bản đồ) trong một địa bàn hoặc trong một khung hình chữ nhật (west, south, east, north).",
    inputSchema: {
      adminUnitId: z.string().uuid().optional().describe("UUID địa bàn cần thống kê POI."),
      west: z.number().min(-180).max(180).optional(),
      south: z.number().min(-90).max(90).optional(),
      east: z.number().min(-180).max(180).optional(),
      north: z.number().min(-90).max(90).optional(),
      sector: z
        .enum(["fnb", "retail", "health", "finance", "education", "anchor"])
        .optional()
        .describe("Mã ngành kinh doanh cần lọc: fnb, retail, health, finance, education, anchor."),
      category: z.string().optional().describe("Tên nhóm POI cần lọc (VD: 'Quán cà phê', 'Nhà thuốc', 'Cửa hàng tiện lợi')."),
      query: z.string().optional().describe("Từ khóa tên POI."),
    },
    annotations: READ_ONLY_TOOL_ANNOTATIONS,
  },
  async ({ adminUnitId, west, south, east, north, sector, category, query }) => {
    try {
      const supabase = createUserScopedSupabase();
      const rpcArgs: Record<string, unknown> = {
        p_admin_unit_id: adminUnitId ?? null,
        p_west: west ?? null,
        p_south: south ?? null,
        p_east: east ?? null,
        p_north: north ?? null,
        p_category: category ?? null,
        p_query: query ?? null,
      };
      if (sector) {
        rpcArgs.p_sector = sector;
      }
      const { data, error } = await supabase.rpc("get_poi_summary", rpcArgs);
      if (error) return failText(errorMessage(error));
      return okJson(data);
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 5. Buffer analysis (PostGIS ST_DWithin + ST_Intersection areal demographics)
server.registerTool(
  "analyze_buffer",
  {
    description:
      "Phân tích thị trường trong bán kính hình tròn quanh một tọa độ WGS84 (kinh độ lng, vĩ độ lat): trả diện tích km², ước lượng dân số, số hộ gia đình và thu nhập bình quân tháng theo tỷ lệ diện tích giao cắt với các phường/xã (hoặc tỉnh/thành), danh sách địa bàn giao cắt, tổng POI, mật độ POI/km², mật độ POI/10.000 dân, phân bố ngành/nhóm ngành, 12 POI gần nhất kèm khoảng cách (m) và tóm tắt ô H3.",
    inputSchema: {
      lng: z.number().min(100).max(120).describe("Kinh độ tâm (longitude, VD: 105.8542 cho Hà Nội, 108.2208 cho Đà Nẵng, 106.7009 cho TP.HCM)."),
      lat: z.number().min(6).max(25).describe("Vĩ độ tâm (latitude, VD: 21.0285 cho Hà Nội, 16.0678 cho Đà Nẵng, 10.7769 cho TP.HCM)."),
      radiusMeters: z
        .number()
        .min(100)
        .max(25000)
        .default(1000)
        .describe("Bán kính tính bằng mét (100 đến 25000; các mức phổ biến: 500, 1000, 3000, 5000)."),
      sector: z
        .enum(["fnb", "retail", "health", "finance", "education", "anchor"])
        .optional()
        .describe("Lọc theo mã ngành kinh doanh trong bán kính (tùy chọn)."),
      category: z.string().optional().describe("Lọc theo nhóm POI cụ thể trong bán kính (tùy chọn)."),
      asOfDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .describe("Ngày tham chiếu địa giới YYYY-MM-DD (mặc định hôm nay; dùng '2024-06-01' cho địa giới trước 07/2025)."),
    },
    annotations: READ_ONLY_TOOL_ANNOTATIONS,
  },
  async ({ lng, lat, radiusMeters, sector, category, asOfDate }) => {
    try {
      const supabase = createUserScopedSupabase();
      const rpcArgs: Record<string, unknown> = {
        p_lng: lng,
        p_lat: lat,
        p_radius_meters: radiusMeters,
        p_category: category ?? null,
      };
      if (asOfDate) {
        rpcArgs.p_as_of_date = asOfDate;
      }
      if (sector) {
        rpcArgs.p_sector = sector;
      }
      const { data, error } = await supabase.rpc("analyze_buffer_zone", rpcArgs);
      if (error) return failText(errorMessage(error));
      return okJson(data);
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 5b. Multi-ring concentric trade-area buffer analysis (500m · 1km · 3km · 5km)
server.registerTool(
  "analyze_multi_ring_buffer",
  {
    description:
      "Phân tích và so sánh đa vành đai đồng tâm (ví dụ 500m, 1km, 3km, 5km) quanh một tọa độ WGS84 trong một lượt truy vấn: trả số liệu cả theo tích lũy (0 -> R) lẫn theo từng vành (R_trước -> R) gồm diện tích, dân số ước lượng, số hộ, thu nhập bình quân tháng ước tính, số lượng POI, mật độ POI/km², mật độ POI/10.000 dân, top nhóm POI từng vành và danh sách địa bàn giao cắt.",
    inputSchema: {
      lng: z.number().min(100).max(120).describe("Kinh độ tâm (longitude, VD: 105.8542, 108.2208, 106.7009)."),
      lat: z.number().min(6).max(25).describe("Vĩ độ tâm (latitude, VD: 21.0285, 16.0678, 10.7769)."),
      radiiMeters: z
        .array(z.number().min(100).max(25000))
        .min(2)
        .max(6)
        .default([500, 1000, 3000, 5000])
        .describe("Danh sách các bán kính đồng tâm tính bằng mét (mặc định [500, 1000, 3000, 5000])."),
      sector: z
        .enum(["fnb", "retail", "health", "finance", "education", "anchor"])
        .optional()
        .describe("Lọc theo mã ngành kinh doanh trên các vành (tùy chọn)."),
      category: z.string().optional().describe("Lọc theo nhóm POI cụ thể để đo mật độ đối thủ theo từng vành (tùy chọn)."),
      asOfDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .describe("Ngày tham chiếu địa giới YYYY-MM-DD (mặc định hôm nay)."),
    },
    annotations: READ_ONLY_TOOL_ANNOTATIONS,
  },
  async ({ lng, lat, radiiMeters, sector, category, asOfDate }) => {
    try {
      const supabase = createUserScopedSupabase();
      const sortedRadii = Array.from(
        new Set(radiiMeters.map((r) => Math.min(25000, Math.max(100, Math.round(r))))),
      ).sort((a, b) => a - b);

      const rpcArgs: Record<string, unknown> = {
        p_lng: lng,
        p_lat: lat,
        p_radii_meters: sortedRadii,
        p_category: category ?? null,
        p_as_of_date: asOfDate ?? new Date().toISOString().slice(0, 10),
      };
      if (sector) {
        rpcArgs.p_sector = sector;
      }
      const { data, error } = await supabase.rpc("analyze_multi_ring_buffer", rpcArgs);
      if (error) return failText(errorMessage(error));
      return okJson(data);
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 6. Rank market opportunities / void areas
server.registerTool(
  "rank_market_opportunities",
  {
    description:
      "Xếp hạng địa bàn (Tỉnh/TP hoặc Phường/Xã trong một Tỉnh) theo dân số, thu nhập bình quân, số lượng POI hoặc chỉ số 'vùng trắng' (underserved_desc = dân đông, thu nhập cao nhưng ít POI thuộc ngành/nhóm mục tiêu). Trả về bảng số liệu gọn kèm bounds để bản đồ bay tới.",
    inputSchema: {
      asOfDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional()
        .describe("Ngày tham chiếu YYYY-MM-DD (mặc định hôm nay)."),
      level: z
        .enum(["province", "district", "commune"])
        .default("province")
        .describe("Cấp địa bàn cần xếp hạng."),
      parentId: z
        .string()
        .uuid()
        .optional()
        .describe("UUID tỉnh cha nếu muốn xếp hạng các phường/xã bên trong một tỉnh cụ thể."),
      poiSector: z
        .enum(["fnb", "retail", "health", "finance", "education", "anchor"])
        .optional()
        .describe("Mã ngành để đếm độ phủ / đối thủ (VD: 'health', 'retail', 'fnb')."),
      poiCategory: z.string().optional().describe("Nhóm POI để đếm độ phủ / đối thủ (VD: 'Quán cà phê', 'Nhà thuốc')."),
      minPopulation: z.number().int().min(0).optional().describe("Ngưỡng dân số tối thiểu."),
      minIncomeVnd: z.number().min(0).optional().describe("Ngưỡng thu nhập bình quân tháng tối thiểu (VND/người/tháng)."),
      sortBy: z
        .enum(["population_desc", "income_desc", "pois_desc", "pois_asc", "underserved_desc"])
        .default("underserved_desc")
        .describe("Tiêu chí xếp hạng: population_desc, income_desc, pois_desc, pois_asc, underserved_desc (tìm vùng trắng)."),
      limit: z.number().int().min(1).max(15).default(8).describe("Số địa bàn tối đa trả về (1–15)."),
    },
    annotations: READ_ONLY_TOOL_ANNOTATIONS,
  },
  async ({ asOfDate, level, parentId, poiSector, poiCategory, minPopulation, minIncomeVnd, sortBy, limit }) => {
    try {
      const supabase = createUserScopedSupabase();
      const rpcArgs: Record<string, unknown> = {
        p_as_of_date: asOfDate ?? new Date().toISOString().slice(0, 10),
        p_level: level,
        p_parent_id: parentId ?? null,
        p_poi_category: poiCategory ?? null,
        p_min_population: minPopulation ?? null,
        p_min_income: minIncomeVnd ?? null,
        p_sort_by: sortBy,
        p_limit: Math.min(limit, 15),
      };
      if (poiSector) {
        rpcArgs.p_poi_sector = poiSector;
      }
      const { data, error } = await supabase.rpc("rank_market_units", rpcArgs);
      if (error) return failText(errorMessage(error));
      return okJson(data);
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 7. List available H3 datasets & POI sectors/categories
server.registerTool(
  "list_h3_and_poi_metadata",
  {
    description:
      "Liệt kê đầy đủ các kỳ dữ liệu, cấp độ phân giải, các chỉ số khả dụng (`availableMetrics`), số lượng ô và số ô 0 điểm của lưới H3 cùng danh sách các ngành (`sector`) và nhóm POI hiện có trong hệ thống.",
    inputSchema: {},
    annotations: READ_ONLY_TOOL_ANNOTATIONS,
  },
  async () => {
    try {
      const supabase = createUserScopedSupabase();
      const [h3Res, poiStatsRes] = await Promise.all([
        supabase.rpc("list_h3_datasets"),
        supabase.rpc("get_poi_stats"),
      ]);
      if (h3Res.error) return failText(errorMessage(h3Res.error));
      if (poiStatsRes.error) return failText(errorMessage(poiStatsRes.error));

      const h3Datasets = Array.isArray(h3Res.data) ? h3Res.data : [];
      const rawStats =
        poiStatsRes.data && typeof poiStatsRes.data === "object" && !Array.isArray(poiStatsRes.data)
          ? (poiStatsRes.data as Record<string, unknown>)
          : {};
      const byCategory = Array.isArray(rawStats.byCategory) ? rawStats.byCategory : [];
      const bySector = Array.isArray(rawStats.bySector) ? rawStats.bySector : [];
      const poiCategories = byCategory
        .map((entry) =>
          entry && typeof entry === "object" && "category" in entry && typeof entry.category === "string"
            ? entry.category
            : null,
        )
        .filter((val): val is string => Boolean(val));

      return okJson({
        h3Datasets,
        poiSectors: bySector,
        poiCategories,
        poiCategoryBreakdown: byCategory,
      });
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("[webgis-mcp] Fatal startup error:", errorMessage(err));
  process.exit(1);
});
