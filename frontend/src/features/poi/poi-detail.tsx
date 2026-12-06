"use client";

import { useQuery } from "@tanstack/react-query";
import type { FeatureDetailProps } from "@/features/map/types/workspace-contracts";
import { getPoiDetail } from "./repository";
import styles from "./poi.module.css";

const number = new Intl.NumberFormat("vi-VN");
const dateFormat = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

function propString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

export function PoiDetail({ selection, userId }: FeatureDetailProps) {
  const props = selection.feature.properties ?? {};
  const id = typeof selection.feature.id === "string" ? selection.feature.id : null;

  const detailQuery = useQuery({
    queryKey: ["poi-detail", userId, id],
    queryFn: ({ signal }) => getPoiDetail(id ?? "", signal),
    enabled: Boolean(userId && id),
    staleTime: 5 * 60 * 1000,
  });

  const detail = detailQuery.data ?? null;
  const category = detail?.category ?? propString(props.category);
  const ward = detail?.adminUnitName ?? propString(props.adminUnitName);
  const address =
    detail?.address ??
    ([detail?.housenumber, detail?.street].filter(Boolean).join(" ") || null);
  const updatedAt = detail?.updatedAt ? new Date(detail.updatedAt) : null;

  return (
    <div className="gis-detail-domain">
      <dl className="gis-attributes">
        <div>
          <dt>Nhóm</dt>
          <dd>{category ?? "—"}</dd>
        </div>
        <div>
          <dt>Địa chỉ</dt>
          <dd>{detailQuery.isPending && userId && id ? "Đang tải…" : address ?? "Chưa có địa chỉ"}</dd>
        </div>
        <div>
          <dt>Địa bàn</dt>
          <dd>
            {ward ?? "Chưa gắn địa bàn"}
            {detail?.parentName ? `, ${detail.parentName}` : ""}
          </dd>
        </div>
        {updatedAt && !Number.isNaN(updatedAt.getTime()) && (
          <div>
            <dt>Cập nhật</dt>
            <dd>{dateFormat.format(updatedAt)}</dd>
          </div>
        )}
      </dl>

      {detailQuery.isError ? (
        <div role="alert" className="gis-layer-alert">
          <span>Không tải được thông tin chi tiết.</span>
          <button type="button" className="gis-text-button" onClick={() => void detailQuery.refetch()}>
            Thử lại
          </button>
        </div>
      ) : detail ? (
        <dl className={`gis-kpis ${styles.nearby}`} aria-label={`Địa điểm xung quanh trong ${detail.radiusM} m`}>
          <div className="gis-kpi">
            <dt>
              <span>Trong {number.format(detail.radiusM)} m</span>
            </dt>
            <dd>{number.format(detail.nearbyTotal)}</dd>
          </div>
          <div className="gis-kpi">
            <dt>
              <span>Cùng nhóm</span>
            </dt>
            <dd>{number.format(detail.nearbySameCategory)}</dd>
          </div>
        </dl>
      ) : detailQuery.isPending && userId && id ? (
        <div role="status" aria-label="Đang tải địa điểm xung quanh" className="gis-kpis">
          <div className="gis-skeleton gis-skeleton-kpi" />
          <div className="gis-skeleton gis-skeleton-kpi" />
        </div>
      ) : null}
    </div>
  );
}
