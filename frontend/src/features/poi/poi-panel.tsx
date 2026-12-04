"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { EyeIcon, FilterIcon, PoiMarkerIcon, ResetIcon, SearchIcon } from "@/components/icons";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { useFilterStore } from "@/stores/filter-store";
import { useMapStore } from "@/stores/map-store";
import { listPoiCategories } from "./repository";

export function PoiPanel({ userId, configured, selectedAdminUnit, viewport }: FeaturePanelProps) {
  const poiFilter = useFilterStore((state) => state.poi);
  const setPoiFilter = useFilterStore((state) => state.setPoiFilter);
  const resetPoiFilter = useFilterStore((state) => state.resetPoiFilter);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);

  const [queryDraft, setQueryDraft] = useState(poiFilter.query);
  const [categoryDraft, setCategoryDraft] = useState(poiFilter.category);
  const canQuery = Boolean(userId && configured);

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

  return (
    <div className="gis-module-content">
      <div className="gis-chart-scope">
        <PoiMarkerIcon size={14} /> {scopeLabel}
      </div>

      {!configured ? (
        <div className="gis-empty">
          <PoiMarkerIcon size={20} />
          <p>Supabase chưa được cấu hình.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <PoiMarkerIcon size={20} />
          <p>Đăng nhập để tìm kiếm, lọc nhóm và xem thống kê điểm quan tâm (POI).</p>
          <Link href="/login" className="gis-primary-button gis-inline-cta">
            Đăng nhập
          </Link>
        </div>
      ) : (
        <>
          <form
            className="gis-filter-form"
            onSubmit={(event) => {
              event.preventDefault();
              setLayerSetting("poi", { visible: true });
              setPoiFilter({ query: queryDraft.trim(), category: categoryDraft });
            }}
          >
            <label>
              <span>Tìm điểm quan tâm theo tên</span>
              <span className="gis-field">
                <SearchIcon size={14} />
                <input
                  type="search"
                  name="poi-query"
                  autoComplete="off"
                  placeholder="Ví dụ: siêu thị, nhà thuốc…"
                  value={queryDraft}
                  onChange={(event) => setQueryDraft(event.target.value)}
                />
              </span>
            </label>

            <label>
              <span>Nhóm POI</span>
              <span className="gis-field">
                <select
                  name="poi-category"
                  value={categoryDraft}
                  onChange={(event) => setCategoryDraft(event.target.value)}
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

            <div className="gis-filter-actions">
              <button type="submit" className="gis-primary-button">
                <FilterIcon size={16} /> Áp dụng bộ lọc POI
              </button>
              <button
                type="button"
                className="gis-icon gis-neutral-button"
                title="Xóa bộ lọc POI"
                aria-label="Xóa bộ lọc POI"
                onClick={() => {
                  setQueryDraft("");
                  setCategoryDraft("");
                  resetPoiFilter();
                }}
              >
                <ResetIcon size={16} />
              </button>
            </div>
          </form>

          <button
            type="button"
            className="gis-neutral-button gis-compact-button"
            onClick={() => setLayerSetting("poi", { visible: true })}
          >
            <EyeIcon size={14} /> Bật lớp POI trên bản đồ
          </button>

          <div className="gis-empty">
            <PoiMarkerIcon size={20} />
            <p>
              Khung tích hợp sẵn cho Người 3: bổ sung RPC thống kê nhóm POI độc lập giới hạn 250 điểm và danh sách kết
              quả chia trang tại <code>features/poi/</code>.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
