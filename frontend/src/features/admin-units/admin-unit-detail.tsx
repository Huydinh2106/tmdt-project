"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
  ArrowRightIcon,
  CalendarIcon,
  DemographicsIcon,
  LineageIcon,
  PoiMarkerIcon,
  TrendingUpIcon,
} from "@/components/icons";
import {
  demographicsBundleQueryKey,
  getUnitDemographicsBundle,
} from "@/features/demographics/repository";
import {
  adminFocusMaxZoom,
  adminLevelLabel,
  formatAdminSourceLabel,
  formatViDate,
  HISTORICAL_PRESET_DATE,
  isUnitValidOnDate,
  type FeatureDetailProps,
} from "@/features/map/types/workspace-contracts";
import { getPoiStats } from "@/features/poi/repository";
import { useMapStore } from "@/stores/map-store";
import {
  adminUnitDetailQueryKey,
  buildAdminSelection,
  getAdminUnitDetail,
  selectedAdminUnitFromFeature,
} from "./repository";

const numberFmt = new Intl.NumberFormat("vi-VN");
const compactFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const areaFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const INITIAL_LINEAGE_LIMIT = 3;

const changeTypeLabels: Record<string, string> = {
  merged: "Sáp nhập",
  split: "Chia tách",
  renamed: "Đổi tên",
  reclassified: "Đổi phân loại",
  boundary_adjustment: "Điều chỉnh địa giới",
};

export function adminPoiStatsQueryKey(userId: string | null, unitId: string | null | undefined) {
  return ["admin-poi-stats", userId, unitId ?? null] as const;
}

function formatPopulationHeadline(value: number): string {
  if (value >= 1_000_000) return `${compactFmt.format(value / 1_000_000)} tr`;
  return numberFmt.format(value);
}

function formatCurrencyHeadline(value: number): string {
  if (value >= 1_000_000) return `${compactFmt.format(value / 1_000_000)} tr`;
  if (value >= 1_000) return `${compactFmt.format(value / 1_000)} N`;
  return numberFmt.format(value);
}

export function AdminUnitDetail({
  selection,
  userId,
  configured,
  selectedAdminUnit,
  referenceDate,
  onSelectAdminUnit,
}: FeatureDetailProps) {
  const fromFeature = selectedAdminUnitFromFeature(selection.feature);
  const unitId = fromFeature?.id ?? null;
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);
  const setSelection = useMapStore((state) => state.setSelection);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const [jumpingId, setJumpingId] = useState<string | null>(null);
  const [jumpError, setJumpError] = useState<string | null>(null);
  const [expandedLineageUnitId, setExpandedLineageUnitId] = useState<string | null>(null);
  const showAllLineage = Boolean(unitId && expandedLineageUnitId === unitId);

  const canQueryMarket = Boolean(userId && configured && unitId);

  const detail = useQuery({
    queryKey: adminUnitDetailQueryKey(userId, unitId),
    queryFn: ({ signal }) => getAdminUnitDetail(unitId!, signal),
    enabled: canQueryMarket,
  });

  const demographicsQuery = useQuery({
    queryKey: demographicsBundleQueryKey(userId, unitId),
    queryFn: ({ signal }) => getUnitDemographicsBundle(unitId!, signal),
    enabled: canQueryMarket,
  });

  const poiStatsQuery = useQuery({
    queryKey: adminPoiStatsQueryKey(userId, unitId),
    queryFn: ({ signal }) => getPoiStats({ query: "", category: "", adminUnitId: unitId, bounds: null }, signal),
    enabled: canQueryMarket,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    const loaded = detail.data;
    if (!loaded?.geometry) return;
    if (selectedAdminUnit?.id === loaded.id && selectedAdminUnit.geometry !== loaded.geometry) {
      onSelectAdminUnit(loaded);
    }
  }, [detail.data, onSelectAdminUnit, selectedAdminUnit]);

  const info = detail.data ?? fromFeature;
  const validOnReferenceDate = info ? isUnitValidOnDate(info.validFrom, info.validTo, referenceDate) : true;
  const versionOnReferenceDate =
    !validOnReferenceDate && info && detail.data
      ? detail.data.versions.find(
          (version) => version.id !== info.id && isUnitValidOnDate(version.validFrom, version.validTo, referenceDate),
        ) ?? null
      : null;

  const marketSnapshot = useMemo(() => {
    const records = demographicsQuery.data?.records ?? [];
    const ownRecords = records.filter((record) => !record.isHistoricalPredecessor);
    const populationRec =
      ownRecords.find((record) => record.population !== null) ??
      records.find((record) => record.population !== null) ??
      null;
    const incomeRec =
      ownRecords.find((record) => record.incomePerCapitaMonthlyVnd !== null) ??
      records.find((record) => record.incomePerCapitaMonthlyVnd !== null) ??
      null;
    const householdsRec =
      ownRecords.find((record) => record.households !== null) ??
      records.find((record) => record.households !== null) ??
      null;

    const poiStats = poiStatsQuery.data ?? null;
    const areaKm2 = poiStats?.scopeAreaKm2 ?? null;
    const population = populationRec?.population ?? null;
    const popDensity =
      population !== null && areaKm2 !== null && areaKm2 > 0 ? Math.round(population / areaKm2) : null;

    return {
      populationRec,
      incomeRec,
      householdsRec,
      poiStats,
      areaKm2,
      popDensity,
    };
  }, [demographicsQuery.data?.records, poiStatsQuery.data]);

  async function jumpToUnitVersion(targetId: string, preferredDate?: string) {
    setJumpError(null);
    setJumpingId(targetId);
    try {
      const controller = new AbortController();
      const target = await getAdminUnitDetail(targetId, controller.signal);
      if (!target) {
        setJumpError("Không tìm thấy phiên bản địa bàn đã chọn.");
        return;
      }
      const nextDate = preferredDate ?? target.validFrom;
      if (nextDate) setReferenceDate(nextDate);
      setLayerSetting("dia-gioi", { visible: true });
      onSelectAdminUnit(target);
      if (target.bounds) {
        focusBounds(target.bounds, { maxZoom: adminFocusMaxZoom(target.level) });
      }
      setSelection(buildAdminSelection(target, selection.at));
    } catch {
      setJumpError("Không thể tải phiên bản địa bàn đã chọn.");
    } finally {
      setJumpingId(null);
    }
  }

  if (!info) {
    return <p className="gis-small-note">Không đọc được thông tin địa bàn từ đối tượng này.</p>;
  }

  const predecessors = detail.data?.predecessors ?? [];
  const successors = detail.data?.successors ?? [];
  const totalLineageCount = predecessors.length + successors.length;
  const visiblePredecessors = showAllLineage ? predecessors : predecessors.slice(0, INITIAL_LINEAGE_LIMIT);
  const remainingSlots = Math.max(0, INITIAL_LINEAGE_LIMIT - visiblePredecessors.length);
  const visibleSuccessors = showAllLineage ? successors : successors.slice(0, remainingSlots);
  const hiddenLineageCount = totalLineageCount - visiblePredecessors.length - visibleSuccessors.length;

  const lineageUnitIds = new Set([
    info.id,
    ...predecessors.map((item) => item.unitId),
    ...successors.map((item) => item.unitId),
  ]);
  const versions = detail.data?.versions ?? [];
  const hasExtraVersionsBeyondLineage =
    versions.length > 1 && versions.some((version) => !lineageUnitIds.has(version.id));

  const snapshotLoading = canQueryMarket && demographicsQuery.isPending && poiStatsQuery.isPending;

  return (
    <div className="gis-detail-domain">
      {!validOnReferenceDate && (
        <div className="gis-layer-alert" role="status">
          <span>
            <AlertIcon size={14} style={{ display: "inline", marginRight: 4, verticalAlign: "-2px" }} />
            Không có hiệu lực vào ngày <strong>{formatViDate(referenceDate)}</strong>.
          </span>
          {versionOnReferenceDate ? (
            <button
              type="button"
              className="gis-text-button"
              disabled={jumpingId === versionOnReferenceDate.id}
              onClick={() => void jumpToUnitVersion(versionOnReferenceDate.id, referenceDate)}
            >
              Xem bản {referenceDate.slice(0, 4)}
            </button>
          ) : info.validFrom ? (
            <button
              type="button"
              className="gis-text-button"
              onClick={() => setReferenceDate(info.validFrom!)}
            >
              Chuyển ngày
            </button>
          ) : null}
        </div>
      )}

      {jumpError && (
        <p role="alert" className="gis-small-note">
          {jumpError}
        </p>
      )}

      {canQueryMarket && (
        snapshotLoading ? (
          <div role="status" aria-label="Đang tải tóm tắt chỉ số thị trường" className="gis-kpis gis-market-snapshot">
            <div className="gis-skeleton gis-skeleton-kpi" />
            <div className="gis-skeleton gis-skeleton-kpi" />
            <div className="gis-skeleton gis-skeleton-kpi" />
            <div className="gis-skeleton gis-skeleton-kpi" />
          </div>
        ) : (
          <dl className="gis-kpis gis-market-snapshot" aria-label={`Chỉ số thị trường tóm tắt của ${info.name}`}>
            <div className="gis-kpi">
              <dt>
                <DemographicsIcon size={13} />
                <span>Dân số</span>
              </dt>
              <dd
                title={
                  marketSnapshot.populationRec?.population != null
                    ? `${numberFmt.format(marketSnapshot.populationRec.population)} người`
                    : undefined
                }
              >
                {marketSnapshot.populationRec?.population != null
                  ? formatPopulationHeadline(marketSnapshot.populationRec.population)
                  : demographicsQuery.isPending
                    ? "…"
                    : "—"}
              </dd>
              <small className="gis-kpi-sub">
                {marketSnapshot.populationRec
                  ? `người · kỳ ${marketSnapshot.populationRec.periodStart.slice(0, 4)}`
                  : "Chưa công bố"}
              </small>
            </div>

            {marketSnapshot.incomeRec?.incomePerCapitaMonthlyVnd != null ||
            marketSnapshot.householdsRec?.households == null ? (
              <div className="gis-kpi">
                <dt>
                  <TrendingUpIcon size={13} />
                  <span>Thu nhập BQ</span>
                </dt>
                <dd
                  title={
                    marketSnapshot.incomeRec?.incomePerCapitaMonthlyVnd != null
                      ? `${numberFmt.format(marketSnapshot.incomeRec.incomePerCapitaMonthlyVnd)} VND/người/tháng`
                      : undefined
                  }
                >
                  {marketSnapshot.incomeRec?.incomePerCapitaMonthlyVnd != null
                    ? formatCurrencyHeadline(marketSnapshot.incomeRec.incomePerCapitaMonthlyVnd)
                    : demographicsQuery.isPending
                      ? "…"
                      : "—"}
                </dd>
                <small className="gis-kpi-sub">
                  {marketSnapshot.incomeRec
                    ? `đ/tháng · kỳ ${marketSnapshot.incomeRec.periodStart.slice(0, 4)}`
                    : "Chưa công bố"}
                </small>
              </div>
            ) : (
              <div className="gis-kpi">
                <dt>
                  <DemographicsIcon size={13} />
                  <span>Quy mô hộ</span>
                </dt>
                <dd title={`${numberFmt.format(marketSnapshot.householdsRec.households)} hộ`}>
                  {formatPopulationHeadline(marketSnapshot.householdsRec.households)}
                </dd>
                <small className="gis-kpi-sub">
                  hộ · kỳ {marketSnapshot.householdsRec.periodStart.slice(0, 4)}
                </small>
              </div>
            )}

            <div className="gis-kpi">
              <dt>
                <PoiMarkerIcon size={13} />
                <span>Điểm quan tâm</span>
              </dt>
              <dd>
                {marketSnapshot.poiStats
                  ? numberFmt.format(marketSnapshot.poiStats.total)
                  : poiStatsQuery.isPending
                    ? "…"
                    : "—"}
              </dd>
              <small className="gis-kpi-sub">
                {marketSnapshot.poiStats
                  ? marketSnapshot.poiStats.byCategory.length > 0
                    ? `${marketSnapshot.poiStats.byCategory.length} nhóm ngành`
                    : "POI trên địa bàn"
                  : poiStatsQuery.isPending
                    ? "Đang tổng hợp…"
                    : "Chưa có dữ liệu"}
              </small>
            </div>

            <div className="gis-kpi">
              <dt>
                <AdminBoundaryIcon size={13} />
                <span>{marketSnapshot.popDensity !== null ? "Mật độ dân số" : "Diện tích"}</span>
              </dt>
              <dd>
                {marketSnapshot.popDensity !== null
                  ? numberFmt.format(marketSnapshot.popDensity)
                  : marketSnapshot.areaKm2 !== null && marketSnapshot.areaKm2 > 0
                    ? areaFmt.format(marketSnapshot.areaKm2)
                    : poiStatsQuery.isPending
                      ? "…"
                      : "—"}
              </dd>
              <small className="gis-kpi-sub">
                {marketSnapshot.popDensity !== null && marketSnapshot.areaKm2 !== null
                  ? `người/km² · ${areaFmt.format(marketSnapshot.areaKm2)} km²`
                  : marketSnapshot.areaKm2 !== null && marketSnapshot.areaKm2 > 0
                    ? `km²${marketSnapshot.poiStats?.densityPerKm2 != null ? ` · ${areaFmt.format(marketSnapshot.poiStats.densityPerKm2)} POI/km²` : ""}`
                    : "Theo ranh giới số"}
              </small>
            </div>
          </dl>
        )
      )}

      <dl className="gis-attributes">
        <div>
          <dt>Cấp hành chính</dt>
          <dd>{adminLevelLabel(info.level)}</dd>
        </div>
        <div>
          <dt>Mã địa bàn</dt>
          <dd>{info.code || "—"}</dd>
        </div>
        {info.parentName && (
          <div>
            <dt>Trực thuộc</dt>
            <dd>{info.parentName}</dd>
          </div>
        )}
        {info.regionName && (
          <div>
            <dt>Vùng kinh tế</dt>
            <dd>{info.regionName}</dd>
          </div>
        )}
        <div>
          <dt>Thời kỳ hiệu lực</dt>
          <dd>
            {info.validFrom
              ? info.validTo
                ? `${formatViDate(info.validFrom)} → ${formatViDate(info.validTo)}`
                : `Từ ${formatViDate(info.validFrom)} (Hiện hành)`
              : "—"}
          </dd>
        </div>
        <div>
          <dt>Căn cứ dữ liệu</dt>
          <dd>{formatAdminSourceLabel(info.source)}</dd>
        </div>
      </dl>

      {totalLineageCount > 0 && (
        <section className="gis-lineage-section">
          <h4>
            <LineageIcon size={14} /> Lịch sử biến động địa giới
          </h4>

          <ol className="gis-timeline">
            {visiblePredecessors.map((item) => {
              const isSameIdentity =
                predecessors.length === 1 && (item.code === info.code || item.name === info.name);
              const badgeLabel =
                isSameIdentity && item.changeType === "boundary_adjustment"
                  ? "Sắp xếp nội bộ"
                  : changeTypeLabels[item.changeType] ?? item.changeType;

              return (
                <li key={`pre-${item.unitId}-${item.effectiveOn}`} className="gis-timeline-item">
                  <span className="gis-timeline-dot" aria-hidden="true" />
                  <button
                    type="button"
                    className="gis-timeline-card"
                    disabled={jumpingId === item.unitId}
                    onClick={() => void jumpToUnitVersion(item.unitId, HISTORICAL_PRESET_DATE)}
                  >
                    <div className="gis-timeline-top">
                      <span className="gis-badge">{badgeLabel}</span>
                      <time dateTime={item.effectiveOn}>{formatViDate(item.effectiveOn)}</time>
                    </div>
                    <strong>
                      {isSameIdentity ? (
                        <>
                          Phiên bản trước {formatViDate(item.effectiveOn)} <small>(Mã {item.code})</small>
                        </>
                      ) : (
                        <>
                          Từ {item.name} <small>(Mã {item.code})</small>
                        </>
                      )}
                    </strong>
                    {isSameIdentity && info.level === "province" && (
                      <span className="gis-timeline-desc">
                        Giữ nguyên phạm vi cấp tỉnh, sắp xếp đơn vị cấp xã trực thuộc
                      </span>
                    )}
                    <span className="gis-timeline-foot">
                      {isSameIdentity
                        ? "Đối chiếu bản đồ kỳ trước"
                        : item.areaFraction !== null
                          ? `Tỷ lệ diện tích ~${Math.round(item.areaFraction * 100)}%`
                          : "Xem phiên bản trước"}
                      <ArrowRightIcon size={14} />
                    </span>
                  </button>
                </li>
              );
            })}

            {visibleSuccessors.map((item) => {
              const isSameIdentity =
                successors.length === 1 && (item.code === info.code || item.name === info.name);
              const badgeLabel =
                isSameIdentity && item.changeType === "boundary_adjustment"
                  ? "Sắp xếp nội bộ"
                  : changeTypeLabels[item.changeType] ?? item.changeType;

              return (
                <li key={`suc-${item.unitId}-${item.effectiveOn}`} className="gis-timeline-item">
                  <span className="gis-timeline-dot" data-kind="successor" aria-hidden="true" />
                  <button
                    type="button"
                    className="gis-timeline-card"
                    disabled={jumpingId === item.unitId}
                    onClick={() => void jumpToUnitVersion(item.unitId, item.effectiveOn)}
                  >
                    <div className="gis-timeline-top">
                      <span className="gis-badge">{badgeLabel}</span>
                      <time dateTime={item.effectiveOn}>{formatViDate(item.effectiveOn)}</time>
                    </div>
                    <strong>
                      {isSameIdentity ? (
                        <>
                          Phiên bản từ {formatViDate(item.effectiveOn)} <small>(Mã {item.code})</small>
                        </>
                      ) : (
                        <>
                          Chuyển thành {item.name} <small>(Mã {item.code})</small>
                        </>
                      )}
                    </strong>
                    <span className="gis-timeline-foot">
                      Mở phiên bản hiện hành
                      <ArrowRightIcon size={14} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {hiddenLineageCount > 0 && (
            <button
              type="button"
              className="gis-load-more-btn"
              onClick={() => setExpandedLineageUnitId(unitId)}
            >
              Xem thêm {numberFmt.format(hiddenLineageCount)} biến động địa giới
            </button>
          )}
        </section>
      )}

      {hasExtraVersionsBeyondLineage && (
        <section className="gis-lineage-section">
          <h4>
            <CalendarIcon size={14} /> Các phiên bản dùng mã {info.code}
          </h4>
          <ul className="gis-version-list">
            {versions.map((version) => {
              const current = version.id === info.id;
              return (
                <li key={version.id}>
                  <button
                    type="button"
                    className="gis-version-card"
                    data-current={current}
                    disabled={jumpingId === version.id || current}
                    onClick={() => void jumpToUnitVersion(version.id, version.validFrom)}
                  >
                    <div>
                      <strong>{version.name}</strong>
                      <small>
                        {formatViDate(version.validFrom)} → {version.validTo ? formatViDate(version.validTo) : "Hiện hành"}
                      </small>
                    </div>
                    {current && <span className="gis-badge">Đang xem</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
