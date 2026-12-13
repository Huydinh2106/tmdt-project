import { listDemographicsForUnit } from "@/features/demographics/repository";
import { todayIsoDate } from "@/features/map/types/workspace-contracts";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import type { AreaReport, ReportMetric, ReportScope } from "./report";

async function getRadiusEstimates(scope: Extract<ReportScope, { kind: "radius" }>, signal: AbortSignal) {
  const { data, error } = await getSupabaseBrowser().rpc("get_area_report_radius_estimates", {
    p_lng: scope.lng, p_lat: scope.lat, p_radius_meters: scope.radiusMeters,
  }).abortSignal(signal);
  if (error) throw error;
  if (!data || typeof data !== "object" || Array.isArray(data)
    || !(data.population === null || (typeof data.population === "number" && Number.isSafeInteger(data.population) && data.population >= 0))
    || !(data.income === null || (typeof data.income === "number" && Number.isSafeInteger(data.income) && data.income >= 0))
    || typeof data.populationPeriod !== "string" || typeof data.incomePeriod !== "string"
    || typeof data.populationSource !== "string" || typeof data.incomeSource !== "string") {
    throw new Error("Kết quả ước tính theo bán kính không hợp lệ.");
  }
  return {
    population: data.population,
    income: data.income,
    populationPeriod: data.populationPeriod,
    incomePeriod: data.incomePeriod,
    populationSource: data.populationSource,
    incomeSource: data.incomeSource,
  };
}

export async function getAreaReport(scope: ReportScope, signal: AbortSignal): Promise<AreaReport> {
  const admin = scope.kind === "admin";
  const poi = getSupabaseBrowser().rpc("get_area_report_poi", admin
    ? { p_admin_unit_id: scope.id, p_reference_date: scope.referenceDate }
    : { p_lng: scope.lng, p_lat: scope.lat, p_radius_meters: scope.radiusMeters }).abortSignal(signal);
  const [{ data, error }, records, estimates] = await Promise.all([
    poi,
    admin ? listDemographicsForUnit(scope.id, signal, { useFixture: false }) : [],
    admin ? null : getRadiusEstimates(scope, signal),
  ]);
  if (error) throw error;
  if (!Array.isArray(data)) {
    throw new Error("Kết quả tổng hợp điểm quan tâm không hợp lệ.");
  }
  const groups = data.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row) || typeof row.category !== "string"
      || typeof row.count !== "number" || !Number.isSafeInteger(row.count) || row.count <= 0
      || !Array.isArray(row.sources) || !row.sources.every((source) => typeof source === "string")) {
      throw new Error("Kết quả tổng hợp điểm quan tâm không hợp lệ.");
    }
    return { category: row.category, count: row.count, sources: row.sources };
  });

  const filtered = admin ? records.filter((record) =>
    (!scope.period || record.periodStart === scope.period) && (!scope.source || record.source === scope.source)) : [];
  function metric(key: "population" | "incomePerCapitaMonthlyVnd", label: string, unit: string): ReportMetric {
    if (estimates) {
      const population = key === "population";
      const value = population ? estimates.population : estimates.income;
      return {
        label: `${label} (ước tính)`,
        unit,
        value,
        period: population ? estimates.populationPeriod : estimates.incomePeriod,
        source: population ? estimates.populationSource : estimates.incomeSource,
        note: value === null ? "Chưa đủ dữ liệu tại các địa bàn giao với vùng bán kính."
          : population ? "Phân bổ dân số xã/phường theo tỷ lệ diện tích giao, giả định phân bố đều trong từng xã/phường."
            : "Bình quân thu nhập tỉnh theo dân số phân bổ trong phần giao địa giới 2024. Chỉ dùng để tham khảo.",
      };
    }
    const record = filtered.find((item) => item[key] !== null);
    return record
      ? { label, unit, value: record[key], period: `${record.periodStart} / ${record.periodEnd}`, source: record.source }
      : { label, unit, value: null, note: "Chưa có dữ liệu cho kỳ và nguồn áp dụng." };
  }

  const total = groups.reduce((sum, row) => sum + row.count, 0);
  const sources = [...new Set(groups.flatMap((row) => row.sources))].sort((a, b) => a.localeCompare(b, "vi"));
  return {
    title: admin ? scope.name : scope.label || "Khu vực bán kính",
    kind: admin ? "Địa bàn" : "Khảo sát bán kính",
    date: todayIsoDate(),
    context: admin
      ? [{ label: "Mã địa bàn", value: scope.code }, { label: "Ngày tham chiếu địa giới", value: scope.referenceDate }]
      : [
          { label: "Kinh độ tâm", value: scope.lng, unit: "°" },
          { label: "Vĩ độ tâm", value: scope.lat, unit: "°" },
          { label: "Bán kính", value: scope.radiusMeters, unit: "m" },
        ],
    metrics: [
      metric("population", "Dân số", "người"),
      metric("incomePerCapitaMonthlyVnd", "Thu nhập bình quân", "VND/người/tháng"),
      { label: "Tổng điểm quan tâm", value: total, unit: "điểm", source: sources.join(", ") || undefined,
        note: total ? "Chưa có kỳ quan sát cho dữ liệu POI." : "Không có điểm quan tâm trong phạm vi dữ liệu." },
    ],
    groups: groups.map(({ category, count, sources }) => ({
      category, count, share: Math.round(1000 * count / total) / 10, source: sources.join(", "),
    })),
    method: admin ? "Đếm toàn bộ POI có vị trí nằm trong hoặc trên ranh giới địa bàn."
      : "Đếm toàn bộ POI có khoảng cách địa lý đến tâm không vượt quá bán kính đã chọn.",
  };
}
