"use client";

import { Check, Copy, Crosshair, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AdminUnitDetail } from "@/features/admin-units/admin-unit-detail";
import { CustomLayerDetail } from "@/features/custom-layers/custom-layer-detail";
import { DemographicsDetail } from "@/features/demographics/demographics-detail";
import { H3Detail } from "@/features/h3/h3-detail";
import { layerColors } from "@/features/layers/catalog";
import { featureBoundsTuple, featureName } from "@/features/layers/geojson";
import { PoiDetail } from "@/features/poi/poi-detail";
import { useMapStore } from "@/stores/map-store";
import { adminFocusMaxZoom, type FeatureDetailProps } from "../types/workspace-contracts";

const geometryLabels: Record<string, string> = {
  Point: "Điểm",
  MultiPoint: "Tập điểm",
  Polygon: "Vùng",
  MultiPolygon: "Tập vùng",
  LineString: "Đường",
  MultiLineString: "Tập đường",
  GeometryCollection: "Tập hình học",
};

export function DetailDrawer(props: FeatureDetailProps) {
  const { selection, layer, onClose } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  const focusPoint = useMapStore((state) => state.focusPoint);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [selection.layerId, selection.feature.id]);

  function focusSelection() {
    const geomType = selection.feature.geometry?.type;
    if (geomType && geomType !== "Point") {
      const bounds = featureBoundsTuple(selection.feature);
      if (bounds) {
        const rawLevel = selection.feature.properties?.level;
        const maxZoom =
          layer?.kind === "admin" || layer?.kind === "demographics"
            ? adminFocusMaxZoom(typeof rawLevel === "string" ? rawLevel : undefined)
            : 13;
        focusBounds(bounds, { maxZoom });
        return;
      }
    }
    focusPoint(selection.at, 14);
  }

  function copyCoordinates() {
    const text = `${selection.at[1].toFixed(5)}, ${selection.at[0].toFixed(5)}`;
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  }

  const layerColor = layer ? layerColors[layer.kind] : "var(--gis-accent)";
  const geometryType = selection.feature.geometry?.type;

  return (
    <section className="gis-glass-card gis-detail-card" aria-labelledby="detail-heading">
      <div className="gis-section-heading gis-card-heading">
        <span className="gis-detail-dot" style={{ backgroundColor: layerColor }} aria-hidden="true" />
        <h2 id="detail-heading" tabIndex={-1} ref={heading}>
          {layer?.name ?? "Chi tiết đối tượng"}
        </h2>
        <button
          type="button"
          className="gis-icon gis-neutral-button"
          title="Đóng chi tiết"
          aria-label="Đóng chi tiết"
          onClick={onClose}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="gis-detail-content">
        <div className="gis-detail-hero">
          <h3>{featureName(selection.feature)}</h3>
          <div className="gis-coord-bar">
            <span className="gis-coordinate">
              {selection.at[1].toFixed(5)}° N, {selection.at[0].toFixed(5)}° E
            </span>
            {geometryType && (
              <span className="gis-geom-tag">{geometryLabels[geometryType] ?? geometryType}</span>
            )}
            <button
              type="button"
              className="gis-copy-btn"
              title="Sao chép tọa độ"
              aria-label="Sao chép tọa độ"
              onClick={copyCoordinates}
            >
              {copied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
              <span>{copied ? "Đã chép" : "Tọa độ"}</span>
            </button>
          </div>

          <button type="button" className="gis-neutral-button gis-focus-feature" onClick={focusSelection}>
            <Crosshair size={14} aria-hidden="true" /> Phóng tới vị trí
          </button>
        </div>

        {layer?.kind === "admin" ? (
          <AdminUnitDetail {...props} />
        ) : layer?.kind === "demographics" ? (
          <DemographicsDetail {...props} />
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
