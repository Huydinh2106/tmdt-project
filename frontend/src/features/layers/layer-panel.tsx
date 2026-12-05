"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AdminBoundaryIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  CustomLayerIcon,
  DemographicsIcon,
  GripIcon,
  H3GridIcon,
  LayersIcon,
  LoginIcon,
  PanelLeftCloseIcon,
  PoiMarkerIcon,
  SearchIcon,
  SlidersIcon,
  SpinnerIcon,
} from "@/components/icons";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { layerColors, type LayerDefinition } from "./catalog";
import { searchText } from "./geojson";

export const layerIcons = {
  admin: AdminBoundaryIcon,
  demographics: DemographicsIcon,
  poi: PoiMarkerIcon,
  h3: H3GridIcon,
  custom: CustomLayerIcon,
};

export type LayerStatus =
  | { state: "guest" | "unconfigured" | "hidden" | "pending" }
  | { state: "zoom-required"; minZoom: number }
  | { state: "error"; retry: () => void }
  | { state: "ready"; count: number; limited: boolean };

export function LayerPanel({
  layers,
  statuses,
  pending,
  error,
  retry,
  authenticated = true,
  onOpenCustomLayers,
  onCollapse,
  hideHeading = false,
}: {
  layers: LayerDefinition[];
  statuses: ReadonlyMap<string, LayerStatus>;
  pending: boolean;
  error: boolean;
  retry: () => void;
  authenticated?: boolean;
  onOpenCustomLayers: () => void;
  onCollapse?: () => void;
  hideHeading?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const settings = useMapStore((state) => state.layerSettings);
  const setSetting = useMapStore((state) => state.setLayerSetting);
  const moveLayer = useMapStore((state) => state.moveLayer);

  const visibleCount = authenticated
    ? layers.filter(({ slug }) => (settings[slug] ?? defaultLayerSetting(slug)).visible).length
    : 0;
  const order = layers.map(({ slug }) => slug);
  const filteredLayers = useMemo(() => {
    const normalized = searchText(query.trim());
    if (!normalized) return layers;
    return layers.filter(
      ({ name, description, slug }) =>
        searchText(name).includes(normalized) ||
        searchText(description).includes(normalized) ||
        searchText(slug).includes(normalized),
    );
  }, [layers, query]);

  return (
    <section aria-labelledby={hideHeading ? undefined : "layers-heading"} className="gis-layer-section">
      {!hideHeading && (
        <div className="gis-section-heading">
          <LayersIcon size={16} />
          <h2 id="layers-heading">Lớp bản đồ</h2>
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
              className="gis-icon gis-layer-add"
              title="Quản lý lớp cá nhân"
              aria-label="Quản lý lớp cá nhân"
              onClick={onOpenCustomLayers}
            >
              <CustomLayerIcon size={16} />
            </button>
          )}
          {onCollapse && (
            <button
              type="button"
              className="gis-icon gis-layer-add gis-panel-toggle"
              title="Thu gọn danh mục lớp"
              aria-label="Thu gọn danh mục lớp"
              onClick={onCollapse}
            >
              <PanelLeftCloseIcon size={16} />
            </button>
          )}
        </div>
      )}

      {authenticated && (
        <label className="gis-layer-search" data-flush={hideHeading}>
          <span className="sr-only">Tìm lớp bản đồ</span>
          <span className="gis-field">
            <SearchIcon size={14} />
            <input
              type="search"
              name="layer-search"
              autoComplete="off"
              placeholder="Lọc lớp dữ liệu…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </span>
        </label>
      )}

      <div className="gis-layer-list" data-guest={!authenticated}>
        {pending && (
          <div role="status" aria-label="Đang tải danh mục lớp" className="gis-skeleton-stack">
            <div className="gis-skeleton gis-skeleton-layer" />
            <div className="gis-skeleton gis-skeleton-layer" />
            <div className="gis-skeleton gis-skeleton-layer" />
            <div className="gis-skeleton gis-skeleton-layer" />
          </div>
        )}
        {error && (
          <div role="alert" className="gis-layer-alert">
            <span>Không thể tải danh mục lớp.</span>
            <button type="button" onClick={retry} className="gis-text-button">
              Thử lại
            </button>
          </div>
        )}
        {!pending && !error && !layers.length && <p className="gis-small-note">Chưa có lớp dữ liệu khả dụng.</p>}
        {!pending && !error && layers.length > 0 && !filteredLayers.length && (
          <p className="gis-small-note">Không tìm thấy lớp phù hợp với &ldquo;{query}&rdquo;.</p>
        )}

        <ol className="gis-layer-items">
          {filteredLayers.map(({ slug, name, kind, description }) => {
            const Icon = layerIcons[kind];
            const setting = settings[slug] ?? defaultLayerSetting(slug);
            const status = statuses.get(slug);

            if (!authenticated) {
              return (
                <li key={slug} className="gis-layer gis-layer-readonly" data-visible="false">
                  <div className="gis-layer-row">
                    <span className="gis-layer-icon">
                      <Icon size={16} />
                      <i
                        className="gis-layer-swatch"
                        style={{ backgroundColor: layerColors[kind] }}
                        aria-hidden="true"
                      />
                    </span>
                    <div className="gis-layer-name">
                      <span className="gis-layer-title">{name}</span>
                      <span className="gis-layer-desc-inline">{description || "Lớp dữ liệu địa lý"}</span>
                    </div>
                  </div>
                </li>
              );
            }

            const expanded = settingsOpen === slug;
            const fullIndex = order.indexOf(slug);
            const earlier = order[fullIndex - 1];
            const later = order[fullIndex + 1];

            return (
              <li
                key={slug}
                className="gis-layer"
                data-visible={setting.visible}
                data-expanded={expanded}
                data-drop={dragTarget === slug && dragging !== slug}
                onDragOver={(event) => {
                  if (!dragging) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDragTarget(slug);
                }}
                onDrop={(event) => {
                  if (!dragging) return;
                  event.preventDefault();
                  moveLayer(dragging, slug, order);
                  setDragging(null);
                  setDragTarget(null);
                }}
              >
                <div className="gis-layer-row">
                  <button
                    type="button"
                    className="gis-icon gis-grip"
                    draggable
                    title="Kéo để đổi thứ tự hiển thị"
                    aria-label={`Đổi thứ tự lớp ${name}. Dùng phím mũi tên lên hoặc xuống.`}
                    onKeyDown={(event) => {
                      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                      event.preventDefault();
                      const target = event.key === "ArrowUp" ? earlier : later;
                      if (target) moveLayer(slug, target, order);
                    }}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", slug);
                      event.dataTransfer.effectAllowed = "move";
                      setDragging(slug);
                    }}
                    onDragEnd={() => {
                      setDragging(null);
                      setDragTarget(null);
                    }}
                  >
                    <GripIcon size={14} />
                  </button>

                  <span className="gis-layer-icon">
                    <Icon size={16} />
                    <i className="gis-layer-swatch" style={{ backgroundColor: layerColors[kind] }} aria-hidden="true" />
                  </span>

                  <button
                    type="button"
                    className="gis-layer-name"
                    aria-expanded={expanded}
                    aria-controls={`layer-controls-${slug}`}
                    title={description || name}
                    onClick={() => setSettingsOpen(expanded ? null : slug)}
                  >
                    <span className="gis-layer-title-line">
                      <span className="gis-layer-title">{name}</span>
                      <ChevronRightIcon size={14} className="gis-layer-caret" />
                    </span>

                    {setting.visible && status && status.state !== "hidden" && (
                      <span className="gis-layer-meta">
                        {status.state === "pending" ? (
                          <span className="gis-layer-pill" data-tone="muted">
                            <SpinnerIcon size={12} className="gis-spin" /> Đang tải
                          </span>
                        ) : status.state === "ready" ? (
                          <span className="gis-layer-pill" data-tone="ready">
                            {status.count > 0
                              ? `${status.count}${status.limited ? "+" : ""} đối tượng`
                              : "Trống trong khung nhìn"}
                          </span>
                        ) : status.state === "zoom-required" ? (
                          <span className="gis-layer-pill" data-tone="warn">
                            Từ zoom {status.minZoom}
                          </span>
                        ) : status.state === "guest" ? (
                          <span className="gis-layer-pill" data-tone="muted">
                            Cần đăng nhập
                          </span>
                        ) : status.state === "unconfigured" ? (
                          <span className="gis-layer-pill" data-tone="muted">
                            Chưa kết nối
                          </span>
                        ) : status.state === "error" ? (
                          <span className="gis-layer-pill" data-tone="danger">
                            Lỗi tải
                          </span>
                        ) : null}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    role="switch"
                    className="gis-switch"
                    title={setting.visible ? `Ẩn ${name}` : `Hiện ${name}`}
                    aria-label={`Hiển thị lớp ${name}`}
                    aria-checked={setting.visible}
                    onClick={() => setSetting(slug, { visible: !setting.visible })}
                  >
                    <span aria-hidden="true" />
                  </button>
                </div>

                {status?.state === "error" && (
                  <div className="gis-layer-alert" role="alert">
                    <span>Không thể tải lớp trong vùng này.</span>
                    <button type="button" className="gis-text-button" onClick={status.retry}>
                      Thử lại
                    </button>
                  </div>
                )}

                <div id={`layer-controls-${slug}`} hidden={!expanded} className="gis-layer-controls">
                  {description && <p className="gis-layer-desc-detail">{description}</p>}
                  <div className="gis-layer-controls-bar">
                    <label className="gis-opacity">
                      <span>
                        <SlidersIcon size={14} /> Độ mờ hiển thị
                        <b>{Math.round(setting.opacity * 100)}%</b>
                      </span>
                      <input
                        type="range"
                        name={`opacity-${slug}`}
                        aria-label={`Độ mờ lớp ${name}`}
                        min="10"
                        max="100"
                        step="5"
                        value={Math.max(10, Math.round(setting.opacity * 100))}
                        onChange={(event) => setSetting(slug, { opacity: Number(event.target.value) / 100 })}
                      />
                    </label>
                    <div className="gis-order-buttons">
                      <button
                        type="button"
                        className="gis-icon"
                        aria-label={`Đưa lớp ${name} lên trên`}
                        title="Đưa lên trên"
                        disabled={!earlier}
                        onClick={() => moveLayer(slug, earlier, order)}
                      >
                        <ArrowUpIcon size={14} />
                      </button>
                      <button
                        type="button"
                        className="gis-icon"
                        aria-label={`Đưa lớp ${name} xuống dưới`}
                        title="Đưa xuống dưới"
                        disabled={!later}
                        onClick={() => moveLayer(slug, later, order)}
                      >
                        <ArrowDownIcon size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {!authenticated && (
          <div className="gis-layer-guest-foot">
            <span>Đăng nhập để bật/tắt, chỉnh độ mờ và xếp thứ tự các lớp dữ liệu.</span>
            <Link href="/login" className="gis-inline-chip">
              <LoginIcon size={13} /> Đăng nhập
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
