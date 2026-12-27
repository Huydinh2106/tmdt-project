import type { Feature } from "geojson";
import { property } from "@/features/layers/geojson";
import { formatViDate } from "@/features/map/types/workspace-contracts";

export function TransportDetail({ feature }: { feature: Feature }) {
  const stopRef = property(feature, "stopRef");
  const operator = property(feature, "operator");
  const address = property(feature, "address");
  return (
    <div className="gis-detail-domain">
      <dl className="gis-attributes">
        <div><dt>Loại điểm</dt><dd>{property(feature, "category")}</dd></div>
        <div><dt>Địa bàn</dt><dd>{property(feature, "adminUnitName")}</dd></div>
        {stopRef && <div><dt>Mã điểm</dt><dd>{stopRef}</dd></div>}
        {operator && <div><dt>Đơn vị</dt><dd>{operator}</dd></div>}
        {address && <div><dt>Địa chỉ</dt><dd>{address}</dd></div>}
        <div><dt>Kỳ dữ liệu</dt><dd>{formatViDate(property(feature, "asOf"))}</dd></div>
      </dl>
      <p className="gis-small-note">Vị trí tham khảo. Giờ phục vụ và tình trạng hoạt động có thể thay đổi.</p>
    </div>
  );
}
