"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Feature } from "geojson";
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import {
  AdminBoundaryIcon,
  BufferZoneIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  CrosshairIcon,
  DemographicsIcon,
  DownloadIcon,
  FocusIcon,
  H3GridIcon,
  LayersIcon,
  PinIcon,
  PoiMarkerIcon,
  WebgisAiIcon,
} from "@/components/icons";
import {
  GuestPromptCard,
  PanelShell,
  PanelStatusBanner,
  SegmentedControl,
  type SegmentedOption,
} from "@/components/workspace-panel/panel-primitives";
import { usePickAdminUnit } from "@/features/admin-units/use-pick-admin-unit";
import { ReportDownloads } from "@/features/area-reports/report-downloads";
import { shortDemographicSourceLabel } from "@/features/demographics/demographics-panel";
import { H3_FOCUS_ZOOM } from "@/features/h3/types";
import {
  adminLevelLabel,
  formatViDate,
  todayIsoDate,
  type FeaturePanelProps,
} from "@/features/map/types/workspace-contracts";
import { listPoiCategories } from "@/features/poi/repository";
import { poiCategoryColor } from "@/features/poi/types";
import { buildScenarioDraft } from "@/features/site-scenarios/format";
import { ScenarioSaveButton, ScenarioSaveForm } from "@/features/site-scenarios/scenario-save";
import { SavedScenariosCard } from "@/features/site-scenarios/scenario-list";
import type { SiteScenario } from "@/features/site-scenarios/types";
import { useFilterStore } from "@/stores/filter-store";
import { useResearch } from "@/features/market-research/store";
import { useMapStore } from "@/stores/map-store";
import styles from "./buffer.module.css";
import { analyzeBufferZone, analyzeMultiRingBuffer } from "./repository";
import {
  BUFFER_PRESET_RADII,
  BUFFER_RING_COLORS,
  computeBufferBounds,
  DEFAULT_MULTI_RING_RADII,
  DEFAULT_SINGLE_BUFFER_RADIUS,
  describeTradeAreaBand,
  formatBufferRadius,
  formatMultiRingTitle,
  maxZoomForBufferRadius,
  parseFlexibleCoordinates,
  type BufferIntersectingUnit,
  type BufferNearestPoi,
  type BufferSurveyMode,
  type MultiRingBufferAnalysis,
  type MultiRingMetricMode,
} from "./types";

const intFmt = new Intl.NumberFormat("vi-VN");
const dec1Fmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const dec2Fmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

function formatCompactMoneyVnd(value: number | null): string {
  if (value === null) return "Chưa có số liệu";
  if (value >= 1_000_000) return `${dec2Fmt.format(value / 1_000_000)} tr`;
  if (value >= 1_000) return `${intFmt.format(Math.round(value / 1_000))} nghìn`;
  return `${intFmt.format(value)} đ`;
}

function formatTotalIncomePool(pop: number | null, incomeMonthlyVnd: number | null): string | null {
  if (pop === null || incomeMonthlyVnd === null || pop <= 0 || incomeMonthlyVnd <= 0) return null;
  const totalVnd = pop * incomeMonthlyVnd;
  if (totalVnd >= 1_000_000_000) {
    return `~${dec1Fmt.format(totalVnd / 1_000_000_000)} tỷ đ/tháng`;
  }
  if (totalVnd >= 1_000_000) {
    return `~${intFmt.format(Math.round(totalVnd / 1_000_000))} tr đ/tháng`;
  }
  return `~${intFmt.format(Math.round(totalVnd))} đ/tháng`;
}

function buildPoiFeature(poi: BufferNearestPoi): Feature {
  return {
    type: "Feature",
    id: poi.id,
    geometry: { type: "Point", coordinates: poi.coordinates },
    properties: {
      name: poi.name,
      category: poi.category,
      address: poi.address,
      adminUnitId: poi.adminUnitId,
      adminUnitName: poi.adminUnitName,
    },
  };
}

function exportMultiRingCsv(analysis: MultiRingBufferAnalysis, metricMode: MultiRingMetricMode, label?: string) {
  if (typeof window === "undefined" || analysis.rings.length === 0) return;
  const modeLabel = metricMode === "band" ? "Theo từng vành (R1 -> R2)" : "Tích lũy từ tâm (0 -> R)";
  const headers = [
    "Vành bán kính",
    "Chế độ tính",
    "Diện tích (km2)",
    "Dân số ước lượng (người)",
    "Mật độ dân số (người/km2)",
    "Số hộ ước lượng (hộ)",
    "Thu nhập BQ tháng (VND/người/tháng)",
    "Số điểm POI",
    "Mật độ POI (/km2)",
    "POI / 10.000 dân",
  ];

  const rows = analysis.rings.map((ring) => {
    const slice = metricMode === "band" ? ring.band : ring.cumulative;
    return [
      formatMultiRingTitle(ring.innerRadiusMeters, ring.radiusMeters, metricMode),
      modeLabel,
      String(slice.areaKm2),
      slice.estimatedPopulation !== null ? String(slice.estimatedPopulation) : "",
      slice.populationDensityPerKm2 !== null ? String(slice.populationDensityPerKm2) : "",
      slice.estimatedHouseholds !== null ? String(slice.estimatedHouseholds) : "",
      slice.estimatedIncomeMonthlyVnd !== null ? String(slice.estimatedIncomeMonthlyVnd) : "",
      String(slice.totalPois),
      String(slice.densityPerKm2 ?? ""),
      slice.poisPer10kPop !== null ? String(slice.poisPer10kPop) : "",
    ];
  });

  const escapeCsv = (cell: string) => `"${cell.replaceAll('"', '""')}"`;
  const titleComment = label ? `# Tâm khảo sát: ${label} (${analysis.center[1]}, ${analysis.center[0]})\r\n` : "";
  const csv = "\uFEFF" + titleComment + [headers, ...rows].map((r) => r.map(escapeCsv).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `khao-sat-ban-kinh-${todayIsoDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export type BufferPanelProps = FeaturePanelProps & {
  onStartMobilePick?: () => void;
};

export function BufferPanel({
  userId,
  configured,
  viewport,
  referenceDate,
  onSelectFeature,
  onSelectAdminUnit,
  onNavigateTab,
  onStartMobilePick,
}: BufferPanelProps) {
  const bufferZone = useMapStore((state) => state.bufferZone);
  const setBufferZone = useMapStore((state) => state.setBufferZone);
  const bufferPickMode = useMapStore((state) => state.bufferPickMode);
  const setBufferPickMode = useMapStore((state) => state.setBufferPickMode);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const focusPoint = useMapStore((state) => state.focusPoint);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const setHoveredFeature = useMapStore((state) => state.setHoveredFeature);
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);
  const setPoiFilter = useFilterStore((state) => state.setPoiFilter);

  const { pickUnit } = usePickAdminUnit(onSelectAdminUnit);

  const [draftMode, setDraftMode] = useState<BufferSurveyMode>("single");
  const [draftSingleRadius, setDraftSingleRadius] = useState<number>(DEFAULT_SINGLE_BUFFER_RADIUS);
  const [draftMultiRadii, setDraftMultiRadii] = useState<number[]>([...DEFAULT_MULTI_RING_RADII]);
  const [multiMetricMode, setMultiMetricMode] = useState<MultiRingMetricMode>("band");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [coordOpen, setCoordOpen] = useState(false);
  const [coordDraft, setCoordDraft] = useState("");
  const [coordError, setCoordError] = useState<string | null>(null);
  const [copiedCoords, setCopiedCoords] = useState(false);
  const [showAllUnits, setShowAllUnits] = useState(false);

  const isZoneMulti = Boolean(bufferZone?.radiiMeters && bufferZone.radiiMeters.length >= 2);
  const effectiveMode: BufferSurveyMode = bufferZone ? (isZoneMulti ? "multi" : "single") : draftMode;
  const effectiveSingleRadius =
    bufferZone && !isZoneMulti ? Math.round(bufferZone.radiusMeters) : draftSingleRadius;
  const effectiveMultiRadii = useMemo<number[]>(() => {
    if (bufferZone && bufferZone.radiiMeters && bufferZone.radiiMeters.length >= 2) {
      return [...bufferZone.radiiMeters].sort((a, b) => a - b);
    }
    return draftMultiRadii;
  }, [bufferZone, draftMultiRadii]);

  // Debounce single-ring radius slightly for RPC calls so dragging the slider stays 60fps on map
  const [debouncedSingleRadius, setDebouncedSingleRadius] = useState<number>(effectiveSingleRadius);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSingleRadius(effectiveSingleRadius);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [effectiveSingleRadius]);

  useEffect(() => {
    return () => {
      setHoveredFeature(null);
    };
  }, [setHoveredFeature]);

  const canQuery = Boolean(userId && configured);
  const hasActiveCenter = Boolean(bufferZone);

  const categoriesQuery = useQuery({
    queryKey: ["poi-categories", userId],
    queryFn: ({ signal }) => listPoiCategories(signal),
    enabled: canQuery,
    staleTime: 10 * 60_000,
  });

  const quickCategories = useMemo(
    () => (categoriesQuery.data ?? []).slice(0, 6),
    [categoriesQuery.data],
  );

  const singleQuery = useQuery({
    queryKey: [
      "buffer-single-analysis",
      userId,
      bufferZone?.lng ?? null,
      bufferZone?.lat ?? null,
      debouncedSingleRadius,
      categoryFilter,
      referenceDate,
    ],
    queryFn: ({ signal }) =>
      analyzeBufferZone(
        {
          lng: bufferZone!.lng,
          lat: bufferZone!.lat,
          radiusMeters: debouncedSingleRadius,
          category: categoryFilter || null,
          asOfDate: referenceDate,
        },
        signal,
      ),
    enabled: Boolean(canQuery && bufferZone && effectiveMode === "single"),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const multiRadiiKey = effectiveMultiRadii.join(",");
  const multiQuery = useQuery({
    queryKey: [
      "buffer-multi-analysis",
      userId,
      bufferZone?.lng ?? null,
      bufferZone?.lat ?? null,
      multiRadiiKey,
      categoryFilter,
      referenceDate,
    ],
    queryFn: ({ signal }) =>
      analyzeMultiRingBuffer(
        {
          lng: bufferZone!.lng,
          lat: bufferZone!.lat,
          radiiMeters: effectiveMultiRadii,
          category: categoryFilter || null,
          asOfDate: referenceDate,
        },
        signal,
      ),
    enabled: Boolean(canQuery && bufferZone && effectiveMode === "multi"),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const modeOptions = useMemo<SegmentedOption<BufferSurveyMode>[]>(
    () => [
      { id: "single", label: "Đơn vòng", icon: BufferZoneIcon },
      {
        id: "multi",
        label: "Đa vành đai",
        icon: LayersIcon,
        badge: effectiveMultiRadii.length,
      },
    ],
    [effectiveMultiRadii.length],
  );

  function fitZoneCamera(lng: number, lat: number, outerRadius: number) {
    focusBounds(computeBufferBounds(lng, lat, outerRadius), {
      maxZoom: maxZoomForBufferRadius(outerRadius),
    });
  }

  function applyCenterAt(lng: number, lat: number, label?: string) {
    setBufferPickMode(false);
    if (effectiveMode === "multi") {
      const sorted = [...effectiveMultiRadii].sort((a, b) => a - b);
      const outer = sorted[sorted.length - 1] ?? DEFAULT_SINGLE_BUFFER_RADIUS;
      setBufferZone({
        lng,
        lat,
        radiusMeters: outer,
        radiiMeters: sorted,
        label,
        categoryFilter: categoryFilter || null,
      });
      fitZoneCamera(lng, lat, outer);
    } else {
      setBufferZone({
        lng,
        lat,
        radiusMeters: effectiveSingleRadius,
        label,
        categoryFilter: categoryFilter || null,
      });
      fitZoneCamera(lng, lat, effectiveSingleRadius);
    }
  }

  function handleTogglePickMode() {
    if (bufferPickMode) {
      setBufferPickMode(false);
      return;
    }
    setBufferPickMode(true);
    onStartMobilePick?.();
  }

  function handleUseViewportCenter() {
    if (!viewport) return;
    const [lng, lat] = viewport.center;
    applyCenterAt(Number(lng.toFixed(6)), Number(lat.toFixed(6)), "Tâm khung nhìn");
  }

  function handleApplyCoordInput(event: FormEvent) {
    event.preventDefault();
    const parsed = parseFlexibleCoordinates(coordDraft);
    if (!parsed) {
      setCoordError("Nhập đúng định dạng vĩ độ, kinh độ (VD: 21.0285, 105.8542).");
      return;
    }
    setCoordError(null);
    setCoordOpen(false);
    applyCenterAt(parsed[0], parsed[1], `Tọa độ ${parsed[1].toFixed(4)}, ${parsed[0].toFixed(4)}`);
  }

  function handleSwitchMode(nextMode: BufferSurveyMode) {
    setDraftMode(nextMode);
    if (!bufferZone) return;

    if (nextMode === "multi") {
      const baseMulti =
        draftMultiRadii.length >= 2 ? [...draftMultiRadii].sort((a, b) => a - b) : [...DEFAULT_MULTI_RING_RADII];
      const outer = baseMulti[baseMulti.length - 1]!;
      setBufferZone({
        ...bufferZone,
        radiusMeters: outer,
        radiiMeters: baseMulti,
      });
      fitZoneCamera(bufferZone.lng, bufferZone.lat, outer);
    } else {
      const nextSingle = draftSingleRadius || DEFAULT_SINGLE_BUFFER_RADIUS;
      setBufferZone({
        lng: bufferZone.lng,
        lat: bufferZone.lat,
        radiusMeters: nextSingle,
        label: bufferZone.label,
        categoryFilter: categoryFilter || null,
      });
      fitZoneCamera(bufferZone.lng, bufferZone.lat, nextSingle);
    }
  }

  function handlePickSingleRadius(nextRadius: number, fitMap = true) {
    const clamped = Math.min(25_000, Math.max(100, Math.round(nextRadius)));
    setDraftSingleRadius(clamped);
    if (bufferZone) {
      setBufferZone({
        lng: bufferZone.lng,
        lat: bufferZone.lat,
        radiusMeters: clamped,
        label: bufferZone.label,
        categoryFilter: categoryFilter || null,
      });
      if (fitMap) {
        fitZoneCamera(bufferZone.lng, bufferZone.lat, clamped);
      }
    }
  }

  function handleToggleMultiRingRadius(preset: number) {
    const exists = effectiveMultiRadii.includes(preset);
    let next: number[];
    if (exists) {
      if (effectiveMultiRadii.length <= 2) return; // Always keep at least 2 concentric rings
      next = effectiveMultiRadii.filter((r) => r !== preset);
    } else {
      next = [...effectiveMultiRadii, preset].sort((a, b) => a - b);
    }
    setDraftMultiRadii(next);
    if (bufferZone) {
      const outer = next[next.length - 1]!;
      setBufferZone({
        ...bufferZone,
        radiusMeters: outer,
        radiiMeters: next,
      });
      fitZoneCamera(bufferZone.lng, bufferZone.lat, outer);
    }
  }

  function handleSelectAllFourRings() {
    const allFour = [...BUFFER_PRESET_RADII];
    setDraftMultiRadii(allFour);
    if (bufferZone) {
      const outer = allFour[allFour.length - 1]!;
      setBufferZone({
        ...bufferZone,
        radiusMeters: outer,
        radiiMeters: allFour,
      });
      fitZoneCamera(bufferZone.lng, bufferZone.lat, outer);
    }
  }

  function handleCopyCenterCoords() {
    if (!bufferZone) return;
    const text = `${bufferZone.lat.toFixed(6)}, ${bufferZone.lng.toFixed(6)}`;
    void navigator.clipboard?.writeText(text).then(() => {
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 1600);
    });
  }

  function handlePickIntersectingUnit(unit: BufferIntersectingUnit) {
    void pickUnit({
      id: unit.id,
      code: unit.code,
      name: unit.name,
      level: unit.level,
      parentId: null,
      parentName: unit.parentName,
      regionName: null,
      validFrom: null,
      validTo: null,
      source: unit.source,
      bounds: unit.bounds,
    });
  }

  function handleSelectNearestPoi(poi: BufferNearestPoi) {
    setLayerSetting("poi", { visible: true });
    focusPoint(poi.coordinates, 16.8);
    onSelectFeature({
      layerId: "poi",
      feature: buildPoiFeature(poi),
      at: poi.coordinates,
    });
  }

  function handleAskWebgisAi() {
    if (!bufferZone) return;
    const placeText = bufferZone.label
      ? `${bufferZone.label} (tọa độ ${bufferZone.lng.toFixed(5)}, ${bufferZone.lat.toFixed(5)})`
      : `tọa độ ${bufferZone.lng.toFixed(5)}, ${bufferZone.lat.toFixed(5)}`;
    const catClause = categoryFilter ? ` tập trung vào nhóm ngành "${categoryFilter}"` : "";

    const prompt =
      effectiveMode === "multi"
        ? `Phân tích chuyên sâu đa vành đai bán kính (${effectiveMultiRadii.map(formatBufferRadius).join(", ")}) quanh ${placeText}${catClause}: đối chiếu quy mô dân số, số hộ, thu nhập ước lượng theo từng vành tiếp cận so với mật độ đối thủ và tư vấn tiềm năng chọn mặt bằng thực tế.`
        : `Phân tích chuyên sâu vùng bán kính ${formatBufferRadius(effectiveSingleRadius)} quanh ${placeText}${catClause}: đánh giá quy mô dân cư, thu nhập bình quân ước lượng, cơ cấu điểm quan tâm (POI), mức độ cạnh tranh và lưu ý khảo sát thực địa.`;

    setAiPendingPrompt(prompt);
    onNavigateTab("ai");
  }

  // Saved scenarios (site-scenarios module): restore a survey exactly as it was saved.
  function handleOpenSavedScenario(scenario: SiteScenario) {
    const [lng, lat] = scenario.center;
    const radii = [...scenario.radiiMeters].sort((a, b) => a - b);
    const outer = radii[radii.length - 1] ?? DEFAULT_SINGLE_BUFFER_RADIUS;
    const label = scenario.placeLabel ?? scenario.name;
    setBufferPickMode(false);
    setCategoryFilter(scenario.category ?? "");
    if (scenario.mode === "multi") {
      setDraftMode("multi");
      setDraftMultiRadii(radii);
      setMultiMetricMode(scenario.ringMetricMode);
      setBufferZone({ lng, lat, radiusMeters: outer, radiiMeters: radii, label, categoryFilter: scenario.category });
    } else {
      setDraftMode("single");
      setDraftSingleRadius(outer);
      setBufferZone({ lng, lat, radiusMeters: outer, label, categoryFilter: scenario.category });
    }
    fitZoneCamera(lng, lat, outer);
  }

  function handleAskAiPrompt(prompt: string) {
    setAiPendingPrompt(prompt);
    onNavigateTab("ai");
  }

  if (!configured || !userId) {
    return (
      <PanelShell>
        <GuestPromptCard
          configured={configured}
          icon={BufferZoneIcon}
          title="Khảo sát vùng bán kính & đa vành đai"
          description="Đăng nhập để chấm điểm khảo sát trực tiếp trên bản đồ, đo nhanh bán kính 500 m – 5 km, ước lượng dân số & thu nhập vùng thu hút và hỏi sâu WebGIS AI."
        />
      </PanelShell>
    );
  }

  const singleData = singleQuery.data;
  const multiData = multiQuery.data;
  const scenarioDraft = buildScenarioDraft({
    zone: bufferZone,
    mode: effectiveMode,
    radiiMeters: effectiveMode === "multi" ? effectiveMultiRadii : [effectiveSingleRadius],
    ringMetricMode: multiMetricMode,
    category: categoryFilter,
    asOfDate: referenceDate,
    singleData,
    multiData,
  });

  return (
    <PanelShell
      scrollAriaLabel="Kết quả khảo sát vùng bán kính"
      onScrollMouseLeave={() => setHoveredFeature(null)}
      stickyTop={
        <>
          <div className={styles.actionRow}>
            <button
              type="button"
              className={styles.pickPrimaryBtn}
              data-picking={bufferPickMode || undefined}
              aria-pressed={bufferPickMode}
              onClick={handleTogglePickMode}
            >
              <CrosshairIcon size={15} className={bufferPickMode ? styles.pickPulseIcon : undefined} />
              <span>
                {bufferPickMode
                  ? "Đang chấm · Bấm lên bản đồ"
                  : bufferZone
                    ? "Đổi điểm"
                    : "Chấm điểm trên bản đồ"}
              </span>
            </button>

            <button
              type="button"
              className={styles.secondaryToolBtn}
              disabled={!viewport}
              title="Đặt tâm khảo sát ngay tại chính giữa khung nhìn bản đồ hiện tại"
              onClick={handleUseViewportCenter}
            >
              <FocusIcon size={13} />
              <span>Tâm khung</span>
            </button>

            <button
              type="button"
              className={styles.secondaryToolBtn}
              aria-expanded={coordOpen}
              title="Nhập tọa độ vĩ độ, kinh độ cụ thể"
              onClick={() => {
                setCoordError(null);
                if (!coordOpen && bufferZone) {
                  setCoordDraft(`${bufferZone.lat.toFixed(5)}, ${bufferZone.lng.toFixed(5)}`);
                }
                setCoordOpen((prev) => !prev);
              }}
            >
              <PinIcon size={13} />
            </button>
          </div>

          {coordOpen && (
            <form className={styles.coordInputCard} onSubmit={handleApplyCoordInput}>
              <div className={styles.coordFormRow}>
                <input
                  type="text"
                  className={styles.coordInputField}
                  placeholder="21.0285, 105.8542"
                  aria-label="Nhập tọa độ khảo sát"
                  autoFocus
                  value={coordDraft}
                  onChange={(event) => {
                    setCoordDraft(event.target.value);
                    if (coordError) setCoordError(null);
                  }}
                />
                <button type="submit" className={styles.coordApplyBtn}>
                  Đặt tâm
                </button>
              </div>
              {coordError ? (
                <p className={styles.coordError}>{coordError}</p>
              ) : (
                <p className={styles.coordHint}>Hỗ trợ dán trực tiếp tọa độ vĩ độ, kinh độ hoặc kinh độ, vĩ độ.</p>
              )}
            </form>
          )}

          {bufferZone && (
            <div className={styles.centerPinBar}>
              <div className={styles.centerPinMeta}>
                <strong className={styles.centerPinLabel} title={bufferZone.label ?? "Điểm khảo sát"}>
                  {bufferZone.label ?? "Điểm khảo sát"}
                </strong>
                <span className={styles.centerPinCoords}>
                  {bufferZone.lat.toFixed(5)}° N, {bufferZone.lng.toFixed(5)}° E
                </span>
              </div>
              <div className={styles.centerPinTools}>
                <button
                  type="button"
                  className={styles.microIconBtn}
                  title="Phóng tới toàn cảnh vùng bán kính"
                  aria-label="Phóng tới toàn cảnh vùng bán kính"
                  onClick={() => fitZoneCamera(bufferZone.lng, bufferZone.lat, bufferZone.radiusMeters)}
                >
                  <FocusIcon size={13} />
                </button>
                <button
                  type="button"
                  className={styles.microIconBtn}
                  title={copiedCoords ? "Đã sao chép tọa độ" : "Sao chép tọa độ tâm"}
                  aria-label="Sao chép tọa độ tâm"
                  onClick={handleCopyCenterCoords}
                >
                  {copiedCoords ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                </button>
                <ScenarioSaveButton userId={userId} draft={scenarioDraft} />
                <button
                  type="button"
                  className={styles.microIconBtn}
                  data-danger="true"
                  title="Xóa vùng bán kính khỏi bản đồ"
                  aria-label="Xóa vùng bán kính"
                  onClick={() => setBufferZone(null)}
                >
                  <CloseIcon size={13} />
                </button>
              </div>
            </div>
          )}

          {bufferZone && (
            <section aria-label="Báo cáo khảo sát bán kính">
              <button type="button" className="gis-neutral-button gis-compact-button" onClick={()=>{
                const state=useResearch.getState();
                state.configure({reference:[bufferZone.lng,bufferZone.lat], mode:"score"});
                state.update({financialView:false});
                onNavigateTab("research");
              }}>Chấm điểm mặt bằng</button>
              {isZoneMulti && (
                <p className="gis-small-note">Báo cáo toàn vùng trong bán kính ngoài cùng.</p>
              )}
              <ReportDownloads
                key={JSON.stringify([userId, bufferZone.lng, bufferZone.lat, bufferZone.radiusMeters, bufferZone.label])}
                scope={{
                  kind: "radius",
                  lng: bufferZone.lng,
                  lat: bufferZone.lat,
                  radiusMeters: bufferZone.radiusMeters,
                  label: bufferZone.label,
                }}
                userId={userId}
              />
            </section>
          )}

          <ScenarioSaveForm userId={userId} draft={scenarioDraft} />

          <SegmentedControl
            options={modeOptions}
            value={effectiveMode}
            onChange={handleSwitchMode}
            ariaLabel="Chế độ khảo sát bán kính"
            asTabs
          />

          {effectiveMode === "single" ? (
            <div className={styles.radiusBlock}>
              <div className={styles.radiusHeaderRow}>
                <span>Chọn nhanh bán kính</span>
                <span className={styles.radiusValueTag}>{formatBufferRadius(effectiveSingleRadius)}</span>
              </div>

              <div className={styles.presetGrid} role="group" aria-label="Mức bán kính khảo sát nhanh">
                {BUFFER_PRESET_RADII.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={styles.presetPill}
                    aria-pressed={effectiveSingleRadius === preset}
                    onClick={() => handlePickSingleRadius(preset, true)}
                  >
                    {formatBufferRadius(preset)}
                  </button>
                ))}
              </div>

              <div className={styles.sliderRow}>
                <span className={styles.sliderBound}>200m</span>
                <input
                  type="range"
                  className={styles.radiusSlider}
                  min={200}
                  max={10000}
                  step={100}
                  aria-label="Tinh chỉnh bán kính khảo sát (200 mét đến 10 km)"
                  value={Math.min(10000, Math.max(200, effectiveSingleRadius))}
                  onChange={(event) => handlePickSingleRadius(Number(event.target.value), false)}
                  onPointerUp={() => {
                    if (bufferZone) fitZoneCamera(bufferZone.lng, bufferZone.lat, effectiveSingleRadius);
                  }}
                  onKeyUp={() => {
                    if (bufferZone) fitZoneCamera(bufferZone.lng, bufferZone.lat, effectiveSingleRadius);
                  }}
                />
                <span className={styles.sliderBound}>10km</span>
              </div>
            </div>
          ) : (
            <div className={styles.radiusBlock}>
              <div className={styles.radiusHeaderRow}>
                <span>Các vành đồng tâm (chọn từ 2 vành)</span>
                {effectiveMultiRadii.length < BUFFER_PRESET_RADII.length ? (
                  <button type="button" className="gis-text-button" style={{ fontSize: "0.64rem" }} onClick={handleSelectAllFourRings}>
                    Bật đủ 4 vành
                  </button>
                ) : (
                  <span className={styles.radiusValueTag}>4 vành</span>
                )}
              </div>

              <div className={styles.presetGrid} role="group" aria-label="Bật tắt các vành bán kính đồng tâm">
                {BUFFER_PRESET_RADII.map((preset) => {
                  const ringIdx = effectiveMultiRadii.indexOf(preset);
                  const active = ringIdx !== -1;
                  const ringColor = active
                    ? BUFFER_RING_COLORS[Math.min(ringIdx, BUFFER_RING_COLORS.length - 1)]
                    : "var(--gis-border-strong)";

                  return (
                    <button
                      key={preset}
                      type="button"
                      className={styles.presetPill}
                      aria-pressed={active}
                      title={
                        active && effectiveMultiRadii.length <= 2
                          ? "Cần giữ tối đa ít nhất 2 vành đồng tâm"
                          : `Bật/tắt vành ${formatBufferRadius(preset)}`
                      }
                      onClick={() => handleToggleMultiRingRadius(preset)}
                    >
                      <i
                        className={styles.ringSwatchDot}
                        style={{ backgroundColor: ringColor }}
                        aria-hidden="true"
                      />
                      <span>{formatBufferRadius(preset)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      }
      footer={
        hasActiveCenter ? (
          <button type="button" className="gis-contextual-ai-btn" onClick={handleAskWebgisAi}>
            <WebgisAiIcon size={15} />
            <span>
              {effectiveMode === "multi"
                ? "Hỏi sâu WebGIS AI về các vành đai này"
                : `Hỏi sâu WebGIS AI về vùng ${formatBufferRadius(effectiveSingleRadius)}`}
            </span>
          </button>
        ) : null
      }
    >
      {!hasActiveCenter ? (
        <div className={styles.stack}>
        <div className={styles.emptyHeroCard}>
          <div className={styles.emptyOrb} aria-hidden="true">
            <BufferZoneIcon size={24} />
          </div>
          <h3>Khảo sát vùng thu hút theo bán kính</h3>
          <p>
            Chấm một vị trí bất kỳ trên bản đồ để đo nhanh vùng bán kính <strong>500 m · 1 km · 3 km · 5 km</strong>,
            ước lượng quy mô dân cư &amp; thu nhập theo diện tích giao cắt và mật độ điểm bán xung quanh.
          </p>
          <div className={styles.emptyQuickActions}>
            <button
              type="button"
              className="gis-primary-button gis-compact-button"
              style={{ flex: "none", minHeight: "1.96rem", padding: "0 0.86rem" }}
              onClick={handleTogglePickMode}
            >
              <CrosshairIcon size={14} />
              <span>{bufferPickMode ? "Đang chờ bấm bản đồ…" : "Chấm điểm bản đồ"}</span>
            </button>
            {viewport && (
              <button
                type="button"
                className="gis-neutral-button gis-compact-button"
                style={{ minHeight: "1.96rem", padding: "0 0.78rem" }}
                onClick={handleUseViewportCenter}
              >
                <FocusIcon size={14} />
                <span>Đo tâm khung nhìn</span>
              </button>
            )}
          </div>
        </div>
        <SavedScenariosCard
          userId={userId}
          referenceDate={referenceDate}
          onOpenScenario={handleOpenSavedScenario}
          onAskAi={handleAskAiPrompt}
        />
        </div>
      ) : (
        <div className={styles.stack}>
          {/* Quick Category Filter Chip Strip for Competitor Focus */}
          {quickCategories.length > 0 && (
            <div className="gis-chip-strip" role="group" aria-label="Lọc nhóm địa điểm trong vùng bán kính">
              <button
                type="button"
                className="gis-filter-chip"
                aria-pressed={categoryFilter === ""}
                onClick={() => setCategoryFilter("")}
              >
                <span>Tất cả ngành</span>
              </button>
              {quickCategories.map(({ category }) => {
                const active = categoryFilter === category;
                return (
                  <button
                    key={category}
                    type="button"
                    className="gis-filter-chip"
                    aria-pressed={active}
                    onClick={() => {
                      const next = active ? "" : category;
                      setCategoryFilter(next);
                    }}
                  >
                    <i
                      className="gis-chip-dot"
                      style={{ backgroundColor: poiCategoryColor(category) }}
                      aria-hidden="true"
                    />
                    <span>{category}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* ==================== MODE 1: ĐƠN VÒNG ==================== */}
          {effectiveMode === "single" ? (
            singleQuery.isPending && !singleData ? (
              <div role="status" aria-label="Đang phân tích vùng bán kính" className="gis-skeleton-stack">
                <div className={styles.kpiGrid2}>
                  <div className="gis-skeleton gis-skeleton-kpi" />
                  <div className="gis-skeleton gis-skeleton-kpi" />
                  <div className="gis-skeleton gis-skeleton-kpi" />
                  <div className="gis-skeleton gis-skeleton-kpi" />
                </div>
                <div className="gis-skeleton gis-skeleton-chart" />
              </div>
            ) : singleQuery.isError && !singleData ? (
              <PanelStatusBanner
                tone="danger"
                message="Không thể phân tích vùng bán kính lúc này."
                actions={
                  <button type="button" className="gis-text-button" onClick={() => void singleQuery.refetch()}>
                    Thử lại
                  </button>
                }
              />
            ) : singleData ? (
              <SingleRingResultView
                data={singleData}
                updating={singleQuery.isFetching}
                categoryFilter={categoryFilter}
                showAllUnits={showAllUnits}
                onToggleShowAllUnits={() => setShowAllUnits((prev) => !prev)}
                onSelectCategory={(cat) => setCategoryFilter((prev) => (prev === cat ? "" : cat))}
                onSyncPoiMapFilter={() => {
                  setLayerSetting("poi", { visible: true });
                  setPoiFilter({ category: categoryFilter });
                }}
                onPickUnit={handlePickIntersectingUnit}
                onHoverPoi={(poi) => setHoveredFeature(poi ? buildPoiFeature(poi) : null)}
                onSelectPoi={handleSelectNearestPoi}
                onOpenH3Layer={() => {
                  setLayerSetting("h3", { visible: true });
                  if (viewport && viewport.zoom < 8) {
                    focusPoint([singleData.center[0], singleData.center[1]], H3_FOCUS_ZOOM);
                  }
                }}
              />
            ) : null
          ) : /* ==================== MODE 2: ĐA VÀNH ĐAI ==================== */
          multiQuery.isPending && !multiData ? (
            <div role="status" aria-label="Đang phân tích đa vành đai" className="gis-skeleton-stack">
              <div className="gis-skeleton gis-skeleton-kpi" />
              <div className="gis-skeleton gis-skeleton-kpi" />
              <div className="gis-skeleton gis-skeleton-kpi" />
            </div>
          ) : multiQuery.isError && !multiData ? (
            <PanelStatusBanner
              tone="danger"
              message="Không thể phân tích đa vành đai bán kính lúc này."
              actions={
                <button type="button" className="gis-text-button" onClick={() => void multiQuery.refetch()}>
                  Thử lại
                </button>
              }
            />
          ) : multiData ? (
            <MultiRingResultView
              data={multiData}
              metricMode={multiMetricMode}
              onChangeMetricMode={setMultiMetricMode}
              onExportCsv={() => exportMultiRingCsv(multiData, multiMetricMode, bufferZone?.label)}
              onDrillSingleRing={(radius) => {
                setDraftSingleRadius(radius);
                setDraftMode("single");
                if (bufferZone) {
                  setBufferZone({
                    lng: bufferZone.lng,
                    lat: bufferZone.lat,
                    radiusMeters: radius,
                    label: bufferZone.label,
                    categoryFilter: categoryFilter || null,
                  });
                  fitZoneCamera(bufferZone.lng, bufferZone.lat, radius);
                }
              }}
              onPickUnit={handlePickIntersectingUnit}
            />
          ) : null}

          <SavedScenariosCard
            userId={userId}
            referenceDate={referenceDate}
            onOpenScenario={handleOpenSavedScenario}
            onAskAi={handleAskAiPrompt}
          />
        </div>
      )}
    </PanelShell>
  );
}

function SingleRingResultView({
  data,
  updating,
  categoryFilter,
  showAllUnits,
  onToggleShowAllUnits,
  onSelectCategory,
  onSyncPoiMapFilter,
  onPickUnit,
  onHoverPoi,
  onSelectPoi,
  onOpenH3Layer,
}: {
  data: NonNullable<ReturnType<typeof analyzeBufferZone> extends Promise<infer R> ? R : never>;
  updating: boolean;
  categoryFilter: string;
  showAllUnits: boolean;
  onToggleShowAllUnits: () => void;
  onSelectCategory: (category: string) => void;
  onSyncPoiMapFilter: () => void;
  onPickUnit: (unit: BufferIntersectingUnit) => void;
  onHoverPoi: (poi: BufferNearestPoi | null) => void;
  onSelectPoi: (poi: BufferNearestPoi) => void;
  onOpenH3Layer: () => void;
}) {
  const { demographics } = data;
  const incomePoolLabel = formatTotalIncomePool(
    demographics.estimatedPopulation,
    demographics.estimatedIncomeMonthlyVnd,
  );
  const visibleUnits = showAllUnits
    ? demographics.intersectingUnits
    : demographics.intersectingUnits.slice(0, 5);
  const maxCatCount = Math.max(1, ...data.byCategory.map((c) => c.count));

  return (
    <>
      {/* 1. Demographics & Purchasing Power Card (ST_Intersection) */}
      <section className={styles.sectionCard} aria-label="Ước lượng dân cư và thu nhập vùng bán kính">
        <div className={styles.sectionHead}>
          <div className={styles.sectionTitleGroup}>
            <DemographicsIcon size={15} />
            <h3>Dân cư &amp; Thu nhập ước lượng</h3>
          </div>
          {demographics.spatialLevel && (
            <span className={styles.levelBadge}>
              {adminLevelLabel(demographics.spatialLevel)}
            </span>
          )}
        </div>

        <div className={styles.kpiGrid2}>
          <div className={styles.kpiTile} data-accent="emerald">
            <span className={styles.kpiLabel}>Dân số ước lượng</span>
            <strong className={styles.kpiValue}>
              {demographics.estimatedPopulation !== null
                ? intFmt.format(demographics.estimatedPopulation)
                : "Chưa có"}
            </strong>
            <span className={styles.kpiSub}>
              {demographics.populationDensityPerKm2 !== null
                ? `${intFmt.format(Math.round(demographics.populationDensityPerKm2))} người/km²`
                : "Theo diện tích giao cắt"}
            </span>
          </div>

          <div className={styles.kpiTile} data-accent="amber">
            <span className={styles.kpiLabel}>Thu nhập BQ / tháng</span>
            <strong className={styles.kpiValue}>
              {formatCompactMoneyVnd(demographics.estimatedIncomeMonthlyVnd)}
            </strong>
            <span className={styles.kpiSub}>
              {demographics.estimatedIncomeMonthlyVnd !== null
                ? "Bình quân gia quyền dân số"
                : "Chưa công bố ở cấp này"}
            </span>
          </div>

          <div className={styles.kpiTile}>
            <span className={styles.kpiLabel}>Số hộ gia đình</span>
            <strong className={styles.kpiValue}>
              {demographics.estimatedHouseholds !== null
                ? intFmt.format(demographics.estimatedHouseholds)
                : "Chưa có"}
            </strong>
            <span className={styles.kpiSub}>Hộ cư trú ước tính</span>
          </div>

          <div className={styles.kpiTile}>
            <span className={styles.kpiLabel}>Diện tích khảo sát</span>
            <strong className={styles.kpiValue}>{dec2Fmt.format(data.areaKm2)} km²</strong>
            <span className={styles.kpiSub}>
              {demographics.intersectingUnitCount > 0
                ? `${demographics.intersectingUnitCount} địa bàn giao cắt`
                : "Chưa giao cắt đất liền"}
            </span>
          </div>
        </div>

        {incomePoolLabel && (
          <div className={styles.purchasingPowerBar}>
            <span>Tổng quỹ thu nhập cư dân ước tính</span>
            <strong>{incomePoolLabel}</strong>
          </div>
        )}

        {demographics.source && (
          <p className={styles.provenanceNote}>
            Ước lượng theo tỷ lệ diện tích giao cắt địa giới
            {demographics.landCoveragePct > 0 && demographics.landCoveragePct < 97
              ? ` (${dec1Fmt.format(demographics.landCoveragePct)}% diện tích vòng thuộc đất liền)`
              : ""}
            {" · "}
            {demographics.periodStart ? `Kỳ ${formatViDate(demographics.periodStart)} · ` : ""}
            {shortDemographicSourceLabel(demographics.source)}
            {demographics.incomeSource && demographics.incomeSource !== demographics.source
              ? ` · Thu nhập: ${shortDemographicSourceLabel(demographics.incomeSource)}`
              : ""}
            .
          </p>
        )}

        {visibleUnits.length > 0 && (
          <>
            <div className={styles.subHeadingRow}>
              <span>Địa bàn đóng góp vào vùng bán kính</span>
              {updating && <span>Đang cập nhật…</span>}
            </div>

            <ul className={styles.unitList}>
              {visibleUnits.map((unit) => (
                <li key={unit.id}>
                  <button
                    type="button"
                    className={styles.unitBtn}
                    title={`Mở hồ sơ ${unit.name} trên bản đồ`}
                    onClick={() => onPickUnit(unit)}
                  >
                    <div className={styles.unitTopLine}>
                      <span className={styles.unitName}>
                        {unit.name}
                        {unit.parentName ? `, ${unit.parentName.replace(/^Thành phố\s+/i, "TP. ")}` : ""}
                      </span>
                      {unit.estimatedPopulation !== null && (
                        <span className={styles.unitPopTag}>
                          ~{intFmt.format(unit.estimatedPopulation)} người
                        </span>
                      )}
                    </div>

                    <div className={styles.shareTrack} aria-hidden="true">
                      <span
                        className={styles.shareFill}
                        style={{ width: `${Math.min(100, Math.max(3, unit.bufferSharePct))}%` }}
                      />
                    </div>

                    <div className={styles.unitSubLine}>
                      <span>
                        Chiếm {dec1Fmt.format(unit.bufferSharePct)}% vòng ({dec2Fmt.format(unit.intersectionAreaKm2)} km²)
                      </span>
                      <span>
                        {unit.incomePerCapitaMonthlyVnd !== null
                          ? `TN: ${formatCompactMoneyVnd(unit.incomePerCapitaMonthlyVnd)}/th`
                          : `Phủ ${dec1Fmt.format(unit.unitOverlapPct)}% địa bàn`}
                      </span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {demographics.intersectingUnits.length > 5 && (
              <button
                type="button"
                className="gis-text-button"
                style={{ fontSize: "0.66rem", justifySelf: "start" }}
                onClick={onToggleShowAllUnits}
              >
                {showAllUnits
                  ? "Thu gọn danh sách địa bàn"
                  : `Xem thêm ${demographics.intersectingUnits.length - 5} địa bàn giao cắt`}
              </button>
            )}
          </>
        )}
      </section>

      {/* 2. Points of Interest & Competition Density Card */}
      <section className={styles.sectionCard} aria-label="Điểm quan tâm và mật độ cạnh tranh trong bán kính">
        <div className={styles.sectionHead}>
          <div className={styles.sectionTitleGroup}>
            <PoiMarkerIcon size={15} />
            <h3>
              Điểm quan tâm {categoryFilter ? `(${categoryFilter})` : "trong bán kính"}
            </h3>
          </div>
          <button
            type="button"
            className="gis-text-button"
            style={{ fontSize: "0.64rem", whiteSpace: "nowrap" }}
            onClick={onSyncPoiMapFilter}
          >
            Hiện lớp POI
          </button>
        </div>

        <div className={styles.kpiGrid3}>
          <div className={styles.kpiTile}>
            <span className={styles.kpiLabel}>Tổng điểm</span>
            <strong className={styles.kpiValue}>{intFmt.format(data.totalPois)}</strong>
            <span className={styles.kpiSub}>Trong {formatBufferRadius(data.radiusMeters)}</span>
          </div>

          <div className={styles.kpiTile}>
            <span className={styles.kpiLabel}>Mật độ / km²</span>
            <strong className={styles.kpiValue}>{dec1Fmt.format(data.densityPerKm2)}</strong>
            <span className={styles.kpiSub}>Điểm / km²</span>
          </div>

          <div className={styles.kpiTile}>
            <span className={styles.kpiLabel}>Trên 10k dân</span>
            <strong className={styles.kpiValue}>
              {data.poisPer10kPop !== null ? dec1Fmt.format(data.poisPer10kPop) : "—"}
            </strong>
            <span className={styles.kpiSub}>Điểm / 10k dân</span>
          </div>
        </div>

        {data.byCategory.length > 0 ? (
          <>
            <div className={styles.subHeadingRow}>
              <span>Cơ cấu nhóm ngành</span>
              <span>{data.byCategory.length} nhóm</span>
            </div>

            <ul className={styles.barList}>
              {data.byCategory.slice(0, 8).map((entry) => {
                const color = poiCategoryColor(entry.category);
                const pressed = categoryFilter === entry.category;
                const pct = data.totalPois > 0 ? (entry.count / data.totalPois) * 100 : 0;
                return (
                  <li key={entry.category}>
                    <button
                      type="button"
                      className={styles.barBtn}
                      aria-pressed={pressed}
                      title={pressed ? "Bỏ lọc nhóm này" : `Lọc riêng nhóm ${entry.category}`}
                      onClick={() => onSelectCategory(entry.category)}
                    >
                      <div className={styles.barLabelRow}>
                        <span className={styles.barCatName}>
                          <i className={styles.ringSwatchDot} style={{ backgroundColor: color }} aria-hidden="true" />
                          <span>{entry.category}</span>
                        </span>
                        <span className={styles.barCount}>
                          {intFmt.format(entry.count)} <small>({dec1Fmt.format(pct)}%)</small>
                        </span>
                      </div>
                      <div className={styles.shareTrack} aria-hidden="true">
                        <span
                          className={styles.shareFill}
                          style={{
                            width: `${(entry.count / maxCatCount) * 100}%`,
                            background: color,
                          }}
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p className="gis-small-note" style={{ margin: 0 }}>
            {data.totalPois > 0
              ? "Chưa có thông tin phân nhóm cho các điểm đã ghi nhận."
              : `Chưa ghi nhận điểm quan tâm${categoryFilter ? ` thuộc nhóm "${categoryFilter}"` : ""} trong vùng bán kính này.`}
          </p>
        )}

        {data.nearestPois.length > 0 && (
          <>
            <div className={styles.subHeadingRow}>
              <span>Địa điểm gần tâm nhất</span>
              <span>Top {Math.min(8, data.nearestPois.length)}</span>
            </div>

            <ul className={styles.nearestList}>
              {data.nearestPois.slice(0, 8).map((poi) => (
                <li key={poi.id}>
                  <button
                    type="button"
                    className={styles.nearestBtn}
                    onMouseEnter={() => onHoverPoi(poi)}
                    onFocus={() => onHoverPoi(poi)}
                    onBlur={() => onHoverPoi(null)}
                    onClick={() => onSelectPoi(poi)}
                  >
                    <div className={styles.nearestInfo}>
                      <strong className={styles.nearestTitle}>{poi.name}</strong>
                      <span className={styles.nearestMeta}>
                        <i
                          className={styles.ringSwatchDot}
                          style={{ backgroundColor: poiCategoryColor(poi.category) }}
                          aria-hidden="true"
                        />
                        <span>
                          {poi.category}
                          {poi.address
                            ? ` · ${poi.address}`
                            : poi.adminUnitName
                              ? ` · ${poi.adminUnitName}`
                              : ""}
                        </span>
                      </span>
                    </div>
                    <span className={styles.distanceBadge}>{formatBufferRadius(poi.distanceMeters)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* 3. H3 Grid Intersection Summary */}
      {data.h3Summary.cellCount > 0 && (
        <div className={styles.h3Card}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.38rem" }}>
            <H3GridIcon size={15} style={{ color: "var(--gis-accent)", flexShrink: 0 }} />
            <span>
              Giao cắt <strong>{intFmt.format(data.h3Summary.cellCount)}</strong> ô lưới H3
              {data.h3Summary.resolution !== null ? ` (cấp ${data.h3Summary.resolution})` : ""} · TB{" "}
              <strong>{dec1Fmt.format(data.h3Summary.avgPoiMetric)}</strong> điểm/ô
            </span>
          </span>
          <button
            type="button"
            className="gis-text-button"
            style={{ fontSize: "0.65rem", whiteSpace: "nowrap" }}
            onClick={onOpenH3Layer}
          >
            Bật H3
          </button>
        </div>
      )}
    </>
  );
}

function MultiRingResultView({
  data,
  metricMode,
  onChangeMetricMode,
  onExportCsv,
  onDrillSingleRing,
  onPickUnit,
}: {
  data: MultiRingBufferAnalysis;
  metricMode: MultiRingMetricMode;
  onChangeMetricMode: (next: MultiRingMetricMode) => void;
  onExportCsv: () => void;
  onDrillSingleRing: (radiusMeters: number) => void;
  onPickUnit: (unit: BufferIntersectingUnit) => void;
}) {
  const maxPop = useMemo(() => {
    let m = 1;
    for (const ring of data.rings) {
      const slice = metricMode === "band" ? ring.band : ring.cumulative;
      if ((slice.estimatedPopulation ?? 0) > m) m = slice.estimatedPopulation ?? 0;
    }
    return m;
  }, [data.rings, metricMode]);

  return (
    <>
      <div className={styles.multiToolbar}>
        <div className={styles.miniModePills} role="group" aria-label="Cách cộng dồn số liệu vành đai">
          <button
            type="button"
            aria-pressed={metricMode === "band"}
            title="Tính riêng phần diện tích nằm giữa hai vòng tròn liên tiếp (R1 → R2)"
            onClick={() => onChangeMetricMode("band")}
          >
            Theo vành (Δ)
          </button>
          <button
            type="button"
            aria-pressed={metricMode === "cumulative"}
            title="Cộng dồn toàn bộ từ tâm ra tới bán kính R (0 → R)"
            onClick={() => onChangeMetricMode("cumulative")}
          >
            Tích lũy (0 → R)
          </button>
        </div>

        <button
          type="button"
          className={styles.csvBtn}
          title="Tải bảng đối chiếu đa vành đai định dạng CSV"
          onClick={onExportCsv}
        >
          <DownloadIcon size={12} />
          <span>Xuất CSV</span>
        </button>
      </div>

      <div className={styles.ringCardList}>
        {data.rings.map((ring, idx) => {
          const color = BUFFER_RING_COLORS[Math.min(idx, BUFFER_RING_COLORS.length - 1)]!;
          const slice = metricMode === "band" ? ring.band : ring.cumulative;
          const popRatio = slice.estimatedPopulation !== null ? (slice.estimatedPopulation / maxPop) * 100 : 0;

          return (
            <article
              key={ring.radiusMeters}
              className={styles.ringCard}
              style={{ "--ring-color": color } as CSSProperties}
            >
              <div className={styles.ringCardHead}>
                <div className={styles.ringTitleWrap}>
                  <span className={styles.ringTitleLine}>
                    <i className={styles.ringSwatchDot} style={{ backgroundColor: color }} aria-hidden="true" />
                    <span>
                      Vành {idx + 1} · {formatMultiRingTitle(ring.innerRadiusMeters, ring.radiusMeters, metricMode)}
                    </span>
                  </span>
                  <span className={styles.ringSubtitle}>
                    {describeTradeAreaBand(ring.radiusMeters)} · {dec2Fmt.format(slice.areaKm2)} km²
                  </span>
                </div>

                <button
                  type="button"
                  className={styles.ringInspectBtn}
                  title={`Chuyển sang xem chi tiết đơn vòng ${formatBufferRadius(ring.radiusMeters)}`}
                  onClick={() => onDrillSingleRing(ring.radiusMeters)}
                >
                  Chi tiết →
                </button>
              </div>

              {slice.estimatedPopulation !== null && (
                <div className={styles.shareTrack} aria-hidden="true">
                  <span
                    className={styles.shareFill}
                    style={{ width: `${Math.max(4, popRatio)}%`, background: color }}
                  />
                </div>
              )}

              <div className={styles.ringMetricsRow}>
                <div className={styles.ringMetricCell}>
                  <small>Dân số ước lượng</small>
                  <strong>
                    {slice.estimatedPopulation !== null ? intFmt.format(slice.estimatedPopulation) : "—"}
                  </strong>
                  <span>
                    {slice.populationDensityPerKm2 !== null
                      ? `${intFmt.format(Math.round(slice.populationDensityPerKm2))}/km²`
                      : slice.estimatedHouseholds !== null
                        ? `${intFmt.format(slice.estimatedHouseholds)} hộ`
                        : "người"}
                  </span>
                </div>

                <div className={styles.ringMetricCell}>
                  <small>Thu nhập BQ</small>
                  <strong>
                    {slice.estimatedIncomeMonthlyVnd !== null
                      ? formatCompactMoneyVnd(slice.estimatedIncomeMonthlyVnd)
                      : "—"}
                  </strong>
                  <span>
                    {slice.estimatedHouseholds !== null
                      ? `${intFmt.format(slice.estimatedHouseholds)} hộ`
                      : "đ/người/tháng"}
                  </span>
                </div>

                <div className={styles.ringMetricCell}>
                  <small>Điểm POI</small>
                  <strong>{intFmt.format(slice.totalPois)}</strong>
                  <span>
                    {slice.poisPer10kPop !== null
                      ? `${dec1Fmt.format(slice.poisPer10kPop)} / 10k dân`
                      : slice.densityPerKm2 === null ? "—" : `${dec1Fmt.format(slice.densityPerKm2)} / km²`}
                  </span>
                </div>
              </div>

              {metricMode === "band" && ring.topCategories.length > 0 && (
                <div className={styles.ringTopCats}>
                  {ring.topCategories.slice(0, 3).map((cat) => (
                    <span key={cat.category} className={styles.ringCatChip}>
                      <i
                        className={styles.ringSwatchDot}
                        style={{ backgroundColor: poiCategoryColor(cat.category), width: "0.38rem", height: "0.38rem" }}
                        aria-hidden="true"
                      />
                      <span>
                        {cat.category} ({intFmt.format(cat.count)})
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {data.demographicsSource && (
        <p className={styles.provenanceNote} style={{ paddingInline: "0.15rem" }}>
          Nguồn ước lượng diện tích giao cắt ({data.spatialLevel ? adminLevelLabel(data.spatialLevel) : "Địa bàn"}):{" "}
          {data.demographicsPeriodStart ? `Kỳ ${formatViDate(data.demographicsPeriodStart)} · ` : ""}
          {shortDemographicSourceLabel(data.demographicsSource)}.
        </p>
      )}

      {data.outerIntersectingUnits.length > 0 && (
        <section className={styles.sectionCard} aria-label="Địa bàn nằm trong vành ngoài cùng">
          <div className={styles.sectionHead}>
            <div className={styles.sectionTitleGroup}>
              <AdminBoundaryIcon size={15} />
              <h3>Địa bàn trong vành ngoài cùng</h3>
            </div>
            <span className={styles.levelBadge}>{data.outerIntersectingUnits.length} địa bàn</span>
          </div>

          <ul className={styles.unitList}>
            {data.outerIntersectingUnits.slice(0, 6).map((unit) => (
              <li key={unit.id}>
                <button
                  type="button"
                  className={styles.unitBtn}
                  onClick={() => onPickUnit(unit)}
                >
                  <div className={styles.unitTopLine}>
                    <span className={styles.unitName}>{unit.name}</span>
                    {unit.estimatedPopulation !== null && (
                      <span className={styles.unitPopTag}>~{intFmt.format(unit.estimatedPopulation)} người</span>
                    )}
                  </div>
                  <div className={styles.unitSubLine}>
                    <span>Chiếm {dec1Fmt.format(unit.bufferSharePct)}% vùng khảo sát</span>
                    <span>Phủ {dec1Fmt.format(unit.unitOverlapPct)}% địa bàn</span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
