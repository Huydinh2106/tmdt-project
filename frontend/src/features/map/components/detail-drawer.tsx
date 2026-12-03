"use client";

import { Crosshair, Layers3, MapPin, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { LayerDefinition } from "@/features/layers/catalog";
import { featureName } from "@/features/layers/geojson";
import type { MapSelection } from "../types/map-provider";

const labels: Record<string, string> = {
  code: "Mã đối tượng", region: "Khu vực", category: "Nhóm", population: "Dân số", households: "Số hộ",
  incomePerCapitaMonthlyVnd: "Thu nhập bình quân (₫/tháng)", periodEnd: "Đến ngày", periodStart: "Từ ngày",
  source: "Nguồn", h3Index: "Mã H3", resolution: "Cấp phân giải", score: "Điểm minh họa", metrics: "Chỉ số",
};
const number = new Intl.NumberFormat("vi-VN");

function formatAttribute(value: unknown): string {
  if (typeof value === "number") return number.format(value);
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (typeof value === "string") return value;
  if (value && typeof value === "object") return JSON.stringify(value);
  return "—";
}

export function DetailDrawer({ selection, layer, close, focus }: {
  selection: MapSelection;
  layer: LayerDefinition | undefined;
  close: () => void;
  focus: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const attributes = Object.entries(selection.feature.properties ?? {})
    .filter(([key, value]) => key !== "name" && value !== null && value !== "");

  return (
    <aside className="gis-detail-drawer" aria-labelledby="detail-heading">
      <div className="gis-section-heading gis-side-heading">
        <MapPin size={18} aria-hidden="true" />
        <h2 id="detail-heading" tabIndex={-1} ref={heading}>Chi tiết đối tượng</h2>
        <button type="button" className="gis-icon" title="Đóng chi tiết" aria-label="Đóng chi tiết" onClick={close}><X size={19} aria-hidden="true" /></button>
      </div>
      <div className="gis-detail-content">
        {layer && <p className="gis-detail-layer"><Layers3 size={14} aria-hidden="true" />{layer.name}</p>}
        <h3>{featureName(selection.feature)}</h3>
        <p className="gis-coordinate">{selection.at[1].toFixed(5)}° N · {selection.at[0].toFixed(5)}° E</p>
        <button type="button" className="gis-neutral-button gis-focus-feature" onClick={focus}><Crosshair size={16} aria-hidden="true" /> Đưa vào tâm bản đồ</button>
        <dl className="gis-attributes">
          <div><dt>Hình học</dt><dd>{{ Point: "Điểm", MultiPoint: "Tập điểm", Polygon: "Vùng", MultiPolygon: "Tập vùng",
            LineString: "Đường", MultiLineString: "Tập đường", GeometryCollection: "Tập hình học" }[selection.feature.geometry.type]}</dd></div>
          {attributes.map(([key, value]) => (
            <div key={key}><dt>{Object.hasOwn(labels, key) ? labels[key] : key}</dt><dd>{formatAttribute(value)}</dd></div>
          ))}
        </dl>
      </div>
    </aside>
  );
}
