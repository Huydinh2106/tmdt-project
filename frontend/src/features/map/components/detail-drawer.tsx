"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdminBoundaryIcon,
  BufferZoneIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  FocusIcon,
  HistoryIcon,
  PoiMarkerIcon,
  WebgisAiIcon,
} from "@/components/icons";
import { AdminUnitDetail } from "@/features/admin-units/admin-unit-detail";
import {
  adminUnitDetailQueryKey,
  buildAdminSelection,
  getAdminUnitDetail,
  selectedAdminUnitFromFeature,
} from "@/features/admin-units/repository";
import {
  computeBufferBounds,
  DEFAULT_SINGLE_BUFFER_RADIUS,
  maxZoomForBufferRadius,
} from "@/features/buffer/types";
import { CustomLayerDetail } from "@/features/custom-layers/custom-layer-detail";
import { useFilterStore } from "@/stores/filter-store";
import { metrics, wardPeriod } from "@/features/demographics/map-metrics";
import { DemographicsDetail } from "@/features/demographics/demographics-detail";
import { TransportDetail } from "@/features/transport/transport-detail";
import { EnterpriseDetail } from "@/features/enterprises/enterprise-detail";
import { H3Detail } from "@/features/h3/h3-detail";
import { layerColorOf } from "@/features/layers/catalog";
import { featureBoundsTuple, featureName } from "@/features/layers/geojson";
import { PoiDetail } from "@/features/poi/poi-detail";
import { useMapStore } from "@/stores/map-store";
import {
  adminFocusMaxZoom,
  adminLevelLabel,
  formatViDate,
  type FeatureDetailProps,
} from "../types/workspace-contracts";

const geometryLabels: Record<string, string> = {
  Point: "Điểm",
  MultiPoint: "Tập điểm",
  Polygon: "Vùng",
  MultiPolygon: "Vùng",
  LineString: "Đường",
  MultiLineString: "Tuyến đường",
  GeometryCollection: "Tập hình học",
};

export function DetailDrawer(props: FeatureDetailProps) {
  const { selection, layer, selectedAdminUnit, onSelectAdminUnit, onNavigateTab, onClose } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  const focusPoint = useMapStore((state) => state.focusPoint);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const setSelection = useMapStore((state) => state.setSelection);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const setProvinceDrilldownActive = useMapStore((state) => state.setProvinceDrilldownActive);
  const setBufferZone = useMapStore((state) => state.setBufferZone);
  const setBufferPickMode = useMapStore((state) => state.setBufferPickMode);
  const setAiPendingPrompt = useMapStore((state) => state.setAiPendingPrompt);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [selection.layerId, selection.feature.id]);

  const isAdminLike = layer?.kind === "admin" || layer?.kind === "demographics";
  const parsedAdminUnit = useMemo(() => {
    if (!isAdminLike) return null;
    const fromFeature = selectedAdminUnitFromFeature(selection.feature);
    if (fromFeature && selectedAdminUnit && selectedAdminUnit.id === fromFeature.id) {
      return {
        ...fromFeature,
        regionName: fromFeature.regionName ?? selectedAdminUnit.regionName,
        parentName: fromFeature.parentName ?? selectedAdminUnit.parentName,
        bounds: fromFeature.bounds ?? selectedAdminUnit.bounds,
        geometry: fromFeature.geometry ?? selectedAdminUnit.geometry,
      };
    }
    return fromFeature ?? selectedAdminUnit;
  }, [isAdminLike, selectedAdminUnit, selection.feature]);

  const hydratedAdminQuery = useQuery({
    queryKey: adminUnitDetailQueryKey(props.userId, parsedAdminUnit?.id ?? null),
    queryFn: ({ signal }) => getAdminUnitDetail(parsedAdminUnit!.id, signal),
    enabled: Boolean(props.userId && props.configured && isAdminLike && parsedAdminUnit?.id),
  });

  const activeAdminUnit = hydratedAdminQuery.data ?? parsedAdminUnit;
  const isPinnedAdmin = Boolean(activeAdminUnit && selectedAdminUnit?.id === activeAdminUnit.id);

  const canonicalCenter = useMemo<[number, number]>(() => {
    const geomType = selection.feature.geometry?.type;
    if (geomType && geomType !== "Point") {
      const bounds = activeAdminUnit?.bounds ?? featureBoundsTuple(selection.feature);
      if (bounds) {
        return [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2];
      }
    }
    return selection.at;
  }, [activeAdminUnit?.bounds, selection.at, selection.feature]);

  function focusSelection() {
    const geomType = selection.feature.geometry?.type;
    if (geomType && geomType !== "Point") {
      const bounds = activeAdminUnit?.bounds ?? featureBoundsTuple(selection.feature);
      if (bounds) {
        const rawLevel = activeAdminUnit?.level ?? selection.feature.properties?.level;
        const maxZoom = isAdminLike
          ? adminFocusMaxZoom(typeof rawLevel === "string" ? rawLevel : undefined)
          : 13;
        if (isAdminLike) setProvinceDrilldownActive(true);
        focusBounds(bounds, { maxZoom });
        return;
      }
    }
    focusPoint(canonicalCenter, 14);
  }

  function copyCoordinates() {
    const text = `${canonicalCenter[1].toFixed(5)}, ${canonicalCenter[0].toFixed(5)}`;
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  }

  function askAiAboutSelection() {
    const name = featureName(selection.feature);
    const lat = canonicalCenter[1].toFixed(5);
    const lng = canonicalCenter[0].toFixed(5);
    let prompt: string;
    if (layer?.kind === "demographics" && activeAdminUnit) {
      onSelectAdminUnit(activeAdminUnit);
      const { metric, periodStart } = useFilterStore.getState().demographics;
      prompt = `Phân tích ${metrics[metric].label.toLowerCase()} tại ${activeAdminUnit.name} năm ${wardPeriod(periodStart).slice(0, 4)} và so sánh với các phường, xã Hà Nội.`;
    } else if (layer?.kind === "admin") {
      if (activeAdminUnit) onSelectAdminUnit(activeAdminUnit);
      prompt = `Tóm tắt thị trường, dân số, thu nhập và cơ cấu điểm quan tâm (POI) của ${name}`;
    } else if (layer?.kind === "transport") {
      prompt = `Phân tích khả năng tiếp cận quanh ${name} (${lng}, ${lat}). Tìm các điểm giao thông trong 500 m và phân tích riêng các nhóm địa điểm kinh doanh quanh đây.`;
    } else if (layer?.kind === "poi") {
      prompt = `Phân tích bán kính 2 km quanh ${name} (tọa độ ${lng}, ${lat})`;
    } else if (layer?.kind === "h3") {
      const h3Index =
        typeof selection.feature.properties?.h3Index === "string" ? selection.feature.properties.h3Index : "";
      prompt = `Phân tích mật độ thị trường và bán kính 2 km quanh ${name}${h3Index ? ` (mã ${h3Index})` : ""} tại tọa độ ${lng}, ${lat}`;
    } else {
      prompt = `Phân tích bán kính 2 km quanh vị trí ${name} (tọa độ ${lng}, ${lat})`;
    }
    setAiPendingPrompt(prompt);
    onNavigateTab("ai");
  }

  function openAdminBoundaryView() {
    if (!activeAdminUnit) return;
    setLayerSetting("dia-gioi", { visible: true });
    onSelectAdminUnit(activeAdminUnit);
    setSelection(buildAdminSelection(activeAdminUnit, canonicalCenter));
  }

  function filterPoiInAdminUnit() {
    if (!activeAdminUnit) return;
    onSelectAdminUnit(activeAdminUnit);
    onNavigateTab("poi");
  }

  function pinAdminScope() {
    if (!activeAdminUnit) return;
    onSelectAdminUnit(activeAdminUnit);
    setProvinceDrilldownActive(true);
    if (activeAdminUnit.bounds) {
      focusBounds(activeAdminUnit.bounds, { maxZoom: adminFocusMaxZoom(activeAdminUnit.level) });
    }
  }

  function openBufferSurveyAroundSelection() {
    const existing = useMapStore.getState().bufferZone;
    const keepMulti = existing?.radiiMeters && existing.radiiMeters.length >= 2 ? existing.radiiMeters : undefined;
    const samePoint =
      existing &&
      Math.abs(existing.lng - canonicalCenter[0]) < 1e-5 &&
      Math.abs(existing.lat - canonicalCenter[1]) < 1e-5;
    const radiusMeters = keepMulti
      ? Math.max(...keepMulti)
      : samePoint
        ? existing.radiusMeters
        : DEFAULT_SINGLE_BUFFER_RADIUS;

    setBufferPickMode(false);
    setBufferZone({
      lng: Number(canonicalCenter[0].toFixed(6)),
      lat: Number(canonicalCenter[1].toFixed(6)),
      radiusMeters,
      ...(keepMulti ? { radiiMeters: keepMulti } : {}),
      label: featureName(selection.feature),
    });
    focusBounds(computeBufferBounds(canonicalCenter[0], canonicalCenter[1], radiusMeters), {
      maxZoom: maxZoomForBufferRadius(radiusMeters),
    });
    onNavigateTab("buffer");
  }

  const layerColor = layer ? layerColorOf(layer) : "var(--gis-accent)";
  const geometryType = selection.feature.geometry?.type;
  const poiCategory =
    layer?.kind === "poi" && typeof selection.feature.properties?.category === "string"
      ? selection.feature.properties.category
      : null;

  const eyebrowText = isAdminLike && activeAdminUnit
    ? `${adminLevelLabel(activeAdminUnit.level)}${activeAdminUnit.code ? ` · Mã ${activeAdminUnit.code}` : ""}`
    : poiCategory
      ? `Điểm quan tâm · ${poiCategory}`
      : layer?.name ?? "Chi tiết đối tượng";

  const coordDisplay = `${canonicalCenter[1].toFixed(5)}° N, ${canonicalCenter[0].toFixed(5)}° E`;
  const hasSecondaryAdminActions = Boolean(isAdminLike && activeAdminUnit);
  const canSurveyBuffer = Boolean(props.userId && !isAdminLike);
  const splitHeroCtas = hasSecondaryAdminActions || canSurveyBuffer;

  return (
    <section className="gis-glass-card gis-detail-card" aria-labelledby="detail-heading">
      <div className="gis-detail-content">
        <div className="gis-detail-hero-card">
          <div className="gis-detail-eyebrow">
            <div className="gis-detail-eyebrow-label" title={eyebrowText}>
              <span className="gis-detail-dot" style={{ backgroundColor: layerColor }} aria-hidden="true" />
              <span>{eyebrowText}</span>
            </div>

            <div className="gis-detail-eyebrow-tools">
              <button
                type="button"
                className="gis-icon gis-neutral-button"
                title="Phóng tới vị trí trên bản đồ"
                aria-label="Phóng tới vị trí trên bản đồ"
                onClick={focusSelection}
              >
                <FocusIcon size={14} />
              </button>
              <button
                type="button"
                className="gis-icon gis-neutral-button"
                data-copied={copied || undefined}
                title={copied ? "Đã sao chép tọa độ" : `Sao chép tọa độ (${coordDisplay})`}
                aria-label={copied ? "Đã sao chép tọa độ" : "Sao chép tọa độ"}
                onClick={copyCoordinates}
              >
                {copied ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              </button>
              <button
                type="button"
                className="gis-icon gis-neutral-button"
                title="Đóng chi tiết"
                aria-label="Đóng chi tiết"
                onClick={onClose}
              >
                <CloseIcon size={15} />
              </button>
            </div>
          </div>

          <h2 id="detail-heading" className="gis-detail-title" tabIndex={-1} ref={heading}>
            {featureName(selection.feature)}
          </h2>

          {isAdminLike && activeAdminUnit ? (
            <div className="gis-detail-chips">
              {activeAdminUnit.parentName && (
                <span className="gis-meta-chip">{activeAdminUnit.parentName}</span>
              )}
              {activeAdminUnit.regionName && (
                <span className="gis-meta-chip">{activeAdminUnit.regionName}</span>
              )}
              {activeAdminUnit.validFrom && (
                <span className="gis-meta-chip" data-tone={activeAdminUnit.validTo ? "historical" : "active"}>
                  {activeAdminUnit.validTo
                    ? `${formatViDate(activeAdminUnit.validFrom)} → ${formatViDate(activeAdminUnit.validTo)}`
                    : `Hiện hành · từ ${formatViDate(activeAdminUnit.validFrom)}`}
                </span>
              )}
            </div>
          ) : (
            <div className="gis-coord-bar">
              <span className="gis-coordinate">{coordDisplay}</span>
              {layer?.kind === "custom" && geometryType && (
                <span className="gis-geom-tag">{geometryLabels[geometryType] ?? geometryType}</span>
              )}
            </div>
          )}

          <div className="gis-detail-cta-row" data-split={splitHeroCtas || undefined}>
            {props.userId ? (
              <button type="button" className="gis-ask-ai-primary" onClick={askAiAboutSelection}>
                <WebgisAiIcon size={14} tone="mono" />
                <span>{splitHeroCtas ? "Phân tích với AI" : "Phân tích bằng WebGIS AI"}</span>
              </button>
            ) : (
              <button type="button" className="gis-neutral-button gis-focus-feature" onClick={focusSelection}>
                <FocusIcon size={14} />
                <span>Phóng tới vị trí</span>
              </button>
            )}

            {canSurveyBuffer && (
              <button
                type="button"
                className="gis-neutral-button gis-hero-secondary-btn"
                title="Phân tích bán kính 500 m – 5 km, ước lượng dân số & thu nhập quanh điểm này"
                onClick={openBufferSurveyAroundSelection}
              >
                <BufferZoneIcon size={14} />
                <span>Khảo sát bán kính</span>
              </button>
            )}

            {layer?.kind === "admin" && activeAdminUnit && (
              <>
                {!isPinnedAdmin && (
                  <button type="button" className="gis-neutral-button gis-hero-secondary-btn" onClick={pinAdminScope}>
                    <AdminBoundaryIcon size={14} />
                    <span>Chọn phạm vi</span>
                  </button>
                )}
                <button
                  type="button"
                  className="gis-neutral-button gis-hero-secondary-btn"
                  onClick={filterPoiInAdminUnit}
                >
                  <PoiMarkerIcon size={14} />
                  <span>Lọc POI</span>
                </button>
              </>
            )}

            {layer?.kind === "demographics" && activeAdminUnit && (
              <>
                <button
                  type="button"
                  className="gis-neutral-button gis-hero-secondary-btn"
                  onClick={openAdminBoundaryView}
                >
                  <HistoryIcon size={14} />
                  <span>Địa giới</span>
                </button>
                <button
                  type="button"
                  className="gis-neutral-button gis-hero-secondary-btn"
                  onClick={filterPoiInAdminUnit}
                >
                  <PoiMarkerIcon size={14} />
                  <span>Lọc POI</span>
                </button>
              </>
            )}
          </div>
        </div>

        {layer?.kind === "admin" ? (
          <AdminUnitDetail {...props} />
        ) : layer?.kind === "demographics" ? (
          <DemographicsDetail {...props} />
        ) : layer?.kind === "transport" ? (
          <TransportDetail feature={selection.feature} />
        ) : layer?.kind === "enterprise" ? (
          <EnterpriseDetail feature={selection.feature} />
        ) : layer?.kind === "poi" ? (
          <PoiDetail {...props} />
        ) : layer?.kind === "h3" ? (
          <H3Detail {...props} />
        ) : (
          <CustomLayerDetail {...props} />
        )}
      </div>
    </section>
  );
}
