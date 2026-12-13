"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  AdminBoundaryIcon,
  BookmarkFilledIcon,
  BookmarkIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  DownloadIcon,
  FocusIcon,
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
import { ReportDownloads } from "@/features/area-reports/report-downloads";
import { searchText } from "@/features/layers/geojson";
import {
  adminFocusMaxZoom,
  adminLevelLabel,
  HISTORICAL_PRESET_DATE,
  isUnitValidOnDate,
  todayIsoDate,
  type AdminLevel,
  type FeaturePanelProps,
} from "@/features/map/types/workspace-contracts";
import { listPoiCategories } from "@/features/poi/repository";
import { useFilterStore } from "@/stores/filter-store";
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

const INITIAL_PROVINCE_CARDS = 70;
const INITIAL_DRILLED_CARDS = 24;
const PAGE_STEP = 24;
const COMPARE_COLORS = ["#1d1d1f", "#0f6b5e", "#476c9b", "#9b6b3e"] as const;

type AdminBrowseSortBy = "name" | "population" | "income" | "households" | "pois";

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
  { id: "pois", label: "Điểm POI" },
];

const SORT_OPTIONS: { id: AdminBrowseSortBy; label: string }[] = [
  { id: "name", label: "Tên A–Z" },
  { id: "population", label: "Dân số ↓" },
  { id: "pois", label: "Điểm POI ↓" },
  { id: "households", label: "Số hộ ↓" },
  { id: "income", label: "Thu nhập ↓" },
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
  const focusBounds = useMapStore((state) => state.focusBounds);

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
  const [sortBy, setSortBy] = useState<AdminBrowseSortBy>("name");
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_PROVINCE_CARDS);
  const [compareNotice, setCompareNotice] = useState<string | null>(null);
  const [reportErrorKey, setReportErrorKey] = useState<string | null>(null);
  const [canScrollChipsRight, setCanScrollChipsRight] = useState(false);

  const datePopoverRef = useRef<HTMLDivElement>(null);
  const periodTriggerRef = useRef<HTMLButtonElement>(null);
  const chipStripRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!dateOpen) return;

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (
        datePopoverRef.current &&
        !datePopoverRef.current.contains(target) &&
        periodTriggerRef.current &&
        !periodTriggerRef.current.contains(target)
      ) {
        setDateOpen(false);
      }
    }

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDateOpen(false);
        periodTriggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [dateOpen]);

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

  const updateChipOverflowState = useCallback(() => {
    const el = chipStripRef.current;
    if (!el) {
      setCanScrollChipsRight(false);
      return;
    }
    setCanScrollChipsRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    const el = chipStripRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(updateChipOverflowState);
    const observer = new ResizeObserver(updateChipOverflowState);
    observer.observe(el);
    el.addEventListener("scroll", updateChipOverflowState, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      el.removeEventListener("scroll", updateChipOverflowState);
    };
  }, [regionChips.length, pinnedUnits.length, activeDrilledProvince, view, updateChipOverflowState]);

  const resolvePoiCount = useCallback(
    (unit: AdminSearchItem): number | null => {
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
    },
    [activeDrilledProvince, drilledProvincePoisQuery.data, provincePoisQuery.data],
  );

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
    if (sortBy === "population") {
      list.sort(
        (a, b) =>
          (demoMap[b.id]?.population ?? -1) - (demoMap[a.id]?.population ?? -1) ||
          a.name.localeCompare(b.name, "vi"),
      );
    } else if (sortBy === "income") {
      list.sort(
        (a, b) =>
          (demoMap[b.id]?.incomePerCapitaMonthlyVnd ?? -1) - (demoMap[a.id]?.incomePerCapitaMonthlyVnd ?? -1) ||
          a.name.localeCompare(b.name, "vi"),
      );
    } else if (sortBy === "households") {
      list.sort(
        (a, b) =>
          (demoMap[b.id]?.households ?? -1) - (demoMap[a.id]?.households ?? -1) ||
          a.name.localeCompare(b.name, "vi"),
      );
    } else if (sortBy === "pois") {
      list.sort((a, b) => (resolvePoiCount(b) ?? -1) - (resolvePoiCount(a) ?? -1) || a.name.localeCompare(b.name, "vi"));
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    }

    return list;
  }, [
    activeBrowsePool,
    activeDrilledProvince,
    demographicsMetricsQuery.data,
    localQuery,
    regionChip,
    resolvePoiCount,
    sortBy,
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
  }, [choroplethMode, demographicsMetricsQuery.data, filteredBrowseItems, resolvePoiCount]);

  function defaultLimitForBrowse(drilled: boolean, level: AdminLevel): number {
    return drilled || level === "district" ? INITIAL_DRILLED_CARDS : INITIAL_PROVINCE_CARDS;
  }

  function handleSelectColorMode(nextMode: AdminChoroplethMode) {
    setChoroplethMode(nextMode);
    if (nextMode !== "none") {
      setLayerSetting("dia-gioi", { visible: true });
    }
  }

  function handleDrillProvince(province: AdminSearchItem) {
    setDrilledProvince(province);
    setLocalQuery("");
    setVisibleLimit(INITIAL_DRILLED_CARDS);
    setRankScopeGlobal(false);
    if (adminLevelFilter === "province" || adminLevelFilter === "district") {
      setAdminLevelFilter("auto");
    }
    void pickUnit(province);
  }

  function handleExitDrilldown() {
    setDrilledProvince(null);
    setLocalQuery("");
    setVisibleLimit(defaultLimitForBrowse(false, baseBrowseLevel));
    setProvinceDrilldownActive(false);
  }

  function handleToggleCompare(unit: AdminSearchItem) {
    setCompareNotice(null);
    const outcome = toggleCompareUnit(unit);
    if (outcome === "limit") {
      setCompareNotice(`Chỉ so sánh tối đa ${MAX_COMPARE_UNITS} địa bàn cùng lúc.`);
    }
  }

  function handleResetAllFilters() {
    setReferenceDate(todayIsoDate());
    setAdminLevelFilter("auto");
    setChoroplethMode("none");
    setSortBy("name");
    setDrilledProvince(null);
    setRegionChip("all");
    setLocalQuery("");
    setVisibleLimit(INITIAL_PROVINCE_CARDS);
  }

  function handleFocusSelectedUnit() {
    if (!selectedAdminUnit?.bounds) return;
    setProvinceDrilldownActive(true);
    focusBounds(selectedAdminUnit.bounds, { maxZoom: adminFocusMaxZoom(selectedAdminUnit.level) });
  }

  function handleAskAiForSelectedUnit() {
    if (!selectedAdminUnit) return;
    setAiPendingPrompt(
      `Tóm tắt thị trường, dân số, thu nhập và cơ cấu điểm quan tâm (POI) của ${selectedAdminUnit.name}`,
    );
    onNavigateTab("ai");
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

  function handleCardKeyDown(event: KeyboardEvent<HTMLElement>, unit: AdminSearchItem) {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void pickUnit(unit);
    }
  }

  const hasCustomFilters = Boolean(
    !isCurrentPeriod ||
      adminLevelFilter !== "auto" ||
      choroplethMode !== "none" ||
      sortBy !== "name" ||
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

  const selectedUnitValid = Boolean(
    selectedAdminUnit && isUnitValidOnDate(selectedAdminUnit.validFrom, selectedAdminUnit.validTo, referenceDate),
  );
  const currentReportKey = selectedAdminUnit ? `${selectedAdminUnit.id}:${referenceDate}:${periodStart ?? ""}:${source ?? ""}` : null;
  const reportError = reportErrorKey !== null && reportErrorKey === currentReportKey;

  const periodTriggerLabel = isCurrentPeriod
    ? "Hiện hành"
    : isHistoricalPreset
      ? "Trước 07/2025"
      : formatDisplayDate(referenceDate);

  const periodTriggerButton = (
    <button
      ref={periodTriggerRef}
      type="button"
      className={styles.periodTrigger}
      aria-expanded={dateOpen}
      data-historical={!isCurrentPeriod}
      title={`Mốc thời kỳ & cấp bản đồ · Ngày hiệu lực: ${formatDisplayDate(referenceDate)}`}
      onClick={() => setDateOpen((prev) => !prev)}
    >
      <CalendarIcon size={12} />
      <span>{periodTriggerLabel}</span>
      {adminLevelFilter !== "auto" && <span className={styles.periodOverrideDot} aria-hidden="true" />}
      <ChevronDownIcon size={11} />
    </button>
  );

  const unitTypeNoun = activeDrilledProvince
    ? "phường, xã"
    : baseBrowseLevel === "district"
      ? "quận, huyện"
      : "tỉnh, thành phố";

  const countLabel =
    regionChip === "pinned" && !activeDrilledProvince
      ? `${intFmt.format(filteredBrowseItems.length)} địa bàn đã ghim`
      : remainingCount > 0
        ? `Hiển thị ${intFmt.format(visibleBrowseItems.length)} / ${intFmt.format(filteredBrowseItems.length)} ${unitTypeNoun}`
        : `${intFmt.format(filteredBrowseItems.length)} ${unitTypeNoun}`;

  return (
    <PanelShell
      stickyTop={
        <>
          {/* Row 1: Primary Mode Switch (or Compare Back Row) */}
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

          {/* Row 2: Search + Compact Period/Date/Level Trigger */}
          {showBrowseSearchInHeader ? (
            <div className={styles.searchControlsRow}>
              <div className={styles.searchWrap}>
                <PanelSearchInput
                  name="admin-local-filter"
                  ariaLabel={
                    activeDrilledProvince
                      ? `Lọc phường/xã trong ${activeDrilledProvince.name}`
                      : "Lọc nhanh tên tỉnh hoặc mã địa bàn"
                  }
                  placeholder={
                    activeDrilledProvince
                      ? `Lọc xã/phường trong ${shortUnitName(activeDrilledProvince.name)}…`
                      : "Lọc tên tỉnh hoặc mã…"
                  }
                  value={localQuery}
                  onChange={(next) => {
                    setLocalQuery(next);
                    setVisibleLimit(defaultLimitForBrowse(Boolean(activeDrilledProvince), baseBrowseLevel));
                  }}
                  onClear={() => {
                    setLocalQuery("");
                    setVisibleLimit(defaultLimitForBrowse(Boolean(activeDrilledProvince), baseBrowseLevel));
                  }}
                />
              </div>
              {periodTriggerButton}
            </div>
          ) : (
            <div className={styles.periodRowStandalone}>
              <span className={styles.periodSummaryHint}>
                Ngày hiệu lực: {formatDisplayDate(referenceDate)}
              </span>
              {periodTriggerButton}
            </div>
          )}

          {/* Unified Floating Popover: Period + Reference Date + Map Admin Level */}
          {dateOpen && (
            <div ref={datePopoverRef} className={styles.datePopover} role="dialog" aria-label="Thời kỳ và cấp hiển thị">
              <div className={styles.datePopoverHead}>
                <span>Thời kỳ &amp; cấp bản đồ</span>
                <button type="button" className={styles.popoverDoneBtn} onClick={() => setDateOpen(false)}>
                  Xong
                </button>
              </div>

              <div className={styles.periodQuick} role="group" aria-label="Mốc thời kỳ địa giới">
                <button
                  type="button"
                  className={styles.periodQuickBtn}
                  aria-pressed={isCurrentPeriod}
                  title="Địa giới hành chính hiện hành (từ 01/07/2025)"
                  onClick={() => {
                    setReferenceDate(todayIsoDate());
                    if (adminLevelFilter === "district") setAdminLevelFilter("auto");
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
                  }}
                >
                  Trước 07/2025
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

          {/* Row 3 (Conditional): Compact 1-Line Selected Context Bar */}
          {selectedAdminUnit && selectedUnitValid && (
            <section className={styles.selectedContextBar} aria-label="Địa bàn đang chọn và xuất báo cáo">
              <div className={styles.selectedContextInfo}>
                <span className={styles.selectedContextDot} aria-hidden="true" />
                <div className={styles.selectedContextText}>
                  <span className={styles.selectedContextEyebrow}>Đang chọn</span>
                  <strong className={styles.selectedContextName} title={selectedAdminUnit.name}>
                    {shortUnitName(selectedAdminUnit.name)}
                  </strong>
                </div>
              </div>

              <div className={styles.selectedContextActions}>
                {selectedAdminUnit.bounds && (
                  <button
                    type="button"
                    className={styles.microIconBtn}
                    title={`Phóng tới ranh giới ${selectedAdminUnit.name}`}
                    aria-label={`Phóng tới ranh giới ${selectedAdminUnit.name}`}
                    onClick={handleFocusSelectedUnit}
                  >
                    <FocusIcon size={13} />
                  </button>
                )}

                <button
                  type="button"
                  className={styles.microIconBtn}
                  title={`Hỏi WebGIS AI về ${selectedAdminUnit.name}`}
                  aria-label={`Hỏi WebGIS AI về ${selectedAdminUnit.name}`}
                  onClick={handleAskAiForSelectedUnit}
                >
                  <WebgisAiIcon size={13} tone="mono" />
                </button>

                <ReportDownloads
                  key={currentReportKey ?? selectedAdminUnit.id}
                  variant="menu"
                  onErrorChange={(hasErr) => setReportErrorKey(hasErr ? currentReportKey : null)}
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

                <button
                  type="button"
                  className={styles.microIconBtn}
                  title="Bỏ chọn địa bàn"
                  aria-label="Bỏ chọn địa bàn"
                  onClick={() => {
                    setReportErrorKey(null);
                    onSelectAdminUnit(null);
                  }}
                >
                  <CloseIcon size={12} />
                </button>
              </div>
            </section>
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
      {(pickError || compareNotice || reportError) && (
        <PanelStatusBanner
          tone={pickError || reportError ? "danger" : "warning"}
          message={
            pickError ??
            (reportError ? "Không tải được báo cáo địa bàn. Vui lòng thử lại." : compareNotice)
          }
        />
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
                    ← Tất cả {intFmt.format(provinces.length)} tỉnh, thành phố
                  </button>
                  <div>
                    <div className={styles.drillTitle}>{activeDrilledProvince.name}</div>
                    <div className={styles.drillSub}>
                      {[
                        activeDrilledProvince.regionName,
                        drilledCommuneTotal !== null ? `${intFmt.format(drilledCommuneTotal)} xã/phường` : null,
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
                      <span className={styles.metricLabel}>
                        {drilledSummaryDemo?.incomePerCapitaMonthlyVnd == null &&
                        drilledSummaryDemo?.households != null
                          ? "Quy mô hộ"
                          : "Thu nhập"}
                      </span>
                      <span className={styles.metricValue}>
                        {drilledSummaryDemo?.incomePerCapitaMonthlyVnd == null &&
                        drilledSummaryDemo?.households != null
                          ? formatCompactPopulation(drilledSummaryDemo.households, demographicsMetricsQuery.isPending)
                          : formatCompactIncome(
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

              {/* 1-Tap Horizontal Region & Pinned Chips with Glass Fade Cue */}
              {!activeDrilledProvince && (
                <div className={styles.chipShell}>
                  <div
                    ref={chipStripRef}
                    className={styles.chipStrip}
                    data-fade-right={canScrollChipsRight || undefined}
                    role="group"
                    aria-label="Lọc theo vùng kinh tế hoặc đã ghim"
                  >
                    <button
                      type="button"
                      className={styles.chip}
                      aria-pressed={regionChip === "all"}
                      onClick={() => {
                        setRegionChip("all");
                        setVisibleLimit(defaultLimitForBrowse(false, baseBrowseLevel));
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
                        setVisibleLimit(defaultLimitForBrowse(false, baseBrowseLevel));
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
                          setVisibleLimit(defaultLimitForBrowse(false, baseBrowseLevel));
                        }}
                      >
                        {shortRegionLabel(region)}
                      </button>
                    ))}
                  </div>
                  {canScrollChipsRight && (
                    <button
                      type="button"
                      className={styles.chipScrollArrow}
                      title="Xem thêm vùng kinh tế"
                      aria-label="Cuộn xem thêm vùng kinh tế"
                      onClick={() => {
                        chipStripRef.current?.scrollBy({ left: 148, behavior: "smooth" });
                      }}
                    >
                      <ChevronRightIcon size={12} />
                    </button>
                  )}
                </div>
              )}

              {/* Decoupled Map Coloring & List Sorting Row */}
              <div className={styles.viewControlsRow}>
                <label className={styles.inlineSelectPill} data-active={choroplethMode !== "none" || undefined}>
                  <span className={styles.inlineSelectLabel}>Tô màu:</span>
                  <select
                    aria-label="Tô màu bản đồ theo chỉ số"
                    value={choroplethMode}
                    onChange={(event) => handleSelectColorMode(event.target.value as AdminChoroplethMode)}
                  >
                    {COLOR_MODES.map((mode) => (
                      <option key={mode.id} value={mode.id}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={styles.inlineSelectPill} data-active={sortBy !== "name" || undefined}>
                  <span className={styles.inlineSelectLabel}>Xếp:</span>
                  <select
                    aria-label="Sắp xếp danh sách địa bàn"
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as AdminBrowseSortBy)}
                  >
                    {SORT_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Count & Always-Available Reset Row */}
              <div className={styles.metaRow}>
                <span>{countLabel}</span>
                {hasCustomFilters && (
                  <button type="button" className={styles.resetInlineBtn} onClick={handleResetAllFilters}>
                    <ResetIcon size={11} />
                    <span>Đặt lại</span>
                  </button>
                )}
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
                      ? "Chưa có địa bàn nào được ghim. Bấm biểu tượng Ghim trên thẻ để lưu nhanh vào đây."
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

                      const useHouseholdsFallback =
                        demo?.incomePerCapitaMonthlyVnd == null && demo?.households != null;
                      const secondMetricLabel = useHouseholdsFallback ? "Quy mô hộ" : "Thu nhập";
                      const secondMetricValue = useHouseholdsFallback
                        ? formatCompactPopulation(demo.households, demographicsMetricsQuery.isPending)
                        : formatCompactIncome(demo?.incomePerCapitaMonthlyVnd, demographicsMetricsQuery.isPending);
                      const secondMetricMuted =
                        !useHouseholdsFallback &&
                        demo?.incomePerCapitaMonthlyVnd == null &&
                        !demographicsMetricsQuery.isPending;
                      const poiMuted = !poiPending && (poiCount === null || poiCount === 0);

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

                      const subtitleText = [
                        item.parentName
                          ? shortUnitName(item.parentName)
                          : item.regionName
                            ? shortRegionLabel(item.regionName)
                            : null,
                        `Mã ${item.code}`,
                        item.validTo ? `Trước ${item.validTo}` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <li key={item.id}>
                          <article
                            className={styles.unitCard}
                            data-active={active}
                            tabIndex={0}
                            role="button"
                            aria-busy={pickingId === item.id || undefined}
                            aria-label={`Chọn ${item.name}`}
                            onClick={() => void pickUnit(item)}
                            onKeyDown={(event) => handleCardKeyDown(event, item)}
                          >
                            <div className={styles.cardHead}>
                              <div className={styles.cardTitleWrap}>
                                <div className={styles.cardTitleRow}>
                                  {active && <span className={styles.activeCardDot} aria-hidden="true" />}
                                  <strong className={styles.cardTitle} title={item.name}>
                                    {item.name}
                                  </strong>
                                </div>
                                <span className={styles.cardSub} title={subtitleText}>
                                  {subtitleText}
                                </span>
                              </div>

                              <div className={styles.cardHeadActions}>
                                <button
                                  type="button"
                                  className={styles.bookmarkIconBtn}
                                  aria-pressed={pinned}
                                  aria-label={pinned ? `Bỏ ghim ${item.name}` : `Ghim ${item.name}`}
                                  title={pinned ? "Bỏ ghim" : "Ghim địa bàn"}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    togglePinnedUnit(item);
                                  }}
                                >
                                  {pinned ? <BookmarkFilledIcon size={13} /> : <BookmarkIcon size={13} />}
                                </button>

                                {canDrillCommunes && (
                                  <button
                                    type="button"
                                    className={styles.drillPill}
                                    title={`Xem danh sách xã/phường của ${item.name}`}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      handleDrillProvince(item);
                                    }}
                                  >
                                    <span>
                                      {childCommuneCount !== null
                                        ? `${intFmt.format(childCommuneCount)} xã/phường`
                                        : "Xã/phường"}
                                    </span>
                                    <ChevronRightIcon size={11} />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className={styles.metricGrid}>
                              <div>
                                <span className={styles.metricLabel}>Dân số</span>
                                <span
                                  className={`${styles.metricValue} ${
                                    !demographicsMetricsQuery.isPending && demo?.population == null
                                      ? styles.metricValueMuted
                                      : ""
                                  }`}
                                >
                                  {formatCompactPopulation(demo?.population, demographicsMetricsQuery.isPending)}
                                </span>
                              </div>
                              <div>
                                <span className={styles.metricLabel}>{secondMetricLabel}</span>
                                <span
                                  className={`${styles.metricValue} ${secondMetricMuted ? styles.metricValueMuted : ""}`}
                                >
                                  {secondMetricValue}
                                </span>
                              </div>
                              <div>
                                <span className={styles.metricLabel}>Điểm POI</span>
                                <span className={`${styles.metricValue} ${poiMuted ? styles.metricValueMuted : ""}`}>
                                  {formatCompactPoi(poiCount, poiPending)}
                                </span>
                              </div>
                            </div>

                            {choroplethMode !== "none" && (
                              <div className={styles.intensityTrack} aria-hidden="true">
                                <div
                                  className={styles.intensityFill}
                                  style={{ width: `${barPct}%`, backgroundColor: "var(--gis-text)" }}
                                />
                              </div>
                            )}

                            <div className={styles.cardFoot}>
                              <span
                                className={`${styles.cardStatusHint} ${active ? styles.cardStatusHintActive : ""}`}
                              >
                                {active ? "Đang xem chi tiết" : "Chọn trên bản đồ"}
                              </span>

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
                                  {compared ? <CheckIcon size={9} /> : <PlusIcon size={9} />}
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
            <span className={styles.goalLabel}>Mục tiêu xếp hạng</span>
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
              Cấp: {rankLevel === "commune" ? "Phường / Xã" : "Tỉnh / TP"} <SwapIcon size={11} />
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
                        tabIndex={0}
                        role="button"
                        aria-label={`Chọn ${unit.name}`}
                        onClick={() => void pickUnit(unit)}
                        onKeyDown={(event) => handleCardKeyDown(event, unit)}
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
                              <strong className={styles.cardTitle} title={unit.name}>
                                {unit.name}
                              </strong>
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
                            style={{ width: `${pct}%`, backgroundColor: "var(--gis-text)" }}
                          />
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ol>

              <button type="button" className={styles.aiCtaBtn} onClick={handleAskAiForTopRanked}>
                <WebgisAiIcon size={15} tone="mono" />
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
                <button type="button" className={styles.aiCtaBtn} onClick={handleAskAiForCompare}>
                  <WebgisAiIcon size={14} tone="mono" />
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
