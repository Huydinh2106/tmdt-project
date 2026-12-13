"use client";

import { useQuery } from "@tanstack/react-query";
import { ReportDownloads } from "@/features/area-reports/report-downloads";
import { useFilterStore } from "@/stores/filter-store";
import { useMemo, useState } from "react";
import {
  AdminBoundaryIcon,
  BookmarkFilledIcon,
  BookmarkIcon,
  CalendarIcon,
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  DownloadIcon,
  PlusIcon,
  ResetIcon,
  SwapIcon,
  WebgisAiIcon,
} from "@/components/icons";
import {
  GuestPromptCard,
  PanelSearchInput,
  PanelShell,
  PanelStatusBanner,
  SegmentedControl,
} from "@/components/workspace-panel/panel-primitives";
import { searchText } from "@/features/layers/geojson";
import {
  adminLevelLabel,
  HISTORICAL_PRESET_DATE,
  isUnitValidOnDate,
  todayIsoDate,
  type AdminLevel,
  type FeaturePanelProps,
} from "@/features/map/types/workspace-contracts";
import { listPoiCategories } from "@/features/poi/repository";
import { useMapStore } from "@/stores/map-store";
import styles from "./admin-units.module.css";
import {
  adminUnitsSearchQueryKey,
  getAdminComparisonProfiles,
  getCommuneCountsByProvince,
  getDemographicsMetricsByUnits,
  getPoiCountsForProvinceCommunes,
  getPoiCountsForProvinces,
  listCommunesForProvince,
  rankAdminMarketUnits,
  searchAdminUnits,
} from "./repository";
import { MAX_COMPARE_UNITS, useAdminExplorerStore, usePinnedAdminUnits } from "./store";
import type {
  AdminChoroplethMode,
  AdminComparisonProfile,
  AdminRankGoal,
  AdminRankSortBy,
  AdminSearchItem,
} from "./types";
import { usePickAdminUnit } from "./use-pick-admin-unit";

const INITIAL_VISIBLE_CARDS = 12;
const PAGE_STEP = 16;
const COMPARE_COLORS = ["#08876a", "#2563a8", "#c27422", "#b44c3a"] as const;

const intFmt = new Intl.NumberFormat("vi-VN");
const dec1Fmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const dec2Fmt = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function shortUnitName(name: string): string {
  return name.replace(/^Thành phố\s+/i, "TP. ");
}

function shortRegionLabel(region: string): string {
  if (region === "Đồng bằng sông Hồng") return "ĐB sông Hồng";
  if (region === "Đồng bằng sông Cửu Long") return "ĐBSCL";
  if (region === "Duyên hải Nam Trung Bộ") return "Nam Trung Bộ";
  if (region === "Trung du và miền núi phía Bắc") return "Trung du & MN Bắc";
  return region;
}

function formatCompactPopulation(value: number | null | undefined, loading = false): string {
  if (value === null || value === undefined) return loading ? "…" : "—";
  if (value >= 1_000_000) return `${dec2Fmt.format(value / 1_000_000)} tr`;
  if (value >= 1_000) return `${dec1Fmt.format(value / 1_000)} nghìn`;
  return intFmt.format(value);
}

function formatCompactIncome(value: number | null | undefined, loading = false): string {
  if (value === null || value === undefined) return loading ? "…" : "—";
  if (value >= 1_000_000) return `${dec1Fmt.format(value / 1_000_000)} tr/th`;
  if (value >= 1_000) return `${intFmt.format(Math.round(value / 1_000))}k/th`;
  return `${intFmt.format(value)} đ`;
}

function formatCompactPoi(value: number | null | undefined, loading = false): string {
  if (value === null || value === undefined) return loading ? "…" : "—";
  return intFmt.format(value);
}

function exportComparisonCsv(profiles: AdminComparisonProfile[]) {
  if (typeof window === "undefined" || profiles.length === 0) return;
  const headers = ["Chỉ tiêu", "Đơn vị", ...profiles.map((p) => p.unit.name)];
  const rows: string[][] = [
    ["Mã địa bàn", "Mã", ...profiles.map((p) => p.unit.code)],
    ["Cấp hành chính", "Cấp", ...profiles.map((p) => adminLevelLabel(p.unit.level))],
    ["Dân số", "người", ...profiles.map((p) => (p.population !== null ? String(p.population) : ""))],
    ["Số hộ gia đình", "hộ", ...profiles.map((p) => (p.households !== null ? String(p.households) : ""))],
    [
      "Mật độ dân số",
      "người/km²",
      ...profiles.map((p) => (p.densityPerKm2 !== null ? String(p.densityPerKm2) : "")),
    ],
    [
      "Thu nhập bình quân",
      "VND/người/tháng",
      ...profiles.map((p) => (p.incomePerCapitaMonthlyVnd !== null ? String(p.incomePerCapitaMonthlyVnd) : "")),
    ],
    [
      "Biến động dân số",
      "%",
      ...profiles.map((p) => (p.populationGrowthPct !== null ? `${p.populationGrowthPct}%` : "")),
    ],
    ["Tổng điểm POI", "điểm", ...profiles.map((p) => (p.poiCount !== null ? String(p.poiCount) : ""))],
    [
      "Mật độ POI / 10.000 dân",
      "POI/10k dân",
      ...profiles.map((p) => (p.poisPer10kPop !== null ? String(p.poisPer10kPop) : "")),
    ],
  ];

  const escapeCsv = (cell: string) => `"${cell.replaceAll('"', '""')}"`;
  const csv = "\uFEFF" + [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `so-sanh-dia-ban-${todayIsoDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const COLOR_MODES: { id: AdminChoroplethMode; label: string }[] = [
  { id: "none", label: "Mặc định" },
  { id: "population", label: "Dân số" },
  { id: "income", label: "Thu nhập" },
  { id: "pois", label: "POI" },
];

const RANK_GOALS: { id: AdminRankGoal; title: string; desc: string }[] = [
  {
    id: "underserved",
    title: "Vùng thiếu điểm bán",
    desc: "Dân đông, thu nhập tốt nhưng ít POI cùng ngành",
  },
  {
    id: "wealth",
    title: "Sức mua & dân số cao",
    desc: "Ưu tiên nơi tập trung dân cư và thu nhập cao",
  },
  {
    id: "busy",
    title: "Khu vực sầm uất nhất",
    desc: "Tập trung nhiều cửa hàng và điểm dịch vụ",
  },
];

export function AdminUnitPanel({
  userId,
  configured,
  selectedAdminUnit,
  referenceDate,
  onSelectAdminUnit,
  onNavigateTab,
}: FeaturePanelProps) {
  const { periodStart, source } = useFilterStore((state) => state.demographics);
  const adminLevelFilter = useMapStore((state) => state.adminLevelFilter);
  const setAdminLevelFilter = useMapStore((state) => state.setAdminLevelFilter);
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const setProvinceDrilldownActive = useMapStore((state) => state.setProvinceDrilldownActive);
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);

  const view = useAdminExplorerStore((state) => state.view);
  const previousView = useAdminExplorerStore((state) => state.previousView);
  const choroplethMode = useAdminExplorerStore((state) => state.choroplethMode);
  const drilledProvince = useAdminExplorerStore((state) => state.drilledProvince);
  const compareUnits = useAdminExplorerStore((state) => state.compareUnits);
  const setView = useAdminExplorerStore((state) => state.setView);
  const openCompareView = useAdminExplorerStore((state) => state.openCompareView);
  const setChoroplethMode = useAdminExplorerStore((state) => state.setChoroplethMode);
  const setDrilledProvince = useAdminExplorerStore((state) => state.setDrilledProvince);
  const toggleCompareUnit = useAdminExplorerStore((state) => state.toggleCompareUnit);
  const removeCompareUnit = useAdminExplorerStore((state) => state.removeCompareUnit);
  const clearCompareUnits = useAdminExplorerStore((state) => state.clearCompareUnits);

  const { pinnedUnits, togglePinnedUnit } = usePinnedAdminUnits(userId);
  const { pickingId, pickError, pickUnit } = usePickAdminUnit(onSelectAdminUnit);

  const [dateOpen, setDateOpen] = useState(false);
  const [localQuery, setLocalQuery] = useState("");
  const [regionChip, setRegionChip] = useState<string>("all");
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_VISIBLE_CARDS);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);

  // Potential Finder ("Tìm tiềm năng") local controls
  const [rankGoal, setRankGoal] = useState<AdminRankGoal>("underserved");
  const [rankLevel, setRankLevel] = useState<"commune" | "province">("commune");
  const [rankCategory, setRankCategory] = useState<string>("");
  const [presetHighPop, setPresetHighPop] = useState(false);
  const [presetHighIncome, setPresetHighIncome] = useState(false);
  const [rankScopeGlobal, setRankScopeGlobal] = useState(false);

  const canQuery = Boolean(userId && configured);
  const isCurrentPeriod = referenceDate >= "2025-07-01";
  const isHistoricalPreset = referenceDate === HISTORICAL_PRESET_DATE;

  const activeDrilledProvince =
    drilledProvince &&
    adminLevelFilter !== "district" &&
    isUnitValidOnDate(drilledProvince.validFrom, drilledProvince.validTo, referenceDate)
      ? drilledProvince
      : null;

  const baseBrowseLevel: AdminLevel = adminLevelFilter === "district" ? "district" : "province";

  // 1. Nationwide provinces (34 current / 63 historical) or historical districts
  const provinceDirectory = useQuery({
    queryKey: adminUnitsSearchQueryKey(userId, "", referenceDate, baseBrowseLevel, 100),
    queryFn: ({ signal }) =>
      searchAdminUnits({ query: "", asOfDate: referenceDate, level: baseBrowseLevel, limit: 100 }, signal),
    enabled: canQuery,
    staleTime: 5 * 60_000,
  });

  const provinces = useMemo(() => provinceDirectory.data?.items ?? [], [provinceDirectory.data]);
  const provinceIds = useMemo(() => provinces.map((p) => p.id), [provinces]);

  // 2. Exact commune count per province (cached 10 min)
  const communeCountsQuery = useQuery({
    queryKey: ["admin-commune-counts", userId, referenceDate, provinceIds],
    queryFn: ({ signal }) => getCommuneCountsByProvince(provinceIds, referenceDate, signal),
    enabled: canQuery && baseBrowseLevel === "province" && provinceIds.length > 0,
    staleTime: 10 * 60_000,
  });

  // 3. Drilled province's communes (up to ~280 communes, lightweight metadata without geometry)
  const drilledCommunesQuery = useQuery({
    queryKey: ["admin-province-communes", userId, activeDrilledProvince?.id, referenceDate],
    queryFn: ({ signal }) =>
      listCommunesForProvince(
        {
          id: activeDrilledProvince!.id,
          name: activeDrilledProvince!.name,
          regionName: activeDrilledProvince!.regionName,
        },
        referenceDate,
        signal,
      ),
    enabled: canQuery && Boolean(activeDrilledProvince),
    staleTime: 5 * 60_000,
  });

  // Determine which unit IDs are currently displayed in Browse so we enrich their demographics
  const activeBrowsePool = useMemo<AdminSearchItem[]>(() => {
    if (activeDrilledProvince) return drilledCommunesQuery.data ?? [];
    if (regionChip === "pinned") return pinnedUnits;
    return provinces;
  }, [activeDrilledProvince, drilledCommunesQuery.data, pinnedUnits, provinces, regionChip]);

  const metricsTargetIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of activeBrowsePool) ids.add(item.id);
    if (activeDrilledProvince) ids.add(activeDrilledProvince.id);
    return Array.from(ids).sort();
  }, [activeBrowsePool, activeDrilledProvince]);

  const demographicsMetricsQuery = useQuery({
    queryKey: ["admin-browse-demographics", userId, metricsTargetIds],
    queryFn: ({ signal }) => getDemographicsMetricsByUnits(metricsTargetIds, signal),
    enabled: canQuery && metricsTargetIds.length > 0,
    staleTime: 5 * 60_000,
  });

  const provincePoisQuery = useQuery({
    queryKey: ["admin-province-pois", userId, referenceDate],
    queryFn: ({ signal }) => getPoiCountsForProvinces(referenceDate, signal),
    enabled: canQuery && baseBrowseLevel === "province" && provinces.length > 0,
    staleTime: 5 * 60_000,
  });

  const drilledProvincePoisQuery = useQuery({
    queryKey: ["admin-drilled-province-pois", userId, activeDrilledProvince?.id],
    queryFn: ({ signal }) => getPoiCountsForProvinceCommunes(activeDrilledProvince!.id, signal),
    enabled: canQuery && Boolean(activeDrilledProvince),
    staleTime: 5 * 60_000,
  });

  // POI categories for Potential Finder chips
  const poiCategoriesQuery = useQuery({
    queryKey: ["poi-categories", userId],
    queryFn: ({ signal }) => listPoiCategories(signal),
    enabled: canQuery && view === "rank",
    staleTime: 10 * 60_000,
  });

  const topCategoryOptions = useMemo(
    () => (poiCategoriesQuery.data ?? []).slice(0, 6).map((entry) => entry.category),
    [poiCategoriesQuery.data],
  );

  // Potential Finder ("Tìm tiềm năng") query via rank_market_units RPC
  const rankSortBy: AdminRankSortBy =
    rankGoal === "underserved"
      ? "underserved_desc"
      : rankGoal === "busy"
        ? "pois_desc"
        : presetHighIncome
          ? "income_desc"
          : "population_desc";

  const scopedRankProvince: AdminSearchItem | null =
    !rankScopeGlobal && rankLevel === "commune"
      ? (activeDrilledProvince ?? (selectedAdminUnit?.level === "province" ? selectedAdminUnit : null))
      : null;

  const minPopThreshold = presetHighPop ? (rankLevel === "province" ? 2_500_000 : 50_000) : null;
  const minIncomeThreshold = presetHighIncome ? 7_500_000 : null;
  const effectiveRankCategory = rankGoal === "wealth" ? "" : rankCategory;

  const rankQuery = useQuery({
    queryKey: [
      "admin-rank-market",
      userId,
      referenceDate,
      rankLevel,
      scopedRankProvince?.id ?? null,
      effectiveRankCategory,
      minPopThreshold,
      minIncomeThreshold,
      rankSortBy,
    ],
    queryFn: ({ signal }) =>
      rankAdminMarketUnits(
        {
          asOfDate: referenceDate,
          level: rankLevel,
          parentId: scopedRankProvince?.id ?? null,
          poiCategory: effectiveRankCategory || undefined,
          minPopulation: minPopThreshold,
          minIncome: minIncomeThreshold,
          sortBy: rankSortBy,
          limit: 10,
        },
        signal,
      ),
    enabled: canQuery && view === "rank",
    staleTime: 2 * 60_000,
  });

  // Comparison profiles query
  const compareUnitIdsKey = useMemo(() => compareUnits.map((u) => u.id).join(","), [compareUnits]);
  const compareQuery = useQuery({
    queryKey: ["admin-comparison-profiles", userId, compareUnitIdsKey],
    queryFn: ({ signal }) => getAdminComparisonProfiles(compareUnits, signal),
    enabled: canQuery && view === "compare" && compareUnits.length >= 2,
    staleTime: 2 * 60_000,
  });

  const regionChips = useMemo(() => {
    const seen = new Set<string>();
    for (const p of provinces) {
      if (p.regionName) seen.add(p.regionName);
    }
    return Array.from(seen);
  }, [provinces]);

  const pinnedIdSet = useMemo(() => new Set(pinnedUnits.map((u) => u.id)), [pinnedUnits]);
  const compareIdSet = useMemo(() => new Set(compareUnits.map((u) => u.id)), [compareUnits]);

  function resolvePoiCount(unit: AdminSearchItem): number | null {
    if (unit.level === "province") {
      if (activeDrilledProvince?.id === unit.id && drilledProvincePoisQuery.data) {
        return drilledProvincePoisQuery.data.provincePoiTotal;
      }
      const val = provincePoisQuery.data?.[unit.id];
      return typeof val === "number" ? val : null;
    }
    if (activeDrilledProvince && drilledProvincePoisQuery.data) {
      const wardVal = drilledProvincePoisQuery.data.communePoiCounts[unit.id];
      if (typeof wardVal === "number") return wardVal;
      if (drilledProvincePoisQuery.data.exhaustive) return 0;
    }
    return null;
  }

  const filteredBrowseItems = useMemo(() => {
    const q = searchText(localQuery.trim());
    let list = [...activeBrowsePool];

    if (!activeDrilledProvince && regionChip !== "all" && regionChip !== "pinned") {
      list = list.filter((item) => item.regionName === regionChip);
    }

    if (q) {
      list = list.filter(
        (item) =>
          searchText(item.name).includes(q) ||
          searchText(item.code).includes(q) ||
          (item.parentName ? searchText(item.parentName).includes(q) : false) ||
          (item.regionName ? searchText(item.regionName).includes(q) : false),
      );
    }

    const demoMap = demographicsMetricsQuery.data ?? {};
    if (choroplethMode === "population") {
      list.sort((a, b) => (demoMap[b.id]?.population ?? -1) - (demoMap[a.id]?.population ?? -1) || a.name.localeCompare(b.name, "vi"));
    } else if (choroplethMode === "income") {
      list.sort(
        (a, b) =>
          (demoMap[b.id]?.incomePerCapitaMonthlyVnd ?? -1) - (demoMap[a.id]?.incomePerCapitaMonthlyVnd ?? -1) ||
          a.name.localeCompare(b.name, "vi"),
      );
    } else if (choroplethMode === "pois") {
      list.sort((a, b) => (resolvePoiCount(b) ?? -1) - (resolvePoiCount(a) ?? -1) || a.name.localeCompare(b.name, "vi"));
    }

    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeBrowsePool,
    activeDrilledProvince,
    choroplethMode,
    demographicsMetricsQuery.data,
    drilledProvincePoisQuery.data,
    localQuery,
    provincePoisQuery.data,
    regionChip,
  ]);

  const maxBrowseMetric = useMemo(() => {
    if (choroplethMode === "none") return 1;
    const demoMap = demographicsMetricsQuery.data ?? {};
    let max = 1;
    for (const item of filteredBrowseItems) {
      const val =
        choroplethMode === "population"
          ? (demoMap[item.id]?.population ?? 0)
          : choroplethMode === "income"
            ? (demoMap[item.id]?.incomePerCapitaMonthlyVnd ?? 0)
            : (resolvePoiCount(item) ?? 0);
      if (val > max) max = val;
    }
    return max;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choroplethMode, demographicsMetricsQuery.data, drilledProvincePoisQuery.data, filteredBrowseItems, provincePoisQuery.data]);

  function handleSelectColorMode(nextMode: AdminChoroplethMode) {
    setChoroplethMode(nextMode);
    if (nextMode !== "none") {
      setLayerSetting("dia-gioi", { visible: true });
    }
  }

  function handleDrillProvince(province: AdminSearchItem) {
    setDrilledProvince(province);
    setLocalQuery("");
    setVisibleLimit(INITIAL_VISIBLE_CARDS);
    setRankScopeGlobal(false);
    if (adminLevelFilter === "province" || adminLevelFilter === "district") {
      setAdminLevelFilter("auto");
    }
    void pickUnit(province);
  }

  function handleExitDrilldown() {
    setDrilledProvince(null);
    setLocalQuery("");
    setVisibleLimit(INITIAL_VISIBLE_CARDS);
    setProvinceDrilldownActive(false);
  }

  function handleToggleCompare(unit: AdminSearchItem) {
    setCompareNotice(null);
    const outcome = toggleCompareUnit(unit);
    if (outcome === "limit") {
      setCompareNotice(`Chỉ so sánh tối đa ${MAX_COMPARE_UNITS} địa bàn cùng lúc.`);
    }
  }

  function handleAskAiForTopRanked() {
    const items = rankQuery.data ?? [];
    if (items.length === 0) return;
    const topNames = items
      .slice(0, 5)
      .map((item) => item.name)
      .join(", ");
    const goalDesc =
      rankGoal === "underserved"
        ? `vùng tiềm năng còn ít điểm bán${effectiveRankCategory ? ` ngành ${effectiveRankCategory}` : ""}`
        : rankGoal === "wealth"
          ? "quy mô dân số và thu nhập cao"
          : `mật độ điểm bán sầm uất${effectiveRankCategory ? ` ngành ${effectiveRankCategory}` : ""}`;
    setAiPendingPrompt(
      `Phân tích và so sánh cơ hội thị trường của nhóm địa bàn nổi bật theo tiêu chí ${goalDesc}: ${topNames}`,
    );
    onNavigateTab("ai");
  }

  function handleAskAiForCompare() {
    if (compareUnits.length < 2) return;
    const names = compareUnits.map((u) => u.name).join(", ");
    setAiPendingPrompt(
      `So sánh chi tiết tiềm năng thị trường, dân số, thu nhập và mật độ điểm quan tâm (POI) giữa các địa bàn: ${names}`,
    );
    onNavigateTab("ai");
  }

  const hasCustomFilters = Boolean(
    !isCurrentPeriod ||
      adminLevelFilter !== "auto" ||
      choroplethMode !== "none" ||
      activeDrilledProvince ||
      regionChip !== "all" ||
      localQuery.trim(),
  );

  if (!configured || !userId) {
    return (
      <PanelShell>
        <GuestPromptCard
          configured={configured}
          icon={AdminBoundaryIcon}
          title="Địa bàn & nhân khẩu học"
          description="Đăng nhập để khám phá tỉnh/thành phố, khoan sâu phường/xã, tô màu bản đồ theo dân số/thu nhập và đối chiếu trực tiếp tối đa 4 địa bàn."
        />
      </PanelShell>
    );
  }

  const coverage = provinceDirectory.data?.coverage;
  const visibleBrowseItems = filteredBrowseItems.slice(0, visibleLimit);
  const remainingCount = Math.max(0, filteredBrowseItems.length - visibleBrowseItems.length);
  const demoMetrics = demographicsMetricsQuery.data ?? {};
  const drilledSummaryDemo = activeDrilledProvince ? demoMetrics[activeDrilledProvince.id] : undefined;
  const drilledCommuneTotal = activeDrilledProvince
    ? (drilledCommunesQuery.data?.length ?? communeCountsQuery.data?.[activeDrilledProvince.id] ?? null)
    : null;
  const showBrowseSearchInHeader =
    view === "browse" &&
    !provinceDirectory.isPending &&
    !provinceDirectory.isError &&
    Boolean(!coverage || (coverage.hasAnyUnits && coverage.hasUnitsOnDate)) &&
    !(baseBrowseLevel === "district" && provinces.length === 0);

  return (
    <PanelShell
      stickyTop={
        <>
          {/* Top Period Switch + Date Trigger (Synchronized label with Map HUD) */}
          <div className={styles.topBar}>
            <div className={styles.periodQuick} role="group" aria-label="Mốc thời kỳ địa giới">
              <button
                type="button"
                className={styles.periodQuickBtn}
                aria-pressed={isCurrentPeriod}
                title="Địa giới hành chính hiện hành (từ 01/07/2025)"
                onClick={() => {
                  setReferenceDate(todayIsoDate());
                  if (adminLevelFilter === "district") setAdminLevelFilter("auto");
                  setDateOpen(false);
                }}
              >
                Hiện hành
              </button>
              <button
                type="button"
                className={styles.periodQuickBtn}
                aria-pressed={!isCurrentPeriod}
                title="Địa giới hành chính trước đợt sắp xếp 01/07/2025"
                onClick={() => {
                  setReferenceDate(HISTORICAL_PRESET_DATE);
                  setDrilledProvince(null);
                  setDateOpen(false);
                }}
              >
                Trước 07/2025
              </button>
            </div>

            <button
              type="button"
              className={styles.dateChip}
              aria-expanded={dateOpen}
              title="Chọn ngày tham chiếu hoặc cấp hiển thị bản đồ"
              onClick={() => setDateOpen((prev) => !prev)}
            >
              <CalendarIcon size={13} />
              <span>{formatDisplayDate(referenceDate)}</span>
            </button>
          </div>

          {dateOpen && (
            <div className={styles.datePopover}>
              <div className={styles.datePopoverHead}>
                <span>Ngày tham chiếu &amp; cấp bản đồ</span>
                <button type="button" className="gis-text-button" onClick={() => setDateOpen(false)}>
                  Đóng
                </button>
              </div>

              <div className="gis-field-row">
                <label>
                  <span>Ngày hiệu lực</span>
                  <span className="gis-field">
                    <input
                      type="date"
                      name="reference-date"
                      value={referenceDate}
                      onChange={(event) => {
                        const next = event.target.value;
                        setReferenceDate(next);
                        if (next && next < "2025-07-01") setDrilledProvince(null);
                      }}
                    />
                  </span>
                </label>

                <label>
                  <span>Cấp trên bản đồ</span>
                  <span className="gis-field">
                    <select
                      name="admin-level"
                      value={adminLevelFilter}
                      onChange={(event) => {
                        const nextLevel = event.target.value as "auto" | AdminLevel;
                        setAdminLevelFilter(nextLevel);
                        if (nextLevel === "district") setDrilledProvince(null);
                      }}
                    >
                      <option value="auto">Tự động theo zoom</option>
                      <option value="province">Tỉnh / TP</option>
                      <option value="commune">Phường / Xã</option>
                      <option value="district">Quận / Huyện (cũ)</option>
                    </select>
                  </span>
                </label>
              </div>

              {!isCurrentPeriod && !isHistoricalPreset && (
                <button
                  type="button"
                  className="gis-text-button"
                  onClick={() => setReferenceDate(HISTORICAL_PRESET_DATE)}
                >
                  Chuyển về mốc mẫu trước sáp nhập ({HISTORICAL_PRESET_DATE})
                </button>
              )}
            </div>
          )}

          {selectedAdminUnit && isUnitValidOnDate(selectedAdminUnit.validFrom, selectedAdminUnit.validTo, referenceDate) && (
            <section aria-label="Báo cáo địa bàn">
              <strong>{selectedAdminUnit.name}</strong>
              <ReportDownloads
                key={JSON.stringify([userId, selectedAdminUnit.id, referenceDate, periodStart, source])}
                scope={{
                  kind: "admin",
                  id: selectedAdminUnit.id,
                  name: selectedAdminUnit.name,
                  code: selectedAdminUnit.code,
                  referenceDate,
                  period: periodStart,
                  source,
                }}
                userId={userId}
              />
            </section>
          )}

          {view !== "compare" ? (
            <SegmentedControl
              options={[
                { id: "browse" as const, label: "Khám phá" },
                { id: "rank" as const, label: "Tìm tiềm năng" },
              ]}
              value={view === "rank" ? "rank" : "browse"}
              onChange={(next) => setView(next)}
              ariaLabel="Chế độ tra cứu địa bàn"
              asTabs
            />
          ) : (
            <div className={styles.compareHeaderRow}>
              <button type="button" className={styles.backLink} onClick={() => setView(previousView)}>
                ← Quay lại danh sách
              </button>
              {compareUnits.length > 0 && (
                <button type="button" className="gis-text-button" onClick={clearCompareUnits}>
                  Xóa chọn
                </button>
              )}
            </div>
          )}

          {showBrowseSearchInHeader && (
            <PanelSearchInput
              name="admin-local-filter"
              ariaLabel={
                activeDrilledProvince
                  ? `Lọc phường/xã trong ${activeDrilledProvince.name}`
                  : "Lọc nhanh tên tỉnh hoặc mã địa bàn"
              }
              placeholder={
                activeDrilledProvince
                  ? `Lọc phường/xã trong ${shortUnitName(activeDrilledProvince.name)}…`
                  : "Lọc nhanh tên tỉnh hoặc mã…"
              }
              value={localQuery}
              onChange={(next) => {
                setLocalQuery(next);
                setVisibleLimit(INITIAL_VISIBLE_CARDS);
              }}
              onClear={() => {
                setLocalQuery("");
                setVisibleLimit(INITIAL_VISIBLE_CARDS);
              }}
            />
          )}
        </>
      }
      footer={
        compareUnits.length > 0 && view !== "compare" ? (
          <div className={styles.compareTray} role="region" aria-label="Khay so sánh địa bàn">
            <div className={styles.compareTrayInfo}>
              <span className={styles.compareTrayTitle}>
                Đã chọn {compareUnits.length}/{MAX_COMPARE_UNITS} địa bàn
              </span>
              <span className={styles.compareTrayNames}>
                {compareUnits.map((u) => shortUnitName(u.name)).join(", ")}
              </span>
            </div>
            <div className={styles.compareTrayActions}>
              <button type="button" className={styles.trayClearBtn} onClick={clearCompareUnits}>
                Xóa
              </button>
              <button
                type="button"
                className={styles.trayGoBtn}
                onClick={() => {
                  if (compareUnits.length < 2) {
                    setCompareNotice("Chọn thêm ít nhất 1 địa bàn nữa để bắt đầu so sánh.");
                    return;
                  }
                  setCompareNotice(null);
                  openCompareView();
                }}
              >
                {compareUnits.length >= 2 ? "So sánh →" : "Chọn thêm 1"}
              </button>
            </div>
          </div>
        ) : null
      }
    >
      {(pickError || compareNotice) && (
        <PanelStatusBanner tone={pickError ? "danger" : "warning"} message={pickError ?? compareNotice} />
      )}

      {/* ==================== MODE 1: KHÁM PHÁ ==================== */}
      {view === "browse" && (
        <>
          {provinceDirectory.isPending ? (
            <div role="status" aria-label="Đang tải danh mục địa bàn" className="gis-skeleton-stack">
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
            </div>
          ) : provinceDirectory.isError ? (
            <PanelStatusBanner
              tone="danger"
              message="Không thể tải danh mục địa giới lúc này."
              actions={
                <button type="button" className="gis-text-button" onClick={() => void provinceDirectory.refetch()}>
                  Thử lại
                </button>
              }
            />
          ) : coverage && !coverage.hasAnyUnits ? (
            <div className="gis-empty">
              <AdminBoundaryIcon size={20} />
              <p>Chưa có dữ liệu địa giới hành chính trong hệ thống.</p>
            </div>
          ) : coverage && !coverage.hasUnitsOnDate ? (
            <div className="gis-empty">
              <CalendarIcon size={20} />
              <p>
                Ngày <strong>{referenceDate}</strong> nằm ngoài phạm vi dữ liệu
                {coverage.minDate
                  ? ` (${coverage.minDate}${
                      coverage.hasOpenEnded ? " – hiện tại" : coverage.maxDate ? ` – ${coverage.maxDate}` : ""
                    })`
                  : ""}
                .
              </p>
              {coverage.minDate && (
                <button
                  type="button"
                  className="gis-neutral-button gis-inline-cta"
                  onClick={() => setReferenceDate(coverage.hasOpenEnded ? todayIsoDate() : coverage.minDate!)}
                >
                  Chuyển sang ngày có dữ liệu
                </button>
              )}
            </div>
          ) : baseBrowseLevel === "district" && provinces.length === 0 ? (
            <div className="gis-empty">
              <AdminBoundaryIcon size={20} />
              <p>Cấp Quận / Huyện không có đơn vị hiệu lực tại ngày {formatDisplayDate(referenceDate)}.</p>
              <button
                type="button"
                className="gis-neutral-button gis-inline-cta"
                onClick={() => {
                  setAdminLevelFilter("auto");
                  if (isCurrentPeriod) setReferenceDate(HISTORICAL_PRESET_DATE);
                }}
              >
                {isCurrentPeriod ? "Xem mốc trước 07/2025" : "Về chế độ tự động"}
              </button>
            </div>
          ) : (
            <>
              {/* Drilled-down Province Summary Header */}
              {activeDrilledProvince && (
                <div className={styles.drillHero}>
                  <button type="button" className={styles.backLink} onClick={handleExitDrilldown}>
                    ← Tất cả {intFmt.format(provinces.length)} tỉnh / thành phố
                  </button>
                  <div>
                    <div className={styles.drillTitle}>{activeDrilledProvince.name}</div>
                    <div className={styles.drillSub}>
                      {[
                        activeDrilledProvince.regionName,
                        drilledCommuneTotal !== null ? `${intFmt.format(drilledCommuneTotal)} phường/xã` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  <div className={styles.drillStats}>
                    <div>
                      <span className={styles.metricLabel}>Dân số</span>
                      <span className={styles.metricValue}>
                        {formatCompactPopulation(drilledSummaryDemo?.population, demographicsMetricsQuery.isPending)}
                      </span>
                    </div>
                    <div>
                      <span className={styles.metricLabel}>Thu nhập</span>
                      <span className={styles.metricValue}>
                        {formatCompactIncome(
                          drilledSummaryDemo?.incomePerCapitaMonthlyVnd,
                          demographicsMetricsQuery.isPending,
                        )}
                      </span>
                    </div>
                    <div>
                      <span className={styles.metricLabel}>Điểm POI</span>
                      <span className={styles.metricValue}>
                        {formatCompactPoi(
                          resolvePoiCount(activeDrilledProvince),
                          drilledProvincePoisQuery.isPending,
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* 1-Tap Horizontal Region & Pinned Chips (nationwide view) */}
              {!activeDrilledProvince && (
                <div className={styles.chipStrip} role="group" aria-label="Lọc theo vùng kinh tế hoặc đã ghim">
                  <button
                    type="button"
                    className={styles.chip}
                    aria-pressed={regionChip === "all"}
                    onClick={() => {
                      setRegionChip("all");
                      setVisibleLimit(INITIAL_VISIBLE_CARDS);
                    }}
                  >
                    Tất cả ({intFmt.format(provinces.length)})
                  </button>
                  <button
                    type="button"
                    className={styles.chip}
                    aria-pressed={regionChip === "pinned"}
                    onClick={() => {
                      setRegionChip("pinned");
                      setVisibleLimit(INITIAL_VISIBLE_CARDS);
                    }}
                  >
                    Đã ghim{pinnedUnits.length > 0 ? ` (${pinnedUnits.length})` : ""}
                  </button>
                  {regionChips.map((region) => (
                    <button
                      key={region}
                      type="button"
                      className={styles.chip}
                      aria-pressed={regionChip === region}
                      onClick={() => {
                        setRegionChip(region);
                        setVisibleLimit(INITIAL_VISIBLE_CARDS);
                      }}
                    >
                      {shortRegionLabel(region)}
                    </button>
                  ))}
                </div>
              )}

              {/* 1-Tap Thematic Map Coloring Bar */}
              <div className={styles.colorBarRow}>
                <span className={styles.colorBarLabel}>Bản đồ màu</span>
                <div className={styles.colorModes} role="group" aria-label="Tô màu bản đồ theo chỉ số">
                  {COLOR_MODES.map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      className={styles.colorModeBtn}
                      aria-pressed={choroplethMode === mode.id}
                      onClick={() => handleSelectColorMode(mode.id)}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Count & Reset Row */}
              <div className={styles.metaRow}>
                <span>
                  {activeDrilledProvince
                    ? `${intFmt.format(visibleBrowseItems.length)} / ${intFmt.format(filteredBrowseItems.length)} phường, xã`
                    : regionChip === "pinned"
                      ? `${intFmt.format(filteredBrowseItems.length)} địa bàn đã ghim`
                      : `${intFmt.format(visibleBrowseItems.length)} / ${intFmt.format(filteredBrowseItems.length)} ${
                          baseBrowseLevel === "district" ? "quận, huyện" : "tỉnh, thành phố"
                        }`}
                </span>
                {choroplethMode !== "none" ? (
                  <span className={styles.metaHighlight}>
                    Xếp theo {COLOR_MODES.find((m) => m.id === choroplethMode)?.label.toLowerCase()}
                  </span>
                ) : hasCustomFilters ? (
                  <button
                    type="button"
                    className="gis-text-button"
                    onClick={() => {
                      setReferenceDate(todayIsoDate());
                      setAdminLevelFilter("auto");
                      setChoroplethMode("none");
                      setDrilledProvince(null);
                      setRegionChip("all");
                      setLocalQuery("");
                      setVisibleLimit(INITIAL_VISIBLE_CARDS);
                    }}
                  >
                    <ResetIcon size={11} style={{ display: "inline", marginRight: 3, verticalAlign: "-1px" }} />
                    Đặt lại
                  </button>
                ) : null}
              </div>

              {/* Browse Cards List */}
              {activeDrilledProvince && drilledCommunesQuery.isPending ? (
                <div role="status" aria-label="Đang tải danh sách phường/xã" className="gis-skeleton-stack">
                  <div className="gis-skeleton gis-skeleton-row" />
                  <div className="gis-skeleton gis-skeleton-row" />
                  <div className="gis-skeleton gis-skeleton-row" />
                </div>
              ) : activeDrilledProvince && drilledCommunesQuery.isError ? (
                <div role="alert" className="gis-layer-alert">
                  <span>Không thể tải danh sách phường/xã của {activeDrilledProvince.name}.</span>
                  <button
                    type="button"
                    className="gis-text-button"
                    onClick={() => void drilledCommunesQuery.refetch()}
                  >
                    Thử lại
                  </button>
                </div>
              ) : visibleBrowseItems.length === 0 ? (
                <div className="gis-empty">
                  <AdminBoundaryIcon size={20} />
                  <p>
                    {regionChip === "pinned" && pinnedUnits.length === 0
                      ? "Chưa có địa bàn nào được ghim. Bấm nút Ghim trên thẻ tỉnh hoặc phường/xã để lưu nhanh vào đây."
                      : "Không tìm thấy địa bàn phù hợp với bộ lọc hiện tại."}
                  </p>
                  {(localQuery || regionChip !== "all") && (
                    <button
                      type="button"
                      className="gis-neutral-button gis-inline-cta"
                      onClick={() => {
                        setLocalQuery("");
                        setRegionChip("all");
                      }}
                    >
                      Xóa bộ lọc
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <ul className={styles.cardList} aria-label="Danh sách địa bàn">
                    {visibleBrowseItems.map((item) => {
                      const active = selectedAdminUnit?.id === item.id;
                      const pinned = pinnedIdSet.has(item.id);
                      const compared = compareIdSet.has(item.id);
                      const demo = demoMetrics[item.id];
                      const poiCount = resolvePoiCount(item);
                      const childCommuneCount =
                        item.level === "province" ? (communeCountsQuery.data?.[item.id] ?? null) : null;
                      const canDrillCommunes =
                        item.level === "province" &&
                        !activeDrilledProvince &&
                        (childCommuneCount === null ? isCurrentPeriod : childCommuneCount > 0);

                      const poiPending =
                        item.level === "province" ? provincePoisQuery.isPending : drilledProvincePoisQuery.isPending;

                      const rawIntensity =
                        choroplethMode === "population"
                          ? (demo?.population ?? 0)
                          : choroplethMode === "income"
                            ? (demo?.incomePerCapitaMonthlyVnd ?? 0)
                            : choroplethMode === "pois"
                              ? (poiCount ?? 0)
                              : 0;
                      const barPct =
                        choroplethMode !== "none" && rawIntensity > 0
                          ? Math.max(6, Math.round((rawIntensity / maxBrowseMetric) * 100))
                          : 0;
                      const barColor =
                        choroplethMode === "income"
                          ? "#d88322"
                          : choroplethMode === "pois"
                            ? "#cf5c49"
                            : "#08876a";

                      return (
                        <li key={item.id}>
                          <article
                            className={styles.unitCard}
                            data-active={active}
                            aria-busy={pickingId === item.id || undefined}
                            onClick={() => void pickUnit(item)}
                          >
                            <div className={styles.cardHead}>
                              <div className={styles.cardTitleWrap}>
                                <strong className={styles.cardTitle}>{item.name}</strong>
                                <span className={styles.cardSub}>
                                  {[
                                    item.parentName ? shortUnitName(item.parentName) : item.regionName,
                                    `Mã ${item.code}`,
                                    item.validTo ? `Trước ${item.validTo}` : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              </div>

                              {canDrillCommunes && (
                                <button
                                  type="button"
                                  className={styles.drillPill}
                                  title={`Xem danh sách phường/xã của ${item.name}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleDrillProvince(item);
                                  }}
                                >
                                  <span>
                                    {childCommuneCount !== null ? `${intFmt.format(childCommuneCount)} xã` : "Xem xã"}
                                  </span>
                                  <ChevronRightIcon size={12} />
                                </button>
                              )}
                            </div>

                            <div className={styles.metricGrid}>
                              <div>
                                <span className={styles.metricLabel}>Dân số</span>
                                <span className={styles.metricValue}>
                                  {formatCompactPopulation(demo?.population, demographicsMetricsQuery.isPending)}
                                </span>
                              </div>
                              <div>
                                <span className={styles.metricLabel}>Thu nhập</span>
                                <span className={styles.metricValue}>
                                  {formatCompactIncome(
                                    demo?.incomePerCapitaMonthlyVnd,
                                    demographicsMetricsQuery.isPending,
                                  )}
                                </span>
                              </div>
                              <div>
                                <span className={styles.metricLabel}>Điểm POI</span>
                                <span className={styles.metricValue}>{formatCompactPoi(poiCount, poiPending)}</span>
                              </div>
                            </div>

                            {choroplethMode !== "none" && (
                              <div className={styles.intensityTrack} aria-hidden="true">
                                <div
                                  className={styles.intensityFill}
                                  style={{ width: `${barPct}%`, backgroundColor: barColor }}
                                />
                              </div>
                            )}

                            <div className={styles.cardFoot}>
                              <button
                                type="button"
                                className={`${styles.footAction} ${pinned ? styles.footActionPinned : ""}`}
                                aria-pressed={pinned}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  togglePinnedUnit(item);
                                }}
                              >
                                {pinned ? <BookmarkFilledIcon size={13} /> : <BookmarkIcon size={13} />}
                                <span>{pinned ? "Đã ghim" : "Ghim"}</span>
                              </button>

                              <button
                                type="button"
                                className={`${styles.footAction} ${compared ? styles.footActionCompared : ""}`}
                                aria-pressed={compared}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleToggleCompare(item);
                                }}
                              >
                                <span
                                  className={`${styles.compareCheck} ${compared ? styles.compareCheckActive : ""}`}
                                  aria-hidden="true"
                                >
                                  {compared ? <CheckIcon size={10} /> : <PlusIcon size={10} />}
                                </span>
                                <span>{compared ? "Đang so sánh" : "So sánh"}</span>
                              </button>
                            </div>
                          </article>
                        </li>
                      );
                    })}
                  </ul>

                  {remainingCount > 0 && (
                    <button
                      type="button"
                      className={styles.loadMoreBtn}
                      onClick={() => setVisibleLimit((prev) => prev + PAGE_STEP)}
                    >
                      Xem thêm {intFmt.format(remainingCount)} đơn vị
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}

      {/* ==================== MODE 2: TÌM TIỀM NĂNG ==================== */}
      {view === "rank" && (
        <>
          <div className={styles.goalStack} role="group" aria-label="Mục tiêu tìm địa bàn tiềm năng">
            <span className={styles.goalLabel}>Bạn muốn tìm địa bàn nào?</span>
            {RANK_GOALS.map((goal) => {
              const active = rankGoal === goal.id;
              return (
                <button
                  key={goal.id}
                  type="button"
                  className={styles.goalCard}
                  aria-pressed={active}
                  onClick={() => setRankGoal(goal.id)}
                >
                  <div className={styles.goalCardTop}>
                    <span className={styles.goalTitle}>{goal.title}</span>
                    <span className={styles.goalRadio} aria-hidden="true">
                      {active && <span className={styles.goalRadioDot} />}
                    </span>
                  </div>
                  <div className={styles.goalDesc}>{goal.desc}</div>
                </button>
              );
            })}
          </div>

          {/* 1-Tap Quick Filter Chips */}
          <div className={styles.filterWrap}>
            <button
              type="button"
              className={styles.chip}
              aria-pressed="true"
              onClick={() => setRankLevel((prev) => (prev === "commune" ? "province" : "commune"))}
            >
              Cấp: {rankLevel === "commune" ? "Phường / Xã" : "Tỉnh / TP"}{" "}
              <SwapIcon size={11} style={{ display: "inline", marginLeft: 2, verticalAlign: "-1px" }} />
            </button>

            {rankLevel === "commune" &&
              (activeDrilledProvince ?? (selectedAdminUnit?.level === "province" ? selectedAdminUnit : null)) && (
                <button
                  type="button"
                  className={`${styles.chip} ${styles.chipAccent}`}
                  aria-pressed={!rankScopeGlobal}
                  onClick={() => setRankScopeGlobal((prev) => !prev)}
                >
                  {scopedRankProvince
                    ? `Trong ${shortUnitName(scopedRankProvince.name)}`
                    : "Phạm vi: Toàn quốc"}
                </button>
              )}

            <button
              type="button"
              className={`${styles.chip} ${styles.chipAccent}`}
              aria-pressed={presetHighPop}
              onClick={() => setPresetHighPop((prev) => !prev)}
            >
              Dân đông ({rankLevel === "commune" ? ">50k" : ">2,5tr"})
            </button>

            <button
              type="button"
              className={`${styles.chip} ${styles.chipAccent}`}
              aria-pressed={presetHighIncome}
              onClick={() => setPresetHighIncome((prev) => !prev)}
            >
              Thu nhập &gt; 7,5 tr
            </button>
          </div>

          {rankGoal !== "wealth" && topCategoryOptions.length > 0 && (
            <div className={styles.chipStrip} role="group" aria-label="Lọc theo nhóm ngành POI">
              <button
                type="button"
                className={`${styles.chip} ${styles.chipAccent}`}
                aria-pressed={rankCategory === ""}
                onClick={() => setRankCategory("")}
              >
                Mọi ngành
              </button>
              {topCategoryOptions.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`${styles.chip} ${styles.chipAccent}`}
                  aria-pressed={rankCategory === cat}
                  onClick={() => setRankCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {rankQuery.isPending ? (
            <div role="status" aria-label="Đang xếp hạng địa bàn tiềm năng" className="gis-skeleton-stack">
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
              <div className="gis-skeleton gis-skeleton-row" />
            </div>
          ) : rankQuery.isError ? (
            <div role="alert" className="gis-layer-alert">
              <span>Không thể xếp hạng địa bàn lúc này.</span>
              <button type="button" className="gis-text-button" onClick={() => void rankQuery.refetch()}>
                Thử lại
              </button>
            </div>
          ) : rankQuery.data.length === 0 ? (
            <div className="gis-empty">
              <AdminBoundaryIcon size={20} />
              <p>Không có địa bàn nào thỏa đồng thời các điều kiện lọc hiện tại.</p>
              {(presetHighPop || presetHighIncome || scopedRankProvince) && (
                <button
                  type="button"
                  className="gis-neutral-button gis-inline-cta"
                  onClick={() => {
                    setPresetHighPop(false);
                    setPresetHighIncome(false);
                    setRankScopeGlobal(true);
                  }}
                >
                  Mở rộng điều kiện lọc
                </button>
              )}
            </div>
          ) : (
            <>
              <div className={styles.metaRow}>
                <span>Top {rankQuery.data.length} đề xuất phù hợp</span>
                {scopedRankProvince && (
                  <button type="button" className="gis-text-button" onClick={() => setRankScopeGlobal(true)}>
                    Xem toàn quốc
                  </button>
                )}
              </div>

              <ol className={styles.cardList} aria-label="Danh sách địa bàn tiềm năng">
                {rankQuery.data.map((unit, index) => {
                  const active = selectedAdminUnit?.id === unit.id;
                  const compared = compareIdSet.has(unit.id);
                  const topItem = rankQuery.data[0];

                  const unitRankMetric =
                    rankGoal === "busy"
                      ? unit.poiCount
                      : rankGoal === "wealth"
                        ? presetHighIncome
                          ? (unit.incomePerCapitaMonthlyVnd ?? 0)
                          : (unit.population ?? 0)
                        : ((unit.population ?? 0) * (unit.incomePerCapitaMonthlyVnd ?? 1_000_000)) /
                          (unit.poiCount + 1);

                  const maxRankMetric = topItem
                    ? Math.max(
                        1,
                        rankGoal === "busy"
                          ? topItem.poiCount
                          : rankGoal === "wealth"
                            ? presetHighIncome
                              ? (topItem.incomePerCapitaMonthlyVnd ?? 1)
                              : (topItem.population ?? 1)
                            : ((topItem.population ?? 0) * (topItem.incomePerCapitaMonthlyVnd ?? 1_000_000)) /
                              (topItem.poiCount + 1),
                      )
                    : 1;

                  const pct = Math.max(12, Math.min(100, Math.round((unitRankMetric / maxRankMetric) * 100)));
                  const catLabel = effectiveRankCategory ? effectiveRankCategory.toLowerCase() : "điểm POI";

                  const summaryLine =
                    rankGoal === "underserved"
                      ? `${formatCompactPopulation(unit.population)} dân · hiện có ${intFmt.format(unit.poiCount)} ${catLabel}${
                          unit.poisPer10kPop !== null ? ` (${dec1Fmt.format(unit.poisPer10kPop)} / 10k dân)` : ""
                        }`
                      : rankGoal === "wealth"
                        ? `${formatCompactPopulation(unit.population)} dân · thu nhập ${formatCompactIncome(unit.incomePerCapitaMonthlyVnd)}`
                        : `${intFmt.format(unit.poiCount)} ${catLabel} · ${formatCompactPopulation(unit.population)} dân`;

                  return (
                    <li key={unit.id}>
                      <article
                        className={styles.unitCard}
                        data-active={active}
                        onClick={() => void pickUnit(unit)}
                      >
                        <div className={styles.rankCardTop}>
                          <span
                            className={`${styles.rankBadge} ${
                              index === 0 ? styles.rankBadgeFirst : index < 3 ? styles.rankBadgeTop : ""
                            }`}
                          >
                            {index + 1}
                          </span>
                          <div className={styles.cardTitleWrap}>
                            <div className={styles.cardHead}>
                              <strong className={styles.cardTitle}>{unit.name}</strong>
                              <button
                                type="button"
                                className={`${styles.footAction} ${compared ? styles.footActionCompared : ""}`}
                                aria-pressed={compared}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleToggleCompare(unit);
                                }}
                              >
                                <span>{compared ? "✓ Đã chọn" : "+ So sánh"}</span>
                              </button>
                            </div>
                            <span className={styles.cardSub}>
                              {unit.parentName ? shortUnitName(unit.parentName) : unit.regionName}
                            </span>
                          </div>
                        </div>

                        <div className={styles.rankSummary}>{summaryLine}</div>

                        <div className={styles.intensityTrack} aria-hidden="true">
                          <div
                            className={styles.intensityFill}
                            style={{ width: `${pct}%`, backgroundColor: "#08876a" }}
                          />
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>

              <button type="button" className={styles.aiCtaBtn} onClick={handleAskAiForTopRanked}>
                <WebgisAiIcon size={15} />
                <span>Nhờ WebGIS AI phân tích Top {Math.min(5, rankQuery.data.length)} này</span>
              </button>
            </>
          )}
        </>
      )}

      {/* ==================== MODE 3: SO SÁNH ==================== */}
      {view === "compare" && (
        <>
          <div className={styles.compareTokens}>
            {compareUnits.map((unit, idx) => (
              <span key={unit.id} className={styles.compareToken}>
                <span
                  className={styles.compareDot}
                  style={{ backgroundColor: COMPARE_COLORS[idx % COMPARE_COLORS.length] }}
                  aria-hidden="true"
                />
                <span className={styles.compareTokenName} title={unit.name}>
                  {shortUnitName(unit.name)}
                </span>
                <button
                  type="button"
                  className={styles.compareRemoveBtn}
                  aria-label={`Bỏ ${unit.name} khỏi so sánh`}
                  onClick={() => removeCompareUnit(unit.id)}
                >
                  <CloseIcon size={11} />
                </button>
              </span>
            ))}
            {compareUnits.length < MAX_COMPARE_UNITS && (
              <button type="button" className={styles.addMoreToken} onClick={() => setView(previousView)}>
                <PlusIcon size={11} />
                <span>Thêm địa bàn</span>
              </button>
            )}
          </div>

          {compareUnits.length < 2 ? (
            <div className="gis-empty">
              <AdminBoundaryIcon size={20} />
              <p>Chọn thêm ít nhất 1 địa bàn nữa từ danh sách để đối chiếu trực tiếp.</p>
              <button
                type="button"
                className="gis-neutral-button gis-inline-cta"
                onClick={() => setView(previousView)}
              >
                Chọn thêm địa bàn
              </button>
            </div>
          ) : compareQuery.isPending ? (
            <div role="status" aria-label="Đang tổng hợp dữ liệu so sánh" className="gis-skeleton-stack">
              <div className="gis-skeleton gis-skeleton-kpi" />
              <div className="gis-skeleton gis-skeleton-kpi" />
              <div className="gis-skeleton gis-skeleton-kpi" />
            </div>
          ) : compareQuery.isError ? (
            <div role="alert" className="gis-layer-alert">
              <span>Không thể tải dữ liệu đối chiếu lúc này.</span>
              <button type="button" className="gis-text-button" onClick={() => void compareQuery.refetch()}>
                Thử lại
              </button>
            </div>
          ) : (
            <>
              <ComparisonGroups profiles={compareQuery.data} onFocusUnit={(unit) => void pickUnit(unit)} />

              <div className={styles.compareActionsGrid}>
                <button type="button" className="gis-primary-button gis-compact-button" onClick={handleAskAiForCompare}>
                  <WebgisAiIcon size={15} />
                  <span>Hỏi WebGIS AI</span>
                </button>
                <button
                  type="button"
                  className="gis-neutral-button gis-compact-button"
                  onClick={() => exportComparisonCsv(compareQuery.data)}
                >
                  <DownloadIcon size={14} />
                  <span>Xuất bảng</span>
                </button>
              </div>
            </>
          )}
        </>
      )}
    </PanelShell>
  );
}

type ComparisonMetricSpec = {
  label: string;
  unit: string;
  getValue: (p: AdminComparisonProfile) => number | null;
  format: (p: AdminComparisonProfile) => string;
  barSortable?: boolean;
};

const COMPARISON_GROUPS: { title: string; metrics: ComparisonMetricSpec[] }[] = [
  {
    title: "Quy mô & Dân cư",
    metrics: [
      {
        label: "Dân số",
        unit: "người",
        getValue: (p) => p.population,
        format: (p) => (p.population !== null ? formatCompactPopulation(p.population) : "Chưa có số liệu"),
        barSortable: true,
      },
      {
        label: "Số hộ gia đình",
        unit: "hộ",
        getValue: (p) => p.households,
        format: (p) => (p.households !== null ? formatCompactPopulation(p.households) : "Chưa có số liệu"),
        barSortable: true,
      },
      {
        label: "Mật độ dân số",
        unit: "người/km²",
        getValue: (p) => p.densityPerKm2,
        format: (p) => (p.densityPerKm2 !== null ? `${intFmt.format(p.densityPerKm2)} /km²` : "Chưa có dữ liệu"),
        barSortable: true,
      },
    ],
  },
  {
    title: "Sức mua & Tăng trưởng",
    metrics: [
      {
        label: "Thu nhập bình quân",
        unit: "VND/tháng",
        getValue: (p) => p.incomePerCapitaMonthlyVnd,
        format: (p) =>
          p.incomePerCapitaMonthlyVnd !== null
            ? formatCompactIncome(p.incomePerCapitaMonthlyVnd)
            : "Chưa có số liệu",
        barSortable: true,
      },
      {
        label: "Biến động dân số giữa các kỳ",
        unit: "%",
        getValue: (p) => p.populationGrowthPct,
        format: (p) =>
          p.populationGrowthPct !== null
            ? `${p.populationGrowthPct > 0 ? "+" : ""}${dec1Fmt.format(p.populationGrowthPct)}%${
                p.populationGrowthSpan ? ` (${p.populationGrowthSpan})` : ""
              }`
            : "Chưa có dữ liệu",
        barSortable: false,
      },
    ],
  },
  {
    title: "Mức độ tập trung điểm bán",
    metrics: [
      {
        label: "Tổng điểm POI",
        unit: "điểm",
        getValue: (p) => p.poiCount,
        format: (p) => (p.poiCount !== null ? intFmt.format(p.poiCount) : "Chưa có dữ liệu"),
        barSortable: true,
      },
      {
        label: "Mật độ POI / 10 nghìn dân",
        unit: "POI/10k",
        getValue: (p) => p.poisPer10kPop,
        format: (p) => (p.poisPer10kPop !== null ? dec1Fmt.format(p.poisPer10kPop) : "Chưa có dữ liệu"),
        barSortable: true,
      },
    ],
  },
];

function ComparisonGroups({
  profiles,
  onFocusUnit,
}: {
  profiles: AdminComparisonProfile[];
  onFocusUnit: (unit: AdminSearchItem) => void;
}) {
  return (
    <>
      {COMPARISON_GROUPS.map((group) => (
        <section key={group.title} className={styles.compareGroupCard}>
          <h3 className={styles.compareGroupTitle}>{group.title}</h3>
          {group.metrics.map((metric) => {
            const values = profiles.map((p) => metric.getValue(p));
            const numericValues = values.filter((v): v is number => v !== null && Number.isFinite(v));
            const allEmpty = numericValues.length === 0;
            const maxVal = numericValues.length > 0 ? Math.max(...numericValues) : 0;

            return (
              <div key={metric.label} className={styles.compareMetricBlock}>
                <div className={styles.compareMetricHead}>
                  <span className={styles.compareMetricName}>{metric.label}</span>
                  <span className={styles.compareMetricUnit}>{metric.unit}</span>
                </div>

                {allEmpty ? (
                  <div className={styles.compareEmptyMetric}>Chưa có dữ liệu cho chỉ tiêu này.</div>
                ) : (
                  <div className={styles.compareBarRows}>
                    {profiles.map((profile, idx) => {
                      const val = values[idx];
                      const isLeader =
                        numericValues.length > 1 && val !== null && val === maxVal && maxVal > 0;
                      const pct =
                        metric.barSortable && val !== null && maxVal > 0
                          ? Math.max(8, Math.round((val / maxVal) * 100))
                          : 0;

                      return (
                        <div key={profile.unit.id} className={styles.compareBarLine}>
                          <div className={styles.compareBarLabel}>
                            <button
                              type="button"
                              className={styles.compareUnitLabel}
                              title={`Phóng tới ${profile.unit.name}`}
                              onClick={() => onFocusUnit(profile.unit)}
                            >
                              {shortUnitName(profile.unit.name)}
                            </button>
                            <span className={isLeader ? styles.compareValBest : styles.compareVal}>
                              {metric.format(profile)}
                            </span>
                          </div>
                          {metric.barSortable && (
                            <div className={styles.intensityTrack} aria-hidden="true">
                              <div
                                className={styles.intensityFill}
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: COMPARE_COLORS[idx % COMPARE_COLORS.length],
                                }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}
