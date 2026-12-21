# Giai đoạn 2 — Hướng dẫn nhận việc

Mỗi người chọn một cột còn trống trên bảng tiến độ của nhóm và ghi tên mình. Bấm tên mảng để mở phiếu tương ứng. Có thể bắt đầu ngay với dữ liệu kiểm thử cục bộ. **Không cần đợi cả nhóm qua cùng một mốc.**

| Mảng và phiếu giao việc | Nhánh gợi ý | Việc đầu tiên có thể làm độc lập | Người thử kết quả đầu tiên |
| --- | --- | --- | --- |
| [DL · Nhập Excel](05-nhap-excel.md) | `feat/business-import` | Đọc bảng chi nhánh, hiển thị dòng lỗi và giữ mã có số 0 đầu | VT |
| [VT · Vùng di chuyển](01-isochrone.md) | `feat/isochrone` | Chọn một điểm, thử hai vùng mẫu và kiểm tra khả năng định tuyến | CL |
| [CL · Chồng lấn](02-chong-lan.md) | `feat/coverage-overlap` | Tính phần giao và phần riêng trên hai đa giác mẫu | ML |
| [TM · Thương hiệu và tuyến phố](03-thuong-hieu-tuyen-duong.md) | `feat/brand-analysis` | Nhóm điểm theo chuỗi và tính số cửa hàng mỗi km | ML |
| [ML · Tối ưu mạng lưới](04-toi-uu-mang-luoi.md) | `feat/network-optimization` | Xếp hạng ứng viên bằng lưới hiện có, gửi một mã ô cho TM | CL |

Trưởng nhóm cũng nhận một mảng. Nếu người thử đầu tiên đang bận, nhờ một thành viên khác chạy ca thử ghi trong phiếu. Bên dùng dữ liệu vẫn cần xác nhận lúc ghép thật.

## Bắt đầu từ thư mục gốc

Dùng Node.js 22.18 trở lên để chạy trực tiếp kiểm thử TypeScript. Giữ lại thay đổi cá nhân trước khi chuyển nhánh. Ví dụ cho DL, thay tên nhánh theo bảng nếu nhận mảng khác.

```powershell
git status --short
git fetch origin main
git switch -c feat/business-import origin/main
npm ci --prefix mcp-server
npm run build --prefix mcp-server
npm ci --prefix frontend
npm run test:phase-two --prefix frontend
npm run dev --prefix frontend
```

Kiểm thử mẫu chạy không cần khóa hay tài khoản. Để dùng bản đồ và dữ liệu thật, xem [cấu hình máy](../DEVELOPMENT_GUIDE.md). Không gửi tệp môi trường qua nhóm chat.

## Mở panel riêng

Trong `frontend/src/features/<mảng>/workspace-panel.ts`, nhập component của mảng mình rồi gán nó cho `workspacePanel` thay cho `null`. Ví dụ sau khi đã tạo `business-import-panel.tsx` trong cùng thư mục.

```ts
import type { ComponentType } from "react";
import type { FeaturePanelProps } from "@/features/map/types/workspace-contracts";
import { BusinessImportPanel } from "./business-import-panel";

export const workspacePanel: ComponentType<FeaturePanelProps> = BusinessImportPanel;
```

Dùng [PanelShell và các thành phần chung](../../frontend/src/components/workspace-panel/panel-primitives.tsx). Mở `/map` rồi chọn **Khác**. Mục này tự ẩn khi chưa có mảng nào đăng ký. Chỉ bật panel trong bản ghép khi nội dung đã sử dụng được. Giao diện, CSS, truy vấn và trạng thái riêng nằm trong thư mục của từng mảng.

## Tự cập nhật tiến độ

Mỗi ô đã tích có một kết quả để người khác kiểm tra. Lưu liên kết PR ở cột của mình. Khi một phần bị chặn, ghi rõ cần gì từ ai và tiếp tục phần còn lại.

1. **Giao diện** — Có ảnh hoặc video thao tác, kể cả khi dữ liệu trống.
2. **Chức năng độc lập** — Chạy được ca thử của mảng mình với đầu vào cục bộ.
3. **Dữ liệu thật** — Đối chiếu được một kết quả với nguồn, kỳ và quyền truy cập.
4. **Tích hợp** — Bên nhận chạy lại trên cùng phiên bản và phản hồi bằng kết quả cụ thể.
5. **Nghiệm thu** — Đạt tiêu chí trong phiếu, kiểm thử và rà soát chéo. Tác giả xử lý các lỗi còn mở.

**Gửi kết quả ngay khi phần dùng chung chạy được.** Ví dụ “VT đã trả hai vùng đi bộ 10 phút ở PR số …, commit … . CL thử đổi thứ tự hai điểm và báo lại tổng diện tích. Mình tiếp tục kiểm tra trường hợp mất tuyến.”

- [Dữ liệu dùng chung, cách chạy thử và các điểm bàn giao](00-hop-dong.md)
- [Checklist cho người duyệt và kịch bản chạy cả hệ thống](nghiem-thu.md)
- [Mẫu mô tả pull request](../../.github/PULL_REQUEST_TEMPLATE/phase-2.md)

## Yêu cầu có thể gửi cho Codex

> Đọc AGENTS.md, docs/phase-2/README.md, 00-hop-dong.md và phiếu của mảng tôi nhận. Xem code thật trước khi sửa. Làm mốc tôi chọn trong phạm vi của mảng, dùng bộ mẫu trong kiểm thử nếu đầu vào chưa có. Giữ tương thích với các bên nhận. Không đẩy dữ liệu mẫu lên Cloud. Tự kiểm thử, báo kết quả, giới hạn còn lại và cách để người nhận thử lại.
