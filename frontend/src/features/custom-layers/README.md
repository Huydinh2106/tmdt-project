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

## Các việc cần hoàn thiện (theo `docs/product-specification.md`)
1. `AUTH-01`–`AUTH-04`: Hoàn thiện đăng nhập Email OTP và Google OAuth trong `features/auth/` + `app/(auth)/`.
2. `LAYER-01`–`LAYER-02`: Biểu mẫu nhập tệp GeoJSON `FeatureCollection` (Point/LineString/Polygon và Multi*), kiểm tra định dạng, tọa độ WGS84, giới hạn kích thước/số đối tượng, chống tạo trùng khi gửi lại.
3. `LAYER-03`–`LAYER-04`: Đổi tên, bật/tắt, xóa có xác nhận (xử lý lỗi khi xóa thất bại).
4. `LAYER-05`: Đảm bảo cô lập tuyệt đối theo `auth.uid()` (đã có RLS ở DB, kiểm thử với 2 tài khoản).
