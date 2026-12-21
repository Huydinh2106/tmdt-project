import type { Feature } from "geojson";
import { property } from "@/features/layers/geojson";
import { formatViDate } from "@/features/map/types/workspace-contracts";

export function EnterpriseDetail({ feature }: { feature: Feature }) {
  const fromArea = property(feature, "locationMethod") === "point_on_surface";
  return (
    <div className="gis-detail-domain">
      <dl className="gis-attributes">
        <div><dt>Loại địa điểm</dt><dd>{property(feature, "siteType")}</dd></div>
        <div><dt>Địa bàn</dt><dd>{property(feature, "adminUnitName")}</dd></div>
        <div><dt>Địa chỉ</dt><dd>{property(feature, "address") || "Chưa có địa chỉ chi tiết"}</dd></div>
        <div><dt>Vị trí</dt><dd>{fromArea ? "Điểm đại diện trong khuôn viên" : "Điểm trên bản đồ"}</dd></div>
        <div><dt>Kỳ dữ liệu</dt><dd>{formatViDate(property(feature, "asOf"))}</dd></div>
      </dl>
      <p className="gis-small-note">Địa điểm tham khảo, chưa xác minh tình trạng đăng ký kinh doanh.</p>
    </div>
  );
}
