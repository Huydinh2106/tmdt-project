"use client";

import { useQuery } from "@tanstack/react-query";
import { Eye, EyeOff, FolderPlus, Layers3 } from "lucide-react";
import Link from "next/link";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { defaultLayerSetting, useMapStore } from "@/stores/map-store";
import { listOwnCustomLayers } from "./repository";

export function CustomLayersPanel({ userId, configured }: FeaturePanelProps) {
  const settings = useMapStore((state) => state.layerSettings);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const canQuery = Boolean(userId && configured);

  const ownLayers = useQuery({
    queryKey: ["custom-layers", userId],
    queryFn: ({ signal }) => listOwnCustomLayers(userId!, signal),
    enabled: canQuery,
  });

  return (
    <div className="gis-module-content">
      <div className="gis-chart-scope">
        <FolderPlus size={14} aria-hidden="true" /> Lớp GeoJSON cá nhân (riêng theo tài khoản)
      </div>

      {!configured ? (
        <div className="gis-empty">
          <Layers3 size={20} aria-hidden="true" />
          <p>Supabase chưa được cấu hình.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <Layers3 size={20} aria-hidden="true" />
          <p>Đăng nhập để nhập tệp GeoJSON, đổi tên, bật/tắt và quản lý lớp riêng của tài khoản.</p>
          <Link href="/login" className="gis-primary-button gis-inline-cta">
            Đăng nhập
          </Link>
        </div>
      ) : ownLayers.isPending ? (
        <p role="status" className="gis-small-note">
          Đang tải danh sách lớp cá nhân…
        </p>
      ) : ownLayers.isError ? (
        <p role="alert" className="gis-small-note">
          Không thể tải danh sách lớp cá nhân.{" "}
          <button type="button" className="gis-text-button" onClick={() => void ownLayers.refetch()}>
            Thử lại
          </button>
        </p>
      ) : (
        <>
          {ownLayers.data.length === 0 ? (
            <div className="gis-empty">
              <FolderPlus size={20} aria-hidden="true" />
              <p>Tài khoản chưa có lớp GeoJSON cá nhân nào.</p>
            </div>
          ) : (
            <ul className="gis-result-list" aria-label="Danh sách lớp cá nhân">
              {ownLayers.data.map((layer) => {
                const setting = settings[layer.slug] ?? defaultLayerSetting(layer.slug);
                return (
                  <li key={layer.id} className="gis-selected-card">
                    <div className="gis-selected-header">
                      <div>
                        <strong>{layer.name}</strong>
                        <small>{layer.description || layer.slug}</small>
                      </div>
                      <button
                        type="button"
                        className="gis-icon"
                        aria-pressed={setting.visible}
                        aria-label={setting.visible ? `Ẩn lớp ${layer.name}` : `Hiện lớp ${layer.name}`}
                        onClick={() => setLayerSetting(layer.slug, { visible: !setting.visible })}
                      >
                        {setting.visible ? <Eye size={16} aria-hidden="true" /> : <EyeOff size={16} aria-hidden="true" />}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="gis-small-note">
            Khung tích hợp sẵn cho Thư: bổ sung biểu mẫu nhập GeoJSON (`FeatureCollection`), đổi tên và xóa có xác nhận
            ngay trong <code>features/custom-layers/</code>. Sau khi ghi thành công, invalidate{" "}
            <code>[&quot;layers&quot;, userId]</code> để đồng bộ danh mục và bản đồ.
          </p>
        </>
      )}
    </div>
  );
}
