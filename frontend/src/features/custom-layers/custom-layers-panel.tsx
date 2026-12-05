"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { CustomLayerIcon, EyeIcon, EyeOffIcon, LoginIcon } from "@/components/icons";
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
        <CustomLayerIcon size={14} /> Lớp GeoJSON cá nhân (riêng theo tài khoản)
      </div>

      {!configured ? (
        <div className="gis-empty">
          <CustomLayerIcon size={20} />
          <p>Dịch vụ dữ liệu hiện chưa kết nối.</p>
        </div>
      ) : !userId ? (
        <div className="gis-empty">
          <CustomLayerIcon size={20} />
          <p>Đăng nhập để nhập tệp GeoJSON, đổi tên, bật/tắt và quản lý lớp riêng của tài khoản.</p>
          <Link href="/login" className="gis-neutral-button gis-inline-cta">
            <LoginIcon size={14} /> Đăng nhập
          </Link>
        </div>
      ) : ownLayers.isPending ? (
        <div role="status" aria-label="Đang tải danh sách lớp cá nhân" className="gis-skeleton-stack">
          <div className="gis-skeleton gis-skeleton-row" />
          <div className="gis-skeleton gis-skeleton-row" />
        </div>
      ) : ownLayers.isError ? (
        <div role="alert" className="gis-layer-alert">
          <span>Không thể tải danh sách lớp cá nhân.</span>
          <button type="button" className="gis-text-button" onClick={() => void ownLayers.refetch()}>
            Thử lại
          </button>
        </div>
      ) : ownLayers.data.length === 0 ? (
        <div className="gis-empty">
          <CustomLayerIcon size={20} />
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
                    {setting.visible ? <EyeIcon size={16} /> : <EyeOffIcon size={16} />}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
