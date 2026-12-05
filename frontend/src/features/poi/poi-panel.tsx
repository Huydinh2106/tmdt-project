"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EyeIcon, EyeOffIcon, LoginIcon, PoiMarkerIcon, ResetIcon, SearchIcon } from "@/components/icons";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { listPoiCategories } from "./repository";

export function PoiPanel({ userId, configured, selectedAdminUnit, viewport }: FeaturePanelProps) {
  const poiFilter = useFilterStore((state) => state.poi);
  const setPoiFilter = useFilterStore((state) => state.setPoiFilter);
  const resetPoiFilter = useFilterStore((state) => state.resetPoiFilter);
  const poiLayerVisible = useMapStore((state) => (state.layerSettings.poi ?? defaultLayerSetting("poi")).visible);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);

  const [queryDraft, setQueryDraft] = useState<string | null>(null);
  const queryValue = queryDraft ?? poiFilter.query;
  const canQuery = Boolean(userId && configured);

  useEffect(() => {
    if (queryDraft === null) return;
    const trimmed = queryDraft.trim();
    const timer = window.setTimeout(() => {
      setPoiFilter({ query: trimmed });
      if (trimmed) setLayerSetting("poi", { visible: true });
    }, 240);
    return () => window.clearTimeout(timer);
  }, [queryDraft, setLayerSetting, setPoiFilter]);

  const categoriesQuery = useQuery({
    queryKey: ["poi-categories", userId],
    queryFn: ({ signal }) => listPoiCategories(signal),
    enabled: canQuery,
  });

  const usingAdminScope =
    poiFilter.scope === "admin" || (poiFilter.scope === "auto" && Boolean(selectedAdminUnit));
  const scopeLabel =
    usingAdminScope && selectedAdminUnit
      ? `Phạm vi: Địa bàn ${selectedAdminUnit.name}`
      : viewport
        ? `Phạm vi: Khung nhìn bản đồ (zoom ${viewport.zoom.toFixed(1)})`
        : "Phạm vi: Khung nhìn bản đồ";
  const hasFilters = Boolean(queryValue.trim() || poiFilter.category || poiFilter.scope !== "auto");

  return (
    <div className="gis-module-content">
      <div className="gis-chart-scope">
        <PoiMarkerIcon size={14} /> {scopeLabel}
      </div>

      {!configured ? (
        <div className="gis-empty">
          <PoiMarkerIcon size={20} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <PoiMarkerIcon size={20} />
          <p>Đăng nhập để tìm kiếm, lọc nhóm và xem thống kê điểm quan tâm (POI).</p>
          <Link href="/login" className="gis-neutral-button gis-inline-cta">
            <LoginIcon size={14} /> Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          <form
            className="gis-filter-form"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = queryValue.trim();
              setQueryDraft(null);
              setPoiFilter({ query: trimmed });
              setLayerSetting("poi", { visible: true });
            }}
          >
            <div className="gis-search-row">
              <label className="gis-search-grow">
                <span className="sr-only">Tìm điểm quan tâm theo tên</span>
                <span className="gis-field">
                  <SearchIcon size={14} />
                  <input
                    type="search"
                    name="poi-query"
                    autoComplete="off"
                    placeholder="Tìm siêu thị, nhà thuốc, cửa hàng…"
                    value={queryValue}
                    onChange={(event) => setQueryDraft(event.target.value)}
                    onBlur={() => {
                      if (queryDraft !== null) {
                        const trimmed = queryDraft.trim();
                        setPoiFilter({ query: trimmed });
                        setQueryDraft(null);
                      }
                    }}
                  />
                </span>
              </label>
              {hasFilters && (
                <button
                  type="button"
                  className="gis-icon gis-neutral-button"
                  title="Xóa bộ lọc POI"
                  aria-label="Xóa bộ lọc POI"
                  onClick={() => {
                    setQueryDraft(null);
                    resetPoiFilter();
                  }}
                >
                  <ResetIcon size={14} />
                </button>
              )}
            </div>

            <label>
              <span>Nhóm POI</span>
              <span className="gis-field">
                <select
                  name="poi-category"
                  value={poiFilter.category}
                  onChange={(event) => {
                    const nextCategory = event.target.value;
                    setPoiFilter({ category: nextCategory });
                    if (nextCategory) setLayerSetting("poi", { visible: true });
                  }}
                >
                  <option value="">Tất cả nhóm</option>
                  {(categoriesQuery.data ?? []).map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </span>
            </label>

            <label>
              <span>Chế độ phạm vi</span>
              <span className="gis-field">
                <select
                  name="poi-scope"
                  value={poiFilter.scope}
                  onChange={(event) =>
                    setPoiFilter({ scope: event.target.value as "auto" | "admin" | "viewport" })
                  }
                >
                  <option value="auto">Tự động (ưu tiên địa bàn đang chọn)</option>
                  <option value="admin" disabled={!selectedAdminUnit}>
                    Trong địa bàn đang chọn
                  </option>
                  <option value="viewport">Theo khung nhìn bản đồ</option>
                </select>
              </span>
            </label>

            <button
              type="button"
              className={poiLayerVisible ? "gis-neutral-button gis-compact-button" : "gis-primary-button"}
              aria-pressed={poiLayerVisible}
              onClick={() => setLayerSetting("poi", { visible: !poiLayerVisible })}
            >
              {poiLayerVisible ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
              {poiLayerVisible ? "Đang hiện lớp POI (Bấm để ẩn)" : "Hiện lớp POI trên bản đồ"}
            </button>
          </form>

          <p className="gis-small-note">
            Bộ lọc tự động áp dụng lên lớp điểm quan tâm. Chọn trực tiếp điểm trên bản đồ hoặc mở tab{" "}
            <strong>Trong khung</strong> ở bảng phải để xem chi tiết từng địa điểm.
          </p>
        </>
      )}
    </div>
  );
}
