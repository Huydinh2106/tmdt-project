import {
  AdminBoundaryIcon,
  BufferZoneIcon,
  ChartBarIcon,
  CustomLayerIcon,
  H3GridIcon,
  PoiMarkerIcon,
  WebgisAiIcon,
  type AppIconComponent,
} from "@/components/icons";
import type { LeftWorkspaceTab } from "./types/workspace-contracts";

export type LeftModulePlacement = "primary" | "overflow" | "bottom";

export type LeftWorkspaceModuleMeta = {
  id: LeftWorkspaceTab;
  /** Tiêu đề đầy đủ hiển thị trên thanh tiêu đề của panel */
  label: string;
  /** Nhãn ngắn gọn tiếng Việt hiển thị dưới icon trên thanh Rail */
  shortLabel: string;
  /** Chú giải đầy đủ khi di chuột vào icon trên thanh Rail */
  tooltip: string;
  icon: AppIconComponent;
  /** Vị trí phân nhóm trên thanh Rail để mở rộng thêm công cụ mà không tràn chiều dọc */
  placement: LeftModulePlacement;
  /** Slug lớp bản đồ gắn liền với tab (nếu có) để hiện công tắc bật/tắt nhanh trên header */
  linkedLayerSlug?: "dia-gioi" | "poi" | "h3";
  /** Đánh dấu trợ lý điều phối toàn cục để nhấn nhẹ thị giác trên thanh Rail */
  isCopilot?: boolean;
  /** Tab tự quản lý thanh tiêu đề riêng (ví dụ khung hội thoại AI đa phiên) */
  customHeader?: boolean;
};

/**
 * Danh mục khai báo tập trung các module của Panel bên trái.
 * Khi mở rộng thêm tính năng mới (ví dụ Vùng bán kính, Kịch bản mặt bằng, Báo cáo đã lưu),
 * chỉ cần bổ sung cấu hình tại đây với placement "primary" hoặc "overflow".
 */
export const LEFT_WORKSPACE_MODULES: readonly LeftWorkspaceModuleMeta[] = [
  {
    id: "admin",
    label: "Địa bàn",
    shortLabel: "Địa bàn",
    tooltip: "Địa bàn hành chính, nhân khẩu học & so sánh",
    icon: AdminBoundaryIcon,
    placement: "primary",
    linkedLayerSlug: "dia-gioi",
  },
  {
    id: "poi",
    label: "Điểm quan tâm",
    shortLabel: "Địa điểm",
    tooltip: "Điểm quan tâm & cơ sở kinh doanh (POI)",
    icon: PoiMarkerIcon,
    placement: "primary",
    linkedLayerSlug: "poi",
  },
  {
    id: "h3",
    label: "Lưới thị trường H3",
    shortLabel: "Lưới nhiệt",
    tooltip: "Lưới mật độ thị trường lục giác (H3)",
    icon: H3GridIcon,
    placement: "primary",
    linkedLayerSlug: "h3",
  },
  {
    id: "buffer",
    label: "Khảo sát bán kính",
    shortLabel: "Bán kính",
    tooltip: "Khảo sát vùng bán kính, đa vành đai & ước lượng dân cư",
    icon: BufferZoneIcon,
    placement: "primary",
  },
  {
    id: "research",
    label: "Nghiên cứu mặt bằng",
    shortLabel: "Mặt bằng",
    tooltip: "Chấm điểm mặt bằng, tìm cơ hội và tính hòa vốn",
    icon: ChartBarIcon,
    placement: "primary",
  },
  {
    id: "custom-layers",
    label: "Lớp cá nhân",
    shortLabel: "Lớp riêng",
    tooltip: "Lớp dữ liệu GeoJSON riêng của tài khoản",
    icon: CustomLayerIcon,
    placement: "primary",
  },
  {
    id: "ai",
    label: "WebGIS AI",
    shortLabel: "Hỏi AI",
    tooltip: "Trợ lý phân tích không gian WebGIS AI",
    icon: WebgisAiIcon,
    placement: "bottom",
    isCopilot: true,
    customHeader: true,
  },
];

export const PRIMARY_LEFT_MODULES = LEFT_WORKSPACE_MODULES.filter((m) => m.placement === "primary");
export const OVERFLOW_LEFT_MODULES = LEFT_WORKSPACE_MODULES.filter((m) => m.placement === "overflow");
export const BOTTOM_LEFT_MODULES = LEFT_WORKSPACE_MODULES.filter((m) => m.placement === "bottom");

export function getLeftModuleMeta(tab: LeftWorkspaceTab): LeftWorkspaceModuleMeta {
  return LEFT_WORKSPACE_MODULES.find((m) => m.id === tab) ?? LEFT_WORKSPACE_MODULES[0]!;
}
