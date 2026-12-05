"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  AdminBoundaryIcon,
  AlertIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  CopyIcon,
  DemographicsIcon,
  LineageIcon,
  PoiMarkerIcon,
} from "@/components/icons";
import {
  adminFocusMaxZoom,
  adminLevelLabel,
  isUnitValidOnDate,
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
  referenceDate,
  onSelectAdminUnit,
  onNavigateTab,
}: FeatureDetailProps) {
  const fromFeature = selectedAdminUnitFromFeature(selection.feature);
  const unitId = fromFeature?.id ?? null;
  const setReferenceDate = useMapStore((state) => state.setReferenceDate);
  const setSelection = useMapStore((state) => state.setSelection);
  const setLayerSetting = useMapStore((state) => state.setLayerSetting);
  const setProvinceDrilldownActive = useMapStore((state) => state.setProvinceDrilldownActive);
  const focusBounds = useMapStore((state) => state.focusBounds);
  const [jumpingId, setJumpingId] = useState<string | null>(null);
  const [jumpError, setJumpError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const detail = useQuery({
    queryKey: ["admin-unit-detail", userId, unitId],
    queryFn: ({ signal }) => getAdminUnitDetail(unitId!, signal),
    enabled: Boolean(userId && unitId),
  });

  useEffect(() => {
    const loaded = detail.data;
    if (!loaded?.geometry) return;
    if (selectedAdminUnit?.id === loaded.id && selectedAdminUnit.geometry !== loaded.geometry) {
      onSelectAdminUnit(loaded);
    }
  }, [detail.data, onSelectAdminUnit, selectedAdminUnit]);

  const info = detail.data ?? fromFeature;
  const isPinned = Boolean(info && selectedAdminUnit?.id === info.id);
  const validOnReferenceDate = info ? isUnitValidOnDate(info.validFrom, info.validTo, referenceDate) : true;
  const versionOnReferenceDate =
    !validOnReferenceDate && info && detail.data
      ? detail.data.versions.find(
          (version) => version.id !== info.id && isUnitValidOnDate(version.validFrom, version.validTo, referenceDate),
        ) ?? null
      : null;

  async function jumpToUnitVersion(targetId: string, preferredDate?: string) {
    setJumpError(null);
    setJumpingId(targetId);
    try {
      const controller = new AbortController();
      const target = await getAdminUnitDetail(targetId, controller.signal);
      if (!target) {
        setJumpError("Không tìm thấy phiên bản địa bàn đã chọn.");
        return;
      }
      const nextDate = preferredDate ?? target.validFrom;
      if (nextDate) setReferenceDate(nextDate);
      setLayerSetting("dia-gioi", { visible: true });
      onSelectAdminUnit(target);
      if (target.bounds) {
        focusBounds(target.bounds, { maxZoom: adminFocusMaxZoom(target.level) });
      }
      const center: [number, number] = target.bounds
        ? [(target.bounds[0] + target.bounds[2]) / 2, (target.bounds[1] + target.bounds[3]) / 2]
        : selection.at;
      setSelection({
        layerId: "dia-gioi",
        at: center,
        feature: {
          type: "Feature",
          id: target.id,
          geometry: target.geometry ?? { type: "Point", coordinates: center },
          properties: {
            id: target.id,
            name: target.name,
            code: target.code,
            level: target.level,
            parentId: target.parentId,
            parentName: target.parentName,
            region: target.regionName,
            validFrom: target.validFrom,
            validTo: target.validTo,
            source: target.source,
          },
        },
      });
    } catch {
      setJumpError("Không thể tải phiên bản địa bàn đã chọn.");
    } finally {
      setJumpingId(null);
    }
  }

  function copyVersionId(id: string) {
    void navigator.clipboard?.writeText(id).then(() => {
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    });
  }

  if (!info) {
    return <p className="gis-small-note">Không đọc được thông tin địa bàn từ đối tượng này.</p>;
  }

  return (
    <div className="gis-detail-domain">
      <div className="gis-quick-actions">
        <button
          type="button"
          className={isPinned ? "gis-neutral-button" : "gis-primary-button"}
          onClick={() => {
            onSelectAdminUnit(info);
            setProvinceDrilldownActive(true);
            if (info.bounds) focusBounds(info.bounds, { maxZoom: adminFocusMaxZoom(info.level) });
          }}
        >
          <AdminBoundaryIcon size={14} />
          {isPinned ? "Đang là phạm vi" : "Chọn làm phạm vi"}
        </button>
        <button
          type="button"
          className="gis-neutral-button"
          onClick={() => {
            onSelectAdminUnit(info);
            onNavigateTab("demographics");
          }}
        >
          <DemographicsIcon size={14} /> Dân số
        </button>
        <button
          type="button"
          className="gis-neutral-button"
          onClick={() => {
            onSelectAdminUnit(info);
            onNavigateTab("poi");
          }}
        >
          <PoiMarkerIcon size={14} /> POI
        </button>
      </div>

      {!validOnReferenceDate && (
        <div className="gis-layer-alert" role="status">
          <span>
            <AlertIcon size={14} style={{ display: "inline", marginRight: 4, verticalAlign: "-2px" }} />
            Không có hiệu lực vào ngày <strong>{referenceDate}</strong>.
          </span>
          {versionOnReferenceDate ? (
            <button
              type="button"
              className="gis-text-button"
              disabled={jumpingId === versionOnReferenceDate.id}
              onClick={() => void jumpToUnitVersion(versionOnReferenceDate.id, referenceDate)}
            >
              Xem bản {referenceDate.slice(0, 4)}
            </button>
          ) : info.validFrom ? (
            <button
              type="button"
              className="gis-text-button"
              onClick={() => setReferenceDate(info.validFrom!)}
            >
              Chuyển ngày
            </button>
          ) : null}
        </div>
      )}

      {jumpError && (
        <p role="alert" className="gis-small-note">
          {jumpError}
        </p>
      )}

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
                ? `${info.validFrom} → ${info.validTo}`
                : `Từ ${info.validFrom} (hiện hành)`
              : "—"}
          </dd>
        </div>
        {info.parentName && (
          <div>
            <dt>Trực thuộc</dt>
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
      </dl>

      {detail.data && (detail.data.predecessors.length > 0 || detail.data.successors.length > 0) && (
        <section className="gis-lineage-section">
          <h4>
            <LineageIcon size={14} /> Lịch sử biến động địa giới
          </h4>

          <ol className="gis-timeline">
            {detail.data.predecessors.map((item) => (
              <li key={`pre-${item.unitId}-${item.effectiveOn}`} className="gis-timeline-item">
                <span className="gis-timeline-dot" aria-hidden="true" />
                <button
                  type="button"
                  className="gis-timeline-card"
                  disabled={jumpingId === item.unitId}
                  onClick={() => void jumpToUnitVersion(item.unitId, "2024-06-01")}
                >
                  <div className="gis-timeline-top">
                    <span className="gis-badge">{changeTypeLabels[item.changeType] ?? item.changeType}</span>
                    <time>{item.effectiveOn}</time>
                  </div>
                  <strong>
                    Từ {item.name} <small>(Mã {item.code})</small>
                  </strong>
                  <span className="gis-timeline-foot">
                    {item.areaFraction !== null ? `Tỷ lệ diện tích ~${Math.round(item.areaFraction * 100)}%` : "Xem phiên bản trước"}
                    <ArrowRightIcon size={14} />
                  </span>
                </button>
              </li>
            ))}

            {detail.data.successors.map((item) => (
              <li key={`suc-${item.unitId}-${item.effectiveOn}`} className="gis-timeline-item">
                <span className="gis-timeline-dot" data-kind="successor" aria-hidden="true" />
                <button
                  type="button"
                  className="gis-timeline-card"
                  disabled={jumpingId === item.unitId}
                  onClick={() => void jumpToUnitVersion(item.unitId, item.effectiveOn)}
                >
                  <div className="gis-timeline-top">
                    <span className="gis-badge">{changeTypeLabels[item.changeType] ?? item.changeType}</span>
                    <time>{item.effectiveOn}</time>
                  </div>
                  <strong>
                    Chuyển thành {item.name} <small>(Mã {item.code})</small>
                  </strong>
                  <span className="gis-timeline-foot">
                    Mở phiên bản mới
                    <ArrowRightIcon size={14} />
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {detail.data && detail.data.versions.length > 1 && (
        <section className="gis-lineage-section">
          <h4>
            <CalendarIcon size={14} /> Các phiên bản dùng mã {info.code}
          </h4>
          <ul className="gis-version-list">
            {detail.data.versions.map((version) => {
              const current = version.id === info.id;
              return (
                <li key={version.id}>
                  <button
                    type="button"
                    className="gis-version-card"
                    data-current={current}
                    disabled={jumpingId === version.id || current}
                    onClick={() => void jumpToUnitVersion(version.id, version.validFrom)}
                  >
                    <div>
                      <strong>{version.name}</strong>
                      <small>
                        {version.validFrom} → {version.validTo ?? "Hiện hành"}
                      </small>
                    </div>
                    {current && <span className="gis-badge">Đang xem</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <details className="gis-tech-meta">
        <summary>Thông tin kỹ thuật</summary>
        <div className="gis-tech-row">
          <span>Mã phiên bản</span>
          <div>
            <code>{info.id}</code>
            <button
              type="button"
              className="gis-copy-btn"
              title="Sao chép mã phiên bản"
              aria-label="Sao chép mã phiên bản"
              onClick={() => copyVersionId(info.id)}
            >
              {copiedId ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
