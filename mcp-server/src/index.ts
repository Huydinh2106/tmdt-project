import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createUserScopedSupabase } from "./supabase-client.js";

const server = new McpServer({
  name: "webgis-vietnam-readonly",
  version: "0.1.0",
});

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
server.tool(
  "get_workspace_overview",
  "Lấy số liệu tổng quan toàn hệ thống WebGIS (tổng đơn vị hành chính, tổng POI, số bản ghi dân số, top 6 nhóm POI) và danh sách các lớp bản đồ khả dụng (bao gồm lớp riêng của người dùng theo RLS).",
  {},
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
server.tool(
  "search_admin_units",
  "Tra cứu tỉnh/thành phố, quận/huyện (lịch sử) hoặc phường/xã theo tên tiếng Việt có dấu/không dấu hoặc mã địa bàn tại một ngày tham chiếu. Trả về id, code, name, level, parentName, regionName, hiệu lực và bounds (không trả polygon nặng).",
  {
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
server.tool(
  "get_admin_unit_profile",
  "Đọc hồ sơ chi tiết của một phiên bản địa bàn theo UUID: siêu dữ liệu, bounds, lịch sử biến động (tiền thân/kế thừa), các phiên bản cùng mã và toàn bộ chuỗi dân số, số hộ, thu nhập bình quân theo kỳ & nguồn.",
  {
    unitId: z.string().uuid().describe("UUID phiên bản địa bàn lấy từ search_admin_units hoặc rank_market_opportunities."),
  },
  async ({ unitId }) => {
    try {
      const supabase = createUserScopedSupabase();
      const [detailRes, demoRes] = await Promise.all([
        supabase.rpc("get_admin_unit_detail", { unit_id: unitId }),
        supabase
          .from("demographics_timeseries")
          .select("period_start, period_end, source, population, households, income_per_capita_monthly_vnd")
          .eq("admin_unit_id", unitId)
          .order("period_end", { ascending: false })
          .order("period_start", { ascending: false })
          .order("source", { ascending: true })
          .limit(20),
      ]);

      if (detailRes.error) return failText(errorMessage(detailRes.error));
      if (demoRes.error) return failText(errorMessage(demoRes.error));
      if (!detailRes.data || typeof detailRes.data !== "object") {
        return failText("Không tìm thấy địa bàn với unitId đã cung cấp.");
      }

      // Strip heavy MultiPolygon geometry before returning to the LLM.
      const detailRecord = { ...(detailRes.data as Record<string, unknown>) };
      delete detailRecord.geometry;

      return okJson({
        unit: detailRecord,
        demographics: (demoRes.data ?? []).map((row) => ({
          periodStart: row.period_start,
          periodEnd: row.period_end,
          source: row.source,
          population: row.population,
          households: row.households,
          incomePerCapitaMonthlyVnd: row.income_per_capita_monthly_vnd,
        })),
      });
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 4. POI summary (unbounded count + top categories + sample points)
server.tool(
  "summarize_pois",
  "Thống kê tổng số điểm quan tâm (POI) và phân bố theo nhóm ngành (không bị cắt bởi giới hạn 250 điểm vẽ trên bản đồ) trong một địa bàn hoặc trong một khung hình chữ nhật (west, south, east, north).",
  {
    adminUnitId: z.string().uuid().optional().describe("UUID địa bàn cần thống kê POI."),
    west: z.number().min(-180).max(180).optional(),
    south: z.number().min(-90).max(90).optional(),
    east: z.number().min(-180).max(180).optional(),
    north: z.number().min(-90).max(90).optional(),
    category: z.string().optional().describe("Tên nhóm POI cần lọc (VD: 'Siêu thị', 'Nhà thuốc')."),
    query: z.string().optional().describe("Từ khóa tên POI."),
  },
  async ({ adminUnitId, west, south, east, north, category, query }) => {
    try {
      const supabase = createUserScopedSupabase();
      const { data, error } = await supabase.rpc("get_poi_summary", {
        p_admin_unit_id: adminUnitId ?? null,
        p_west: west ?? null,
        p_south: south ?? null,
        p_east: east ?? null,
        p_north: north ?? null,
        p_category: category ?? null,
        p_query: query ?? null,
      });
      if (error) return failText(errorMessage(error));
      return okJson(data);
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 5. Buffer analysis (PostGIS ST_DWithin)
server.tool(
  "analyze_buffer",
  "Phân tích thị trường trong bán kính hình tròn quanh một tọa độ WGS84 (kinh độ lng, vĩ độ lat) bằng PostGIS ST_DWithin: trả diện tích km², tổng POI, mật độ POI/km², phân bố nhóm, 10 POI gần nhất kèm khoảng cách (m) và tóm tắt ô H3 trong vùng đệm.",
  {
    lng: z.number().min(100).max(120).describe("Kinh độ tâm (longitude, VD: 105.8542 cho Hà Nội, 106.7009 cho TP.HCM)."),
    lat: z.number().min(6).max(25).describe("Vĩ độ tâm (latitude, VD: 21.0285 cho Hà Nội, 10.7769 cho TP.HCM)."),
    radiusMeters: z
      .number()
      .min(100)
      .max(25000)
      .default(2000)
      .describe("Bán kính tính bằng mét (100 đến 25000, mặc định 2000m = 2km)."),
    category: z.string().optional().describe("Lọc theo nhóm POI cụ thể trong bán kính (tùy chọn)."),
  },
  async ({ lng, lat, radiusMeters, category }) => {
    try {
      const supabase = createUserScopedSupabase();
      const { data, error } = await supabase.rpc("analyze_buffer_zone", {
        p_lng: lng,
        p_lat: lat,
        p_radius_meters: radiusMeters,
        p_category: category ?? null,
      });
      if (error) return failText(errorMessage(error));
      return okJson(data);
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 6. Rank market opportunities / void areas
server.tool(
  "rank_market_opportunities",
  "Xếp hạng địa bàn (Tỉnh/TP hoặc Phường/Xã trong một Tỉnh) theo dân số, thu nhập bình quân, số lượng POI hoặc chỉ số 'vùng trắng' (underserved_desc = dân đông, thu nhập cao nhưng ít POI thuộc nhóm mục tiêu). Trả về bảng số liệu gọn kèm bounds để bản đồ bay tới.",
  {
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
    poiCategory: z.string().optional().describe("Nhóm POI để đếm độ phủ / đối thủ (VD: 'Siêu thị', 'Nhà thuốc')."),
    minPopulation: z.number().int().min(0).optional().describe("Ngưỡng dân số tối thiểu."),
    minIncomeVnd: z.number().min(0).optional().describe("Ngưỡng thu nhập bình quân tháng tối thiểu (VND/người/tháng)."),
    sortBy: z
      .enum(["population_desc", "income_desc", "pois_desc", "pois_asc", "underserved_desc"])
      .default("underserved_desc")
      .describe("Tiêu chí xếp hạng: population_desc, income_desc, pois_desc, pois_asc, underserved_desc (tìm vùng trắng)."),
    limit: z.number().int().min(1).max(15).default(8).describe("Số địa bàn tối đa trả về (1–15)."),
  },
  async ({ asOfDate, level, parentId, poiCategory, minPopulation, minIncomeVnd, sortBy, limit }) => {
    try {
      const supabase = createUserScopedSupabase();
      const { data, error } = await supabase.rpc("rank_market_units", {
        p_as_of_date: asOfDate ?? new Date().toISOString().slice(0, 10),
        p_level: level,
        p_parent_id: parentId ?? null,
        p_poi_category: poiCategory ?? null,
        p_min_population: minPopulation ?? null,
        p_min_income: minIncomeVnd ?? null,
        p_sort_by: sortBy,
        p_limit: Math.min(limit, 15),
      });
      if (error) return failText(errorMessage(error));
      return okJson(data);
    } catch (err) {
      return failText(errorMessage(err));
    }
  },
);

// 7. List available H3 datasets & POI categories
server.tool(
  "list_h3_and_poi_metadata",
  "Liệt kê các kỳ dữ liệu, độ phân giải và nguồn của lưới H3 cùng danh sách đầy đủ tên các nhóm POI hiện có trong hệ thống (giúp dùng đúng tên nhóm POI chính xác khi lọc).",
  {},
  async () => {
    try {
      const supabase = createUserScopedSupabase();
      const [h3Res, catRes] = await Promise.all([
        supabase
          .from("h3_market_grid")
          .select("period_start, resolution, source")
          .order("period_start", { ascending: false })
          .limit(300),
        supabase.from("pois").select("category").order("category", { ascending: true }).limit(1000),
      ]);
      if (h3Res.error) return failText(errorMessage(h3Res.error));
      if (catRes.error) return failText(errorMessage(catRes.error));

      const seenH3 = new Set<string>();
      const h3Datasets: Array<{ periodStart: string; resolution: number; source: string }> = [];
      for (const row of h3Res.data ?? []) {
        const key = `${row.period_start}|${row.resolution}|${row.source}`;
        if (seenH3.has(key)) continue;
        seenH3.add(key);
        h3Datasets.push({
          periodStart: String(row.period_start),
          resolution: Number(row.resolution),
          source: String(row.source),
        });
        if (h3Datasets.length >= 50) break;
      }

      const categories = Array.from(
        new Set((catRes.data ?? []).map((row) => row.category).filter((val): val is string => Boolean(val))),
      ).sort((a, b) => a.localeCompare(b, "vi"));

      return okJson({ h3Datasets, poiCategories: categories });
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
