"use client";

import { useQuery } from "@tanstack/react-query";
import { Calendar, GitBranch, MapPinned, Store, Users } from "lucide-react";
import {
  adminLevelLabel,
  type FeatureDetailProps,
} from "@/features/map/types/workspace-contracts";
import { useMapStore } from "@/stores/map-store";
import { getAdminUnitDetail, selectedAdminUnitFromFeature } from "./repository";

const changeTypeLabels: Record<string, string> = {
  merged: "Sáp nhập",
  split: "Chia tách",
  renamed: "Đổi tên",
  reclassified: "Đổi phân loại",
  boundary_adjustment: "Điều chỉnh địa giới",
};

export function AdminUnitDetail({
  selection,
  userId,
  selectedAdminUnit,
  onSelectAdminUnit,
  onNavigateTab,
}: FeatureDetailProps) {
  const fromFeature = selectedAdminUnitFromFeature(selection.feature);
  const unitId = fromFeature?.id ?? null;
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);
  const focusBounds = useMapStore((state) => state.focusBounds);

  const detail = useQuery({
    queryKey: ["admin-unit-detail", userId, unitId],
    queryFn: ({ signal }) => getAdminUnitDetail(unitId!, signal),
    enabled: Boolean(userId && unitId),
  });

  const info = detail.data ?? fromFeature;
  const isPinned = Boolean(info && selectedAdminUnit?.id === info.id);

  if (!info) {
    return <p className="gis-small-note">Không đọc được mã phiên bản địa bàn từ đối tượng này.</p>;
  }

  return (
    <div className="gis-detail-domain">
      <div className="gis-quick-actions">
        <button
          type="button"
          className={isPinned ? "gis-neutral-button" : "gis-primary-button"}
          onClick={() => {
            onSelectAdminUnit(info);
            if (info.bounds) focusBounds(info.bounds);
          }}
        >
          <MapPinned size={14} aria-hidden="true" />
          {isPinned ? "Đang chọn làm phạm vi" : "Chọn địa bàn này"}
        </button>
        <button
          type="button"
          className="gis-neutral-button"
          onClick={() => {
            onSelectAdminUnit(info);
            onNavigateTab("demographics");
          }}
        >
          <Users size={14} aria-hidden="true" /> Dân số
        </button>
        <button
          type="button"
          className="gis-neutral-button"
          onClick={() => {
            onSelectAdminUnit(info);
            onNavigateTab("poi");
          }}
        >
          <Store size={14} aria-hidden="true" /> POI
        </button>
      </div>

      <dl className="gis-attributes">
        <div>
          <dt>Cấp hành chính</dt>
          <dd>{adminLevelLabel(info.level)}</dd>
        </div>
        <div>
          <dt>Mã địa bàn</dt>
          <dd>{info.code || "—"}</dd>
        </div>
        <div>
          <dt>Hiệu lực</dt>
          <dd>
            {info.validFrom
              ? info.validTo
                ? `${info.validFrom} đến ${info.validTo}`
                : `Từ ${info.validFrom} (hiện hành)`
              : "—"}
          </dd>
        </div>
        {info.parentName && (
          <div>
            <dt>Đơn vị cha</dt>
            <dd>{info.parentName}</dd>
          </div>
        )}
        {info.regionName && (
          <div>
            <dt>Vùng kinh tế</dt>
            <dd>{info.regionName}</dd>
          </div>
        )}
        <div>
          <dt>Nguồn dữ liệu</dt>
          <dd>{info.source ?? "—"}</dd>
        </div>
        <div>
          <dt>ID phiên bản</dt>
          <dd>
            <code>{info.id}</code>
          </dd>
        </div>
      </dl>

      {detail.data && (detail.data.predecessors.length > 0 || detail.data.successors.length > 0) && (
        <section className="gis-lineage-section">
          <h4>
            <GitBranch size={14} aria-hidden="true" /> Lịch sử biến động địa giới
          </h4>
          {detail.data.predecessors.length > 0 && (
            <ul className="gis-lineage-list">
              {detail.data.predecessors.map((item) => (
                <li key={`${item.unitId}-${item.effectiveOn}`}>
                  <span>
                    {changeTypeLabels[item.changeType] ?? item.changeType} từ <strong>{item.name}</strong> ({item.code})
                  </span>
                  <small>Hiệu lực {item.effectiveOn}</small>
                </li>
              ))}
            </ul>
          )}
          {detail.data.successors.length > 0 && (
            <ul className="gis-lineage-list">
              {detail.data.successors.map((item) => (
                <li key={`${item.unitId}-${item.effectiveOn}`}>
                  <span>
                    Chuyển thành <strong>{item.name}</strong> ({item.code}) · {changeTypeLabels[item.changeType] ?? item.changeType}
                  </span>
                  <small>Hiệu lực {item.effectiveOn}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {detail.data && detail.data.versions.length > 1 && (
        <section className="gis-lineage-section">
          <h4>
            <Calendar size={14} aria-hidden="true" /> Các phiên bản theo thời kỳ
          </h4>
          <ul className="gis-version-list">
            {detail.data.versions.map((version) => (
              <li key={version.id}>
                <button
                  type="button"
                  className="gis-text-button"
                  onClick={() => setReferenceDate(version.validFrom)}
                >
                  {version.validFrom} → {version.validTo ?? "Hiện hành"} ({version.name})
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
