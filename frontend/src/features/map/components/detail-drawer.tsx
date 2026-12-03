"use client";

import { Crosshair, Layers3, MapPin, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { AdminUnitDetail } from "@/features/admin-units/admin-unit-detail";
import { CustomLayerDetail } from "@/features/custom-layers/custom-layer-detail";
import { DemographicsDetail } from "@/features/demographics/demographics-detail";
import { H3Detail } from "@/features/h3/h3-detail";
import { featureBoundsTuple, featureName } from "@/features/layers/geojson";
import { PoiDetail } from "@/features/poi/poi-detail";
import { useMapStore } from "@/stores/map-store";
import type { FeatureDetailProps } from "../types/workspace-contracts";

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

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [selection.layerId, selection.feature.id]);

  function focusSelection() {
    const geomType = selection.feature.geometry?.type;
    if (geomType && geomType !== "Point") {
      const bounds = featureBoundsTuple(selection.feature);
      if (bounds) {
        focusBounds(bounds, { maxZoom: 13 });
        return;
      }
    }
    focusPoint(selection.at, 14);
  }

  return (
    <aside className="gis-detail-drawer" aria-labelledby="detail-heading">
      <div className="gis-section-heading gis-side-heading">
        <MapPin size={18} aria-hidden="true" />
        <h2 id="detail-heading" tabIndex={-1} ref={heading}>
          Chi tiết đối tượng
        </h2>
        <button type="button" className="gis-icon" title="Đóng chi tiết" aria-label="Đóng chi tiết" onClick={onClose}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>

      <div className="gis-detail-content">
        {layer && (
          <p className="gis-detail-layer">
            <Layers3 size={14} aria-hidden="true" />
            {layer.name}
          </p>
        )}
        <h3>{featureName(selection.feature)}</h3>
        <p className="gis-coordinate">
          {selection.at[1].toFixed(5)}° N · {selection.at[0].toFixed(5)}° E
          {selection.feature.geometry?.type ? ` · ${geometryLabels[selection.feature.geometry.type] ?? selection.feature.geometry.type}` : ""}
        </p>

        <button type="button" className="gis-neutral-button gis-focus-feature" onClick={focusSelection}>
          <Crosshair size={16} aria-hidden="true" /> Đưa vào khung nhìn
        </button>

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
    </aside>
  );
}
