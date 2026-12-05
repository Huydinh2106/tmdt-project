"use client";

import { useEffect, useId, useRef } from "react";
import { CloseIcon, CustomLayerIcon, LayersIcon } from "@/components/icons";
import { BasemapSwitcher } from "@/features/map/components/basemap-switcher";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import type { LayerDefinition } from "./catalog";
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

  const visibleCount = authenticated
    ? layers.filter(({ slug }) => (layerSettings[slug] ?? defaultLayerSetting(slug)).visible).length
    : 0;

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

  const triggerLabel =
    authenticated && layers.length > 0
      ? `Lớp bản đồ (${visibleCount}/${layers.length} đang bật)`
      : "Lớp bản đồ";

  function handleClose() {
    onOpenChange(false);
    triggerRef.current?.focus();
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
        {authenticated && !pending && visibleCount > 0 && (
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
            <span
              className="gis-counter"
              aria-label={
                authenticated
                  ? `${visibleCount} trên ${layers.length} lớp đang bật`
                  : `${layers.length} lớp dữ liệu`
              }
            >
              {authenticated ? `${visibleCount}/${layers.length}` : `${layers.length} lớp`}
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
            <LayerPanel
              layers={layers}
              statuses={statuses}
              pending={pending}
              error={error}
              retry={retry}
              authenticated={authenticated}
              onOpenCustomLayers={() => {
                onOpenChange(false);
                onOpenCustomLayers();
              }}
              hideHeading
            />
          </div>

          {!configured && (
            <div className="gis-sidebar-notice" role="status">
              Dịch vụ dữ liệu chưa kết nối · chỉ hiển thị bản đồ nền.
            </div>
          )}
        </section>
      )}
    </div>
  );
}
