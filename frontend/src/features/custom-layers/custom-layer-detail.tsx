"use client";

import { BufferZoneIcon } from "@/components/icons";
import {
  computeBufferBounds,
  DEFAULT_SINGLE_BUFFER_RADIUS,
  maxZoomForBufferRadius,
} from "@/features/buffer/types";
import { featureBoundsTuple, featureName } from "@/features/layers/geojson";
import type { FeatureDetailProps } from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";

function safeText(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value && typeof value === "object") return JSON.stringify(value);
  return "—";
}

export function CustomLayerDetail({ selection, userId, onNavigateTab }: FeatureDetailProps) {
  const setBufferZone = useMapStore((state) => state.setBufferZone);
  const setBufferPickMode = useMapStore((state) => state.setBufferPickMode);
  const focusBounds = useMapStore((state) => state.focusBounds);

  const entries = Object.entries(selection.feature.properties ?? {}).filter(
    ([key, value]) => key !== "name" && key !== "_layerId" && value !== null && value !== "",
  );

  function handleAnalyzeRadiusAroundFeature() {
    const geomType = selection.feature.geometry?.type;
    let center: [number, number] = selection.at;
    if (geomType && geomType !== "Point") {
      const bounds = featureBoundsTuple(selection.feature);
      if (bounds) {
        center = [(bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2];
      }
    }
    const existing = useMapStore.getState().bufferZone;
    const keepMulti = existing?.radiiMeters && existing.radiiMeters.length >= 2 ? existing.radiiMeters : undefined;
    const radiusMeters = keepMulti ? Math.max(...keepMulti) : DEFAULT_SINGLE_BUFFER_RADIUS;

    setBufferPickMode(false);
    setBufferZone({
      lng: Number(center[0].toFixed(6)),
      lat: Number(center[1].toFixed(6)),
      radiusMeters,
      ...(keepMulti ? { radiiMeters: keepMulti } : {}),
      label: featureName(selection.feature),
    });
    focusBounds(computeBufferBounds(center[0], center[1], radiusMeters), {
      maxZoom: maxZoomForBufferRadius(radiusMeters),
    });
    onNavigateTab("buffer");
  }

  return (
    <div className="gis-detail-domain" style={{ display: "grid", gap: "0.56rem" }}>
      {entries.length === 0 ? (
        <p className="gis-small-note" style={{ margin: 0 }}>
          Đối tượng trong lớp cá nhân này không có thuộc tính bổ sung.
        </p>
      ) : (
        <dl className="gis-attributes">
          {entries.map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{safeText(value)}</dd>
            </div>
          ))}
        </dl>
      )}

      {userId && (
        <button
          type="button"
          className="gis-contextual-ai-btn"
          onClick={handleAnalyzeRadiusAroundFeature}
        >
          <BufferZoneIcon size={15} />
          <span>Phân tích bán kính quanh điểm này</span>
        </button>
      )}
    </div>
  );
}
