"use client";

import { CheckIcon } from "@/components/icons";
import { useMapStore } from "@/stores/map-store";
import type { MapBasemapMode } from "../types/map-provider";

type BasemapOption = {
  id: MapBasemapMode;
  label: string;
};

const BASEMAP_OPTIONS: BasemapOption[] = [
  { id: "vector", label: "Bản đồ" },
  { id: "hybrid", label: "Vệ tinh + Nhãn" },
  { id: "satellite", label: "Vệ tinh" },
];

export function BasemapSwitcher() {
  const basemapMode = useMapStore((state) => state.basemapMode);
  const setBasemapMode = useMapStore((state) => state.setBasemapMode);

  return (
    <div className="gis-basemap-section">
      <div className="gis-basemap-heading">Nền bản đồ</div>
      <div className="gis-basemap-grid" role="radiogroup" aria-label="Nền bản đồ">
        {BASEMAP_OPTIONS.map((option) => {
          const selected = option.id === basemapMode;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              className="gis-basemap-card"
              data-selected={selected}
              onClick={() => setBasemapMode(option.id)}
            >
              <span className="gis-basemap-thumb" data-mode={option.id} aria-hidden="true">
                {selected && (
                  <span className="gis-basemap-check">
                    <CheckIcon size={11} />
                  </span>
                )}
              </span>
              <span className="gis-basemap-label">{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
