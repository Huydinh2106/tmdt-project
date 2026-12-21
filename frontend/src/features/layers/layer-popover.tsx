"use client";

import { useEffect, useId, useRef } from "react";
import { CloseIcon, CustomLayerIcon, LayersIcon, RoadIcon } from "@/components/icons";
import { BasemapSwitcher } from "@/features/map/components/basemap-switcher";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { roadLayerSlug, type LayerDefinition } from "./catalog";
import { LayerPanel, type LayerStatus } from "./layer-panel";

type LayerPopoverProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  layers: LayerDefinition[];
  statuses: ReadonlyMap<string, LayerStatus>;
  pending: boolean;
  error: boolean;
  retry: () => void;
  configured: boolean;
  authenticated: boolean;
  onOpenCustomLayers: () => void;
};

export function LayerPopover({
  open,
  onOpenChange,
  layers,
  statuses,
  pending,
  error,
  retry,
  configured,
  authenticated,
  onOpenCustomLayers,
}: LayerPopoverProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const headingId = useId();
  const layerSettings = useMapStore((state) => state.layerSettings);
  const roadsVisible = layerSettings[roadLayerSlug]?.visible ?? false;
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);

  const totalCount = layers.length + 1;
  const visibleCount = Number(roadsVisible) + layers.filter(({ slug, kind }) =>
    (authenticated || kind === "enterprise") && (layerSettings[slug] ?? defaultLayerSetting(slug)).visible,
  ).length;

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onOpenChange(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onOpenChange, open]);

  const triggerLabel = `Lớp bản đồ (${visibleCount}/${totalCount} đang bật)`;

  function handleClose() {
    onOpenChange(false);
    triggerRef.current?.focus();
  }

  function askAboutRoads() {
    const state = useMapStore.getState();
    const area = state.selectedAdminUnit?.name ?? "Hà Nội";
    onOpenChange(false);
    state.setLeftPanelOpen(true);
    state.setLeftTab("ai");
    state.setAiPendingPrompt(`Phân tích chiều dài từng nhóm đường giao thông tại ${area}.`);
  }

  return (
    <div className="gis-layers-tool" data-open={open} ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="gis-icon gis-map-glass gis-layers-trigger"
        data-open={open}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={triggerLabel}
        title={triggerLabel}
        onClick={() => onOpenChange(!open)}
      >
        <LayersIcon size={18} />
        {visibleCount > 0 && (
          <span className="gis-layers-badge" aria-hidden="true">
            {visibleCount}
          </span>
        )}
      </button>

      {open && (
        <section
          id={popoverId}
          className="gis-glass-card gis-layers-popover"
          aria-labelledby={headingId}
        >
          <div className="gis-section-heading gis-card-heading">
            <LayersIcon size={16} />
            <h2 id={headingId}>Lớp bản đồ</h2>
            <span className="gis-counter" aria-label={`${visibleCount} trên ${totalCount} lớp đang bật`}>
              {visibleCount}/{totalCount}
            </span>
            {authenticated && (
              <button
                type="button"
                className="gis-icon gis-neutral-button"
                title="Quản lý lớp cá nhân"
                aria-label="Quản lý lớp cá nhân"
                onClick={() => {
                  onOpenChange(false);
                  onOpenCustomLayers();
                }}
              >
                <CustomLayerIcon size={15} />
              </button>
            )}
            <button
              type="button"
              className="gis-icon gis-neutral-button"
              title="Đóng bảng lớp"
              aria-label="Đóng bảng lớp"
              onClick={handleClose}
            >
              <CloseIcon size={15} />
            </button>
          </div>

          <div className="gis-layers-popover-scroll">
            <BasemapSwitcher />
            <div className="gis-roads">
              <button
                type="button"
                role="switch"
                aria-checked={roadsVisible}
                className="gis-layer-row"
                onClick={() => setLayerSetting(roadLayerSlug, { visible: !roadsVisible })}
              >
                <span className="gis-layer-icon"><RoadIcon size={17} /></span>
                <span className="gis-layer-title">Đường giao thông Hà Nội</span>
                <span className="gis-switch" aria-hidden="true"><span /></span>
              </button>
              {roadsVisible && (
                <>
                  <div className="gis-roads-key">
                    <span>Trục chính</span><span>Liên khu vực</span><span>Nội bộ</span>
                  </div>
                  <p className="gis-layer-desc-inline">Phóng to để xem các đường nhỏ.</p>
                  {authenticated && (
                    <button type="button" className="gis-text-button" onClick={askAboutRoads}>
                      Hỏi WebGIS AI về mạng đường
                    </button>
                  )}
                </>
              )}
            </div>
            <LayerPanel
              layers={layers}
              statuses={statuses}
              pending={pending}
              error={error}
              retry={retry}
              configured={configured}
              authenticated={authenticated}
            />
          </div>

          {!configured && (
            <div className="gis-sidebar-notice" role="status">
              Các lớp phân tích chưa kết nối.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
