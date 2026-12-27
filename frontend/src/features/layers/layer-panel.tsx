"use client";

import { useMemo, useState } from "react";
import {
  AdminBoundaryIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronRightIcon,
  CustomLayerIcon,
  DemographicsIcon,
  EnterpriseIcon,
  GripIcon,
  H3GridIcon,
  PoiMarkerIcon,
  RoadIcon,
  SearchIcon,
  SlidersIcon,
  SpinnerIcon,
} from "@/components/icons";
import { metrics, wardPeriod, wardPeriods, type DemographicMetric } from "@/features/demographics/map-metrics";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { layerColorOf, type LayerDefinition } from "./catalog";
import { searchText } from "./geojson";

export const layerIcons = {
  enterprise: EnterpriseIcon,
  transport: RoadIcon,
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
  | { state: "ready"; count: number; limited: boolean; categories?: [string, number][] };

export function LayerPanel({
  layers,
  statuses,
  pending,
  error,
  retry,
  configured = true,
  authenticated = true,
}: {
  layers: LayerDefinition[];
  statuses: ReadonlyMap<string, LayerStatus>;
  pending: boolean;
  error: boolean;
  retry: () => void;
  configured?: boolean;
  authenticated?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const demographics = useFilterStore((state) => state.demographics);
  const setDemographics = useFilterStore((state) => state.setDemographicsFilter);
  const settings = useMapStore((state) => state.layerSettings);
  const setSetting = useMapStore((state) => state.setLayerSetting);
  const moveLayer = useMapStore((state) => state.moveLayer);
  const transportCategory = useMapStore((state) => state.transportCategory);
  const setTransportCategory = useMapStore((state) => state.setTransportCategory);
  const poiDisplayMode = useMapStore((state) => state.poiDisplayMode);
  const setPoiDisplayMode = useMapStore((state) => state.setPoiDisplayMode);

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
    <section className="gis-layer-section">
      {authenticated && (
        <label className="gis-layer-search" data-flush="true">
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
          {filteredLayers.map((layer) => {
            const { slug, name, kind, description } = layer;
            const swatchColor = kind === "demographics" ? metrics[demographics.metric].colors[3] : layerColorOf(layer);
            const Icon = layerIcons[kind];
            const setting = settings[slug] ?? defaultLayerSetting(slug);
            const status = statuses.get(slug);

            if (!authenticated && kind !== "enterprise") {
              return (
                <li key={slug} className="gis-layer gis-layer-readonly" data-visible="false">
                  <div className="gis-layer-row">
                    <span className="gis-layer-icon">
                      <Icon size={16} />
                      <i
                        className="gis-layer-swatch"
                        style={{ backgroundColor: swatchColor }}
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
                  {authenticated && <button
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
                  </button>}

                  <span className="gis-layer-icon">
                    <Icon size={16} />
                    <i className="gis-layer-swatch" style={{ backgroundColor: swatchColor }} aria-hidden="true" />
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
                              ? kind === "demographics" ? `${status.count} phường, xã` : kind === "enterprise" || kind === "transport" ? `${status.count.toLocaleString("vi-VN")} địa điểm` : `${status.count}${status.limited ? "+" : ""} đối tượng`
                              : kind === "demographics" ? "Chưa có số liệu năm này" : kind === "transport" ? "Chưa có điểm phù hợp" : "Trống trong khung nhìn"}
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

                {kind === "transport" && setting.visible && status?.state === "ready" && (
                  <div className="gis-ward-controls">
                    <label style={{ gridColumn: "1 / -1" }}>
                      Loại điểm
                      <select aria-label="Loại điểm giao thông" value={transportCategory}
                        onChange={(event) => setTransportCategory(event.target.value)}>
                        <option value="">Tất cả điểm giao thông</option>
                        {status.categories?.map(([category, count]) => (
                          <option key={category} value={category}>{category} ({count.toLocaleString("vi-VN")})</option>
                        ))}
                        {transportCategory && !status.categories?.some(([c]) => c === transportCategory) && (
                          <option value={transportCategory}>{transportCategory} (0)</option>
                        )}
                      </select>
                    </label>
                    <span>Thống kê riêng, không cộng vào điểm kinh doanh.</span>
                  </div>
                )}

                {kind === "demographics" && setting.visible && (
                  <div className="gis-ward-controls">
                    <label>
                      Chỉ tiêu
                      <select
                        value={demographics.metric}
                        onChange={(event) => setDemographics({
                          metric: event.target.value as DemographicMetric,
                          periodStart: wardPeriod(demographics.periodStart),
                          source: null,
                        })}
                      >
                        {Object.entries(metrics).map(([key, metric]) => (
                          <option value={key} key={key}>{metric.label}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Năm
                      <select
                        value={wardPeriod(demographics.periodStart)}
                        onChange={(event) => setDemographics({ periodStart: event.target.value, source: null })}
                      >
                        {wardPeriods.map((date) => (
                          <option key={date} value={date}>{date.slice(0, 4)}</option>
                        ))}
                      </select>
                    </label>
                    <span>Số liệu ước tính theo địa giới năm 2025</span>
                  </div>
                )}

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
                  {kind === "enterprise" && (
                    <a className="gis-text-button" href="/maps/hanoi-enterprises.geojson" download>
                      Tải dữ liệu tọa độ
                    </a>
                  )}
                  {kind === "poi" && (
                    <div className="gis-layer-poi-mode">
                      <span>Kiểu hiển thị trên bản đồ</span>
                      <div className="gis-layer-poi-mode-group" role="group" aria-label="Kiểu hiển thị điểm quan tâm">
                        <button
                          type="button"
                          aria-pressed={poiDisplayMode === "points"}
                          onClick={() => setPoiDisplayMode("points")}
                        >
                          Điểm &amp; cụm
                        </button>
                        <button
                          type="button"
                          aria-pressed={poiDisplayMode === "heatmap"}
                          onClick={() => setPoiDisplayMode("heatmap")}
                        >
                          Bản đồ nhiệt
                        </button>
                      </div>
                    </div>
                  )}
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
                    {authenticated && <div className="gis-order-buttons">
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
                    </div>}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {configured && !authenticated && (
          <p className="gis-layer-guest-foot">
            Đăng nhập để bật và tùy chỉnh các lớp phân tích.
          </p>
        )}
      </div>
    </section>
  );
}
