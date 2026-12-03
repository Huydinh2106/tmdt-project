"use client";

import {
  ArrowDown,
  ArrowUp,
  Box,
  Eye,
  EyeOff,
  FolderPlus,
  GripVertical,
  Hexagon,
  Layers3,
  MapPin,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { layerColors, type LayerDefinition } from "./catalog";
import { searchText } from "./geojson";

export const layerIcons = { admin: Box, demographics: Users, poi: MapPin, h3: Hexagon, custom: Layers3 };
const geometryLabels = { admin: "Vùng", demographics: "Vùng", poi: "Điểm", h3: "Lục giác", custom: "GeoJSON" };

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
  onOpenCustomLayers,
}: {
  layers: LayerDefinition[];
  statuses: ReadonlyMap<string, LayerStatus>;
  pending: boolean;
  error: boolean;
  retry: () => void;
  onOpenCustomLayers: () => void;
}) {
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const settings = useMapStore((state) => state.layerSettings);
  const setSetting = useMapStore((state) => state.setLayerSetting);
  const moveLayer = useMapStore((state) => state.moveLayer);

  const visibleCount = layers.filter(({ slug }) => (settings[slug] ?? defaultLayerSetting(slug)).visible).length;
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
    <section aria-labelledby="layers-heading" className="gis-layer-section">
      <div className="gis-section-heading">
        <Layers3 size={17} aria-hidden="true" />
        <h2 id="layers-heading">Danh mục lớp</h2>
        <span className="gis-counter" aria-label={`${visibleCount} trên ${layers.length} lớp đang bật`}>
          {visibleCount}/{layers.length}
        </span>
      </div>

      <label className="gis-layer-search">
        <span className="sr-only">Tìm lớp theo tên tiếng Việt</span>
        <span className="gis-field">
          <Search size={14} aria-hidden="true" />
          <input
            type="search"
            name="layer-search"
            autoComplete="off"
            placeholder="Tìm lớp theo tên (có hoặc không dấu)…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </span>
      </label>

      <div className="gis-layer-list">
        {pending && (
          <p role="status" className="gis-small-note">
            Đang tải danh mục lớp…
          </p>
        )}
        {error && (
          <p role="alert" className="gis-small-note">
            Không thể tải danh mục.{" "}
            <button type="button" onClick={retry} className="gis-text-button">
              Thử lại
            </button>
          </p>
        )}
        {!pending && !error && !layers.length && <p className="gis-small-note">Danh mục chưa có lớp dữ liệu.</p>}
        {!pending && !error && layers.length > 0 && !filteredLayers.length && (
          <p className="gis-small-note">Không có lớp nào khớp với &ldquo;{query}&rdquo;.</p>
        )}
        <ol className="space-y-2">
          {filteredLayers.map(({ slug, name, kind, description }) => {
            const Icon = layerIcons[kind];
            const setting = settings[slug] ?? defaultLayerSetting(slug);
            const status = statuses.get(slug);
            const expanded = settingsOpen === slug;
            const fullIndex = order.indexOf(slug);
            const earlier = order[fullIndex - 1];
            const later = order[fullIndex + 1];

            return (
              <li
                key={slug}
                className="gis-layer"
                data-visible={setting.visible}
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
                    title="Kéo để đổi thứ tự hoặc dùng phím mũi tên"
                    aria-label={`Đổi thứ tự lớp ${name}. Dùng phím lên hoặc xuống.`}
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
                    <GripVertical size={15} aria-hidden="true" />
                  </button>
                  <span className="gis-layer-icon" style={{ color: layerColors[kind] }}>
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <button
                    type="button"
                    className="gis-layer-name"
                    aria-expanded={expanded}
                    aria-controls={`layer-controls-${slug}`}
                    onClick={() => setSettingsOpen(expanded ? null : slug)}
                  >
                    <span>{name}</span>
                    {description && <small className="gis-layer-desc">{description}</small>}
                    <small>
                      {geometryLabels[kind]} ·{" "}
                      {status?.state === "ready" ? (
                        <>
                          {status.count > 0 ? `${status.count} đối tượng` : "Trống trong khung nhìn"}
                          {status.limited ? " · chạm ngưỡng 250" : ""}
                        </>
                      ) : status?.state === "zoom-required" ? (
                        `Phóng to từ zoom ${status.minZoom}`
                      ) : status?.state === "pending" ? (
                        "Đang tải…"
                      ) : status?.state === "guest" ? (
                        "Đăng nhập để xem"
                      ) : status?.state === "unconfigured" ? (
                        "Thiếu Supabase"
                      ) : status?.state === "error" ? (
                        "Lỗi tải"
                      ) : (
                        "Đang tắt"
                      )}
                    </small>
                  </button>
                  <button
                    type="button"
                    className="gis-icon gis-eye"
                    title={setting.visible ? "Ẩn lớp" : "Hiện lớp"}
                    aria-label={`Hiển thị lớp ${name}`}
                    aria-pressed={setting.visible}
                    onClick={() => setSetting(slug, { visible: !setting.visible })}
                  >
                    {setting.visible ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
                  </button>
                </div>

                {status?.state === "error" && (
                  <div className="gis-layer-alert" role="alert">
                    <span>Không thể tải lớp trong khung nhìn này.</span>
                    <button type="button" className="gis-text-button" onClick={status.retry}>
                      Thử lại
                    </button>
                  </div>
                )}

                <div id={`layer-controls-${slug}`} hidden={!expanded} className="gis-layer-controls">
                  <label className="gis-opacity">
                    <span>
                      <SlidersHorizontal size={13} aria-hidden="true" /> Độ đục{" "}
                      <b>{Math.round(setting.opacity * 100)}%</b>
                    </span>
                    <input
                      type="range"
                      name={`opacity-${slug}`}
                      aria-label={`Độ đục lớp ${name}`}
                      min="0"
                      max="100"
                      step="5"
                      value={Math.round(setting.opacity * 100)}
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
                      <ArrowUp size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="gis-icon"
                      aria-label={`Đưa lớp ${name} xuống dưới`}
                      title="Đưa xuống dưới"
                      disabled={!later}
                      onClick={() => moveLayer(slug, later, order)}
                    >
                      <ArrowDown size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        <button type="button" className="gis-neutral-button gis-custom-layer-trigger" onClick={onOpenCustomLayers}>
          <FolderPlus size={15} aria-hidden="true" /> Quản lý lớp GeoJSON cá nhân
        </button>
      </div>
    </section>
  );
}
