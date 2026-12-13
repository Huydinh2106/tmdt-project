"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useId, useMemo, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  CloseIcon,
  DemographicsIcon,
  LayersIcon,
  MapViewIcon,
  MinimizeIcon,
  PoiMarkerIcon,
  TableIcon,
  WebgisAiIcon,
} from "@/components/icons";
import {
  BUFFER_RING_COLORS,
  formatBufferRadius,
  type MultiRingMetricMode,
  type MultiRingMetricsSlice,
} from "@/features/buffer/types";
import { listPoiCategories } from "@/features/poi/repository";
import {
  compareRingChoices,
  defaultCompareRings,
  describeMix,
  highestIndex,
  toggleCompareRing,
} from "./compare";
import { dec1Fmt, formatCount, formatMoneyShort, intFmt, ringRangeLabel } from "./format";
import { analyzeScenarioOnRings } from "./repository";
import styles from "./site-scenarios.module.css";
import { useSiteScenarioStore } from "./store";
import { MAX_COMPARE_RINGS, type CompareRing, type CompareSiteResult, type SiteScenario } from "./types";

type DialogProps = {
  userId: string | null;
  scenarios: SiteScenario[];
  referenceDate: string;
  onOpenScenario: (scenario: SiteScenario) => void;
  onAskAi: (prompt: string) => void;
};

type MetricRow = {
  label: string;
  unit?: string;
  read: (slice: MultiRingMetricsSlice) => number | null;
  format: (value: number | null) => string;
};

const METRIC_GROUPS: Array<{ title: string; icon: typeof DemographicsIcon; rows: MetricRow[] }> = [
  {
    title: "Dân cư & thu nhập",
    icon: DemographicsIcon,
    rows: [
      { label: "Dân số ước lượng", unit: "người", read: (s) => s.estimatedPopulation, format: formatCount },
      {
        label: "Mật độ dân",
        unit: "người/km²",
        read: (s) => s.populationDensityPerKm2,
        format: (v) => (v === null ? "—" : intFmt.format(Math.round(v))),
      },
      { label: "Số hộ", unit: "hộ", read: (s) => s.estimatedHouseholds, format: formatCount },
      {
        label: "Thu nhập BQ",
        unit: "/người/tháng",
        read: (s) => s.estimatedIncomeMonthlyVnd,
        format: formatMoneyShort,
      },
    ],
  },
  {
    title: "Điểm quan tâm & cạnh tranh",
    icon: PoiMarkerIcon,
    rows: [
      { label: "Số điểm POI", unit: "điểm", read: (s) => s.totalPois, format: formatCount },
      {
        label: "Mật độ POI",
        unit: "/km²",
        read: (s) => s.densityPerKm2,
        format: (v) => (v === null ? "—" : dec1Fmt.format(v)),
      },
      {
        label: "POI / 10.000 dân",
        read: (s) => s.poisPer10kPop,
        format: (v) => (v === null ? "—" : dec1Fmt.format(v)),
      },
    ],
  },
];

function ringColor(index: number): string {
  return BUFFER_RING_COLORS[Math.min(index, BUFFER_RING_COLORS.length - 1)]!;
}

function savedRadii(site: SiteScenario): number[] {
  return site.radiiMeters.map((radius) => Math.round(radius));
}

export function ScenarioCompareDialog(props: DialogProps) {
  const compareIds = useSiteScenarioStore((state) => state.compareIds);
  const sites = useMemo(
    () =>
      compareIds
        .map((id) => props.scenarios.find((scenario) => scenario.id === id))
        .filter((scenario): scenario is SiteScenario => Boolean(scenario)),
    [compareIds, props.scenarios],
  );
  if (sites.length < 2 || typeof document === "undefined") return null;
  return <CompareDialogBody {...props} sites={sites} />;
}

function CompareDialogBody({
  userId,
  sites,
  referenceDate,
  onOpenScenario,
  onAskAi,
}: DialogProps & { sites: SiteScenario[] }) {
  const titleId = useId();
  const dialog = useSiteScenarioStore((state) => state.dialog);
  const setDialog = useSiteScenarioStore((state) => state.setDialog);
  const settings = useSiteScenarioStore((state) => state.compare);
  const updateCompare = useSiteScenarioStore((state) => state.updateCompare);
  const { metricMode, category, fillMissing, detailRadius } = settings;
  const rings = settings.rings.length > 0 ? settings.rings : defaultCompareRings(sites);

  const choices = useMemo(() => compareRingChoices(sites), [sites]);
  const mixNote = describeMix(sites);
  const effectiveMode: MultiRingMetricMode = rings.length > 1 ? metricMode : "cumulative";
  const activeRadius = detailRadius !== null && rings.includes(detailRadius) ? detailRadius : rings[0]!;
  const activeIndex = rings.indexOf(activeRadius);
  const open = dialog === "open";

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setDialog("closed");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setDialog]);

  const categoriesQuery = useQuery({
    queryKey: ["poi-categories", userId],
    queryFn: ({ signal }) => listPoiCategories(signal),
    enabled: Boolean(userId),
    staleTime: 10 * 60_000,
  });

  // Each site is measured on its own saved rings (within the chosen set) unless the user asks to fill the rest.
  const siteRings = sites.map((site) =>
    fillMissing ? rings : rings.filter((radius) => savedRadii(site).includes(radius)),
  );

  const results = useQueries({
    queries: sites.map((site, index) => ({
      queryKey: [
        "site-compare",
        userId,
        site.id,
        site.center[0],
        site.center[1],
        siteRings[index]!.join(","),
        category,
        referenceDate,
      ],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        analyzeScenarioOnRings(site, siteRings[index]!, category || null, referenceDate, signal),
      enabled: Boolean(userId) && siteRings[index]!.length > 0,
      staleTime: 5 * 60_000,
    })),
  });

  function ringOf(result: CompareSiteResult | undefined, radius: number): CompareRing | null {
    return result?.rings.find((ring) => Math.round(ring.radiusMeters) === radius) ?? null;
  }

  function isExtra(site: SiteScenario, radius: number): boolean {
    return !savedRadii(site).includes(radius);
  }

  function cell(siteIndex: number, radius: number): { ring: CompareRing; slice: MultiRingMetricsSlice } | null {
    const ring = ringOf(results[siteIndex]?.data, radius);
    if (!ring) return null;
    return { ring, slice: effectiveMode === "band" ? ring.band : ring.cumulative };
  }

  function showOnMap(site: SiteScenario) {
    onOpenScenario(site);
    setDialog("minimized");
  }

  function askAi() {
    const lines = sites.map((site, index) => {
      const ringText = rings
        .map((radius) => {
          const entry = cell(index, radius);
          if (!entry) return null;
          const range = ringRangeLabel(entry.ring.innerRadiusMeters, radius, effectiveMode);
          const s = entry.slice;
          return `${range}: ${formatCount(s.estimatedPopulation)} dân, ${formatCount(s.estimatedHouseholds)} hộ, thu nhập BQ ${formatMoneyShort(s.estimatedIncomeMonthlyVnd)}/tháng, ${intFmt.format(s.totalPois)} POI`;
        })
        .filter(Boolean)
        .join("; ");
      const config = site.mode === "single" ? `đơn vòng ${formatBufferRadius(site.radiiMeters[0] ?? 0)}` : `đa vành ${site.radiiMeters.map(formatBufferRadius).join(", ")}`;
      return `${index + 1}. "${site.name}" (${site.placeLabel ?? "điểm khảo sát"}, ${config}, tọa độ ${site.center[1].toFixed(5)}, ${site.center[0].toFixed(5)}) – ${ringText}`;
    });
    const scope = `${effectiveMode === "band" ? "theo từng vành" : "cộng dồn từ tâm"}${category ? `, nhóm POI "${category}"` : ""}`;
    onAskAi(
      `So sánh ${sites.length} vị trí mặt bằng tôi đang cân nhắc (${scope}):\n${lines.join("\n")}\nHãy đánh giá điểm mạnh, rủi ro cạnh tranh của từng vị trí và đề xuất nên ưu tiên khảo sát thực địa vị trí nào.`,
    );
    setDialog("closed");
  }

  const settled = results.every((result, index) => result.data || siteRings[index]!.length === 0);
  const gridStyle: CSSProperties = {
    gridTemplateColumns: `minmax(8.4rem, 0.8fr) repeat(${sites.length}, minmax(10.5rem, 1fr))`,
  };
  const portalTarget = document.querySelector(".gis-workspace") ?? document.body;

  const body = (
    <div className={styles.backdrop} hidden={!open} onClick={() => setDialog("closed")}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <header className={styles.dialogHead}>
          <span className={styles.headBadge} aria-hidden="true">
            <TableIcon size={16} />
          </span>
          <div className={styles.headText}>
            <h2 id={titleId}>So sánh mặt bằng</h2>
            <p>
              {sites.length} vị trí · {effectiveMode === "band" ? "Từng vành" : "Cộng dồn từ tâm"} ·{" "}
              {category || "Tất cả ngành"}
            </p>
          </div>
          <button
            type="button"
            className={styles.headButton}
            data-labelled=""
            title="Thu nhỏ để xem bản đồ – mở lại ở thẻ “Kịch bản đã lưu”"
            aria-label="Thu nhỏ bảng so sánh"
            onClick={() => setDialog("minimized")}
          >
            <MinimizeIcon size={14} />
            Thu nhỏ
          </button>
          <button
            type="button"
            className={styles.headButton}
            title="Đóng bảng so sánh"
            aria-label="Đóng bảng so sánh"
            autoFocus
            onClick={() => setDialog("closed")}
          >
            <CloseIcon size={15} />
          </button>
        </header>

        {/* Controls */}
        <div className={styles.controls}>
          <div className={styles.controlGroup}>
            <span className={styles.controlLabel}>
              <LayersIcon size={13} /> Bộ vành
            </span>
            <div className={styles.ringPills} role="group" aria-label="Chọn các vành dùng để so sánh">
              {choices.map((radius) => {
                const index = rings.indexOf(radius);
                const active = index !== -1;
                const blocked = !active && rings.length >= MAX_COMPARE_RINGS;
                return (
                  <button
                    key={radius}
                    type="button"
                    className={styles.ringPill}
                    aria-pressed={active}
                    disabled={blocked || (active && rings.length <= 1)}
                    title={blocked ? `Tối đa ${MAX_COMPARE_RINGS} vành` : `Bật/tắt vành ${formatBufferRadius(radius)}`}
                    onClick={() => updateCompare({ rings: toggleCompareRing(rings, radius) })}
                  >
                    <i
                      className={styles.ringDot}
                      style={{ backgroundColor: active ? ringColor(index) : "var(--gis-border-strong)" }}
                      aria-hidden="true"
                    />
                    {formatBufferRadius(radius)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.controlGroup}>
            {rings.length > 1 && (
              <div className={styles.segmented} role="group" aria-label="Cách tính số liệu vành">
                <button
                  type="button"
                  aria-pressed={metricMode === "cumulative"}
                  onClick={() => updateCompare({ metricMode: "cumulative" })}
                >
                  Cộng dồn
                </button>
                <button
                  type="button"
                  aria-pressed={metricMode === "band"}
                  onClick={() => updateCompare({ metricMode: "band" })}
                >
                  Từng vành
                </button>
              </div>
            )}
            <label className={styles.selectPill}>
              <PoiMarkerIcon size={13} />
              <span className="sr-only">Nhóm POI</span>
              <select value={category} onChange={(event) => updateCompare({ category: event.target.value })}>
                <option value="">Tất cả ngành</option>
                {(categoriesQuery.data ?? []).map((item) => (
                  <option key={item.category} value={item.category}>
                    {item.category}
                  </option>
                ))}
                {category && !(categoriesQuery.data ?? []).some((item) => item.category === category) && (
                  <option value={category}>{category}</option>
                )}
              </select>
            </label>
            <button
              type="button"
              className={styles.togglePill}
              aria-pressed={fillMissing}
              title="Tính cả các vành mà một vị trí không lưu, để so đủ mọi vành"
              onClick={() => updateCompare({ fillMissing: !fillMissing })}
            >
              <span className={styles.toggleTrack} aria-hidden="true">
                <span />
              </span>
              Tính thêm vành còn thiếu
            </button>
          </div>

          {(mixNote || settings.mixedCategory) && (
            <p className={styles.notice} role="note">
              {mixNote
                ? `${mixNote}. ${fillMissing ? "Đang tính thêm các vành còn thiếu (đánh dấu ¹)." : "Mỗi vị trí chỉ hiện các vành đã lưu; ô “—” là vành vị trí đó không có."}`
                : ""}
              {settings.mixedCategory ? " Các vị trí lọc nhóm POI khác nhau nên mặc định so trên tất cả ngành." : ""}
            </p>
          )}
        </div>

        {/* Body */}
        <div className={styles.dialogBody}>
          <div className={styles.compareGrid} style={gridStyle}>
            {/* Site header cards */}
            <div className={styles.gridCorner} />
            {sites.map((site, siteIndex) => {
              const result = results[siteIndex]!;
              return (
                <div key={site.id} className={styles.siteCard}>
                  <div className={styles.siteTitle}>
                    <span className={styles.siteIndex}>{siteIndex + 1}</span>
                    <strong title={site.name}>{site.name}</strong>
                  </div>
                  <span className={styles.sitePlace}>{site.placeLabel ?? "Điểm khảo sát"}</span>
                  <div className={styles.siteRings}>
                    <span className={styles.modeBadge}>{site.mode === "single" ? "Đơn vòng" : "Đa vành"}</span>
                    {site.radiiMeters.map((radius) => {
                      const index = rings.indexOf(Math.round(radius));
                      return (
                        <span key={radius} className={styles.ringTag}>
                          <i
                            className={styles.ringDot}
                            style={{ backgroundColor: index !== -1 ? ringColor(index) : "var(--gis-border-strong)" }}
                            aria-hidden="true"
                          />
                          {formatBufferRadius(radius)}
                        </span>
                      );
                    })}
                  </div>
                  <button type="button" className={styles.mapButton} onClick={() => showOnMap(site)}>
                    <MapViewIcon size={13} /> Xem trên bản đồ
                  </button>
                  {result.isError && (
                    <span className={styles.siteError} role="alert">
                      Lỗi tải số liệu
                      <button type="button" onClick={() => void result.refetch()}>
                        Thử lại
                      </button>
                    </span>
                  )}
                </div>
              );
            })}

            {/* ① Overview by ring */}
            {rings.length > 1 && (
              <>
                <div className={styles.groupHead} style={{ gridColumn: `1 / span ${sites.length + 1}` }}>
                  <span className={styles.groupTitle}>
                    <LayersIcon size={14} /> Tổng quan theo vành
                  </span>
                  <span className={styles.groupBadge}>Dân số · POI · Thu nhập BQ</span>
                </div>
                {rings.map((radius, ringIndex) => {
                  const inner = ringIndex > 0 ? rings[ringIndex - 1]! : 0;
                  return (
                    <div key={radius} className={styles.gridRow} data-active={radius === activeRadius || undefined}>
                      <button
                        type="button"
                        className={styles.ringRowLabel}
                        style={{ "--ring-color": ringColor(ringIndex) } as CSSProperties}
                        onClick={() => updateCompare({ detailRadius: radius })}
                        title="Xem chi tiết vành này"
                      >
                        {ringRangeLabel(inner, radius, effectiveMode)}
                      </button>
                      {sites.map((site, siteIndex) => {
                        const entry = cell(siteIndex, radius);
                        const pending = results[siteIndex]?.isPending && siteRings[siteIndex]!.includes(radius);
                        if (!entry) {
                          return (
                            <div key={site.id} className={styles.overviewCell} data-empty="true">
                              {pending ? <span className={styles.shimmer} /> : <span>—</span>}
                            </div>
                          );
                        }
                        const ownRange = ringRangeLabel(entry.ring.innerRadiusMeters, radius, effectiveMode);
                        const extra = isExtra(site, radius);
                        return (
                          <div key={site.id} className={styles.overviewCell} data-extra={extra || undefined}>
                            <strong>
                              {formatCount(entry.slice.estimatedPopulation)}
                              <small> dân</small>
                              {extra && <sup>¹</sup>}
                            </strong>
                            <span>
                              {intFmt.format(entry.slice.totalPois)} POI · {formatMoneyShort(entry.slice.estimatedIncomeMonthlyVnd)}
                            </span>
                            {ownRange !== ringRangeLabel(inner, radius, effectiveMode) && (
                              <em className={styles.ownRange}>{ownRange}</em>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </>
            )}

            {/* ② Detail of one ring */}
            <div className={styles.groupHead} style={{ gridColumn: `1 / span ${sites.length + 1}` }}>
              <span className={styles.groupTitle}>
                <TableIcon size={14} /> {rings.length > 1 ? "Chi tiết vành" : `Chỉ tiêu trong ${formatBufferRadius(rings[0]!)}`}
              </span>
              {rings.length > 1 && (
                <div className={styles.ringTabs} role="tablist" aria-label="Chọn vành để xem chi tiết">
                  {rings.map((radius, ringIndex) => (
                    <button
                      key={radius}
                      type="button"
                      role="tab"
                      aria-selected={radius === activeRadius}
                      onClick={() => updateCompare({ detailRadius: radius })}
                    >
                      <i className={styles.ringDot} style={{ backgroundColor: ringColor(ringIndex) }} aria-hidden="true" />
                      {ringRangeLabel(ringIndex > 0 ? rings[ringIndex - 1]! : 0, radius, effectiveMode)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {METRIC_GROUPS.map((group) => (
              <MetricGroup
                key={group.title}
                title={group.title}
                icon={group.icon}
                columns={sites.length + 1}
                rows={group.rows.map((metric) => {
                  const values = sites.map((_, siteIndex) => {
                    const entry = cell(siteIndex, activeRadius);
                    return entry ? metric.read(entry.slice) : null;
                  });
                  const best = settled ? highestIndex(values) : null;
                  const max = Math.max(0, ...values.map((value) => value ?? 0));
                  return {
                    label: metric.label,
                    unit: metric.unit,
                    cells: values.map((value, siteIndex) => ({
                      text: metric.format(value),
                      ratio: value !== null && max > 0 ? value / max : 0,
                      best: best === siteIndex,
                      extra: value !== null && isExtra(sites[siteIndex]!, activeRadius),
                      missing: value === null,
                      pending:
                        value === null &&
                        Boolean(results[siteIndex]?.isPending) &&
                        siteRings[siteIndex]!.includes(activeRadius),
                    })),
                  };
                })}
                color={ringColor(Math.max(0, activeIndex))}
              />
            ))}

            <div className={styles.metricLabel}>
              <span>Nhóm nổi bật</span>
            </div>
            {sites.map((site, siteIndex) => {
              const top = cell(siteIndex, activeRadius)?.ring.topCategories.slice(0, 2) ?? [];
              return (
                <div key={site.id} className={styles.metricCell} data-empty={top.length === 0 || undefined}>
                  {top.length === 0 ? (
                    <span className={styles.metricValue}>—</span>
                  ) : (
                    <div className={styles.catChips}>
                      {top.map((item) => (
                        <span key={item.category} className={styles.catChip}>
                          {item.category} <b>{intFmt.format(item.count)}</b>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <footer className={styles.dialogFoot}>
          <p>
            <span className={styles.bestChip}>Cao nhất</span> giá trị lớn nhất giữa các vị trí có cùng vành
            {fillMissing ? " · ¹ vành tính thêm" : ""} · Ước lượng theo diện tích giao cắt, tính lại theo dữ liệu hiện tại.
          </p>
          <button type="button" className="gis-contextual-ai-btn" disabled={!settled} onClick={askAi}>
            <WebgisAiIcon size={15} />
            <span>Hỏi WebGIS AI so sánh {sites.length} vị trí</span>
          </button>
        </footer>
      </div>
    </div>
  );

  // Render inside the workspace so the dialog inherits the project's theme tokens (--gis-*).
  return createPortal(body, portalTarget);
}

function MetricGroup({
  title,
  icon: Icon,
  columns,
  rows,
  color,
}: {
  title: string;
  icon: typeof DemographicsIcon;
  columns: number;
  color: string;
  rows: Array<{
    label: string;
    unit?: string;
    cells: Array<{ text: string; ratio: number; best: boolean; extra: boolean; missing: boolean; pending: boolean }>;
  }>;
}) {
  return (
    <>
      <div className={styles.subGroupHead} style={{ gridColumn: `1 / span ${columns}` }}>
        <Icon size={13} /> {title}
      </div>
      {rows.map((row) => (
        <div key={row.label} className={styles.gridRow}>
          <div className={styles.metricLabel}>
            <span>{row.label}</span>
            {row.unit && <small>{row.unit}</small>}
          </div>
          {row.cells.map((cell, index) => (
            <div
              key={index}
              className={styles.metricCell}
              data-best={cell.best || undefined}
              data-extra={cell.extra || undefined}
              data-empty={cell.missing || undefined}
            >
              {cell.pending ? (
                <span className={styles.shimmer} />
              ) : (
                <>
                  <span className={styles.metricValue}>
                    {cell.text}
                    {cell.extra && <sup>¹</sup>}
                    {cell.best && <span className={styles.bestChip}>Cao nhất</span>}
                  </span>
                  {!cell.missing && (
                    <span className={styles.bar} aria-hidden="true">
                      <span style={{ width: `${Math.round(cell.ratio * 100)}%`, backgroundColor: color }} />
                    </span>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
