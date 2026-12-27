"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BufferZoneIcon, CircleDashedIcon } from "@/components/icons";
import { featureName } from "@/features/layers/geojson";
import type { LngLatBoundsTuple } from "@/features/map/types/map-provider";
import type { FeatureDetailProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { useMapStore } from "@/stores/map-store";
import styles from "./poi.module.css";
import { getPoiDetail } from "./repository";
import { poiCategoryColor } from "./types";

const number = new Intl.NumberFormat("vi-VN");
const dateFormat = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
const RADIUS_OPTIONS = [250, 500, 1000] as const;

function propString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

const dayLabels: Record<string, string> = {
  Mo: "T2", Tu: "T3", We: "T4", Th: "T5", Fr: "T6", Sa: "T7", Su: "CN", PH: "Ngày lễ", off: "nghỉ",
};

function formatHours(hours: string): string {
  if (hours === "24/7") return "Cả ngày, mọi ngày";
  return hours.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, (day) => dayLabels[day]);
}

function formatRadius(meters: number): string {
  return meters >= 1000 ? `${number.format(meters / 1000)} km` : `${number.format(meters)} m`;
}

function radiusBounds(lng: number, lat: number, radiusMeters: number): LngLatBoundsTuple {
  const padded = radiusMeters * 1.25;
  const latDelta = padded / 111_320;
  const lngDelta = padded / (111_320 * Math.max(0.15, Math.cos((lat * Math.PI) / 180)));
  return [lng - lngDelta, lat - latDelta, lng + lngDelta, lat + latDelta];
}

export function PoiDetail({ selection, userId, onNavigateTab }: FeatureDetailProps) {
  const props = selection.feature.properties ?? {};
  const id = typeof selection.feature.id === "string" ? selection.feature.id : null;
  const [radiusM, setRadiusM] = useState<number>(500);

  const bufferZone = useMapStore((state) => state.bufferZone);
  const setBufferZone = useMapStore((state) => state.setBufferZone);
  const setBufferPickMode = useMapStore((state) => state.setBufferPickMode);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const activeCategory = useFilterStore((state) => state.poi.category);
  const setPoiFilter = useFilterStore((state) => state.setPoiFilter);

  const detailQuery = useQuery({
    queryKey: ["poi-detail", userId, id, radiusM],
    queryFn: ({ signal }) => getPoiDetail(id ?? "", signal, radiusM),
    enabled: Boolean(userId && id),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });

  const detail = detailQuery.data?.id === id ? detailQuery.data : null;
  const category = detail?.category ?? propString(props.category);
  const ward = detail?.adminUnitName ?? propString(props.adminUnitName);
  const address =
    detail?.address ??
    ([detail?.housenumber, detail?.street].filter(Boolean).join(" ") || null);
  const updatedAt = detail?.updatedAt ? new Date(detail.updatedAt) : null;
  const coords = detail?.coordinates ?? selection.at;
  const venueLabel = detail?.name ?? featureName(selection.feature);

  const isBufferOnThisPoi = Boolean(
    bufferZone &&
      Math.abs(bufferZone.lng - coords[0]) < 1e-5 &&
      Math.abs(bufferZone.lat - coords[1]) < 1e-5,
  );
  const isExactRingVisible = isBufferOnThisPoi && Math.round(bufferZone?.radiusMeters ?? 0) === radiusM;
  const isFilteringSameCategory = Boolean(category && activeCategory === category);

  function applyRingOnMap(nextRadius: number) {
    setLayerSetting("poi", { visible: true });
    setBufferZone({
      lng: coords[0],
      lat: coords[1],
      radiusMeters: nextRadius,
      label: venueLabel,
    });
    const maxZoom = nextRadius <= 300 ? 16.4 : nextRadius <= 600 ? 15.5 : 14.7;
    focusBounds(radiusBounds(coords[0], coords[1], nextRadius), { maxZoom });
  }

  function handleSelectRadius(nextRadius: number) {
    setRadiusM(nextRadius);
    if (isBufferOnThisPoi) {
      applyRingOnMap(nextRadius);
    }
  }

  function handleToggleRing() {
    if (isExactRingVisible) {
      setBufferZone(null);
      return;
    }
    applyRingOnMap(radiusM);
  }

  return (
    <div className="gis-detail-domain">
      <dl className="gis-attributes">
        <div>
          <dt>Nhóm</dt>
          <dd>
            {category ? (
              <span className={styles.categoryBadge}>
                <i
                  className={styles.categoryDot}
                  style={{ backgroundColor: poiCategoryColor(category) }}
                  aria-hidden="true"
                />
                {category}
              </span>
            ) : (
              "—"
            )}
          </dd>
        </div>
        {detail?.brand && detail.brand !== detail.name && (
          <div>
            <dt>Thương hiệu / đơn vị</dt>
            <dd>{detail.brand}</dd>
          </div>
        )}
        {detail?.openingHours && (
          <div>
            <dt>Giờ mở cửa</dt>
            <dd>{formatHours(detail.openingHours)}</dd>
          </div>
        )}
        <div>
          <dt>Địa chỉ</dt>
          <dd>{detailQuery.isPending && userId && id ? "Đang tải…" : address ?? "Chưa có địa chỉ"}</dd>
        </div>
        <div>
          <dt>Địa bàn</dt>
          <dd>
            {ward ?? "Chưa gắn địa bàn"}
            {detail?.parentName ? `, ${detail.parentName}` : ""}
          </dd>
        </div>
        {updatedAt && !Number.isNaN(updatedAt.getTime()) && (
          <div>
            <dt>Cập nhật</dt>
            <dd>{dateFormat.format(updatedAt)}</dd>
          </div>
        )}
      </dl>

      {detailQuery.isError ? (
        <div role="alert" className="gis-layer-alert">
          <span>Không tải được thông tin chi tiết.</span>
          <button type="button" className="gis-text-button" onClick={() => void detailQuery.refetch()}>
            Thử lại
          </button>
        </div>
      ) : detail ? (
        <section className={styles.nearbySection} aria-label={`Mật độ cạnh tranh xung quanh trong ${formatRadius(radiusM)}`}>
          <div className={styles.nearbyHeader}>
            <span>Mật độ xung quanh</span>
            <div className={styles.radiusPills} role="group" aria-label="Bán kính khảo sát xung quanh">
              {RADIUS_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={radiusM === option}
                  onClick={() => handleSelectRadius(option)}
                >
                  {formatRadius(option)}
                </button>
              ))}
            </div>
          </div>

          <dl className={`gis-kpis ${styles.nearby}`}>
            <div className="gis-kpi">
              <dt>
                <span>Trong {formatRadius(detail.radiusM)}</span>
              </dt>
              <dd>{number.format(detail.nearbyTotal)}</dd>
            </div>
            <div className="gis-kpi">
              <dt>
                <span>Cùng nhóm</span>
              </dt>
              <dd>{number.format(detail.nearbySameCategory)}</dd>
            </div>
          </dl>

          <div className={styles.nearbyActions}>
            <button
              type="button"
              className="gis-neutral-button gis-compact-button"
              aria-pressed={isExactRingVisible}
              onClick={handleToggleRing}
            >
              <CircleDashedIcon size={14} />
              {isExactRingVisible ? "Ẩn vòng trên bản đồ" : `Khoanh vòng ${formatRadius(radiusM)}`}
            </button>
            {category && (
              <button
                type="button"
                className="gis-neutral-button gis-compact-button"
                aria-pressed={isFilteringSameCategory}
                onClick={() => {
                  setLayerSetting("poi", { visible: true });
                  setPoiFilter({ category: isFilteringSameCategory ? "" : category });
                }}
              >
                {isFilteringSameCategory ? "Hiện mọi nhóm" : "Lọc cùng nhóm"}
              </button>
            )}
          </div>

          <button
            type="button"
            className="gis-contextual-ai-btn"
            style={{ marginTop: "0.42rem" }}
            onClick={() => {
              const surveyRadius = radiusM >= 500 ? radiusM : 500;
              setBufferPickMode(false);
              applyRingOnMap(surveyRadius);
              onNavigateTab("buffer");
            }}
          >
            <BufferZoneIcon size={15} />
            <span>Phân tích bán kính &amp; dân cư quanh điểm này</span>
          </button>
        </section>
      ) : detailQuery.isPending && userId && id ? (
        <div role="status" aria-label="Đang tải địa điểm xung quanh" className="gis-kpis">
          <div className="gis-skeleton gis-skeleton-kpi" />
          <div className="gis-skeleton gis-skeleton-kpi" />
        </div>
      ) : null}
    </div>
  );
}
