# Module Tài khoản & Lớp cá nhân (Thư · `AUTH-01`–`AUTH-04`, `LAYER-01`–`LAYER-05`)

## Phạm vi sở hữu (không xung đột với nhóm khác)
- Đăng nhập Email OTP / Google OAuth: `frontend/src/features/auth/` và `frontend/src/app/(auth)/`.
- Quản lý lớp bản đồ GeoJSON cá nhân: `frontend/src/features/custom-layers/`.
- **Không cần sửa** `map-workspace.tsx`, `map-canvas.tsx`, `layer-panel.tsx`, `detail-drawer.tsx` hay `map-workspace.css`.

## Đồng bộ tự động với Dashboard & Bản đồ
- Sau khi tạo / đổi tên / xóa lớp trong `layer_catalog` + `custom_layer_features`, gọi:
  - `queryClient.invalidateQueries({ queryKey: ["layers", userId] })`
  - `queryClient.invalidateQueries({ queryKey: ["layer-geojson", userId] })`
- Danh mục lớp ở sidebar trái và các overlay trên bản đồ WeMap sẽ tự động cập nhật ngay lập tức!
- Để tự động bật lớp vừa nhập: gọi `useMapStore.getState().setLayerSetting(newSlug, { visible: true })`.

## Nhập CSV, màu riêng và xuất GeoJSON
- **Nhập CSV điểm** (`csv-import.ts`): tự nhận dấu phân cách `,` `;` hoặc tab, số thập phân dấu phẩy, cột kinh độ
  `lon/lng/long/longitude/kinh độ/x` và vĩ độ `lat/latitude/vĩ độ/y`; các cột khác thành thuộc tính. Lỗi báo kèm số dòng.
  Sau khi đổi sang FeatureCollection, dùng chung RPC `import_custom_layer`.
- **Màu riêng của lớp**: cột `layer_catalog.color` (`#rrggbb`, NULL = màu mặc định). Toàn app lấy màu qua
  `layerColorOf(layer)` trong `features/layers/catalog.ts`.
- **Xuất GeoJSON**: RPC `export_custom_layer(target_layer_id)` trả toàn bộ đối tượng của lớp (RLS theo chủ lớp).
- Migration: `20261208093923_custom_layer_color_and_export.sql`; test: `supabase/tests/custom_layer_style_export.test.sql`.

## Các việc cần hoàn thiện (theo `docs/product-specification.md`)
1. `AUTH-01`–`AUTH-04`: Hoàn thiện đăng nhập Email OTP và Google OAuth trong `features/auth/` + `app/(auth)/`.
2. `LAYER-01`–`LAYER-02`: Biểu mẫu nhập tệp GeoJSON `FeatureCollection` (Point/LineString/Polygon và Multi*), kiểm tra định dạng, tọa độ WGS84, giới hạn kích thước/số đối tượng, chống tạo trùng khi gửi lại.
3. `LAYER-03`–`LAYER-04`: Đổi tên, bật/tắt, xóa có xác nhận (xử lý lỗi khi xóa thất bại).
4. `LAYER-05`: Đảm bảo cô lập tuyệt đối theo `auth.uid()` (đã có RLS ở DB, kiểm thử với 2 tài khoản).
