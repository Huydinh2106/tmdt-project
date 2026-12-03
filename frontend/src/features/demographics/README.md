# Module Dân số và thu nhập (Người 2 · `DEM-01`–`DEM-04`)

## Phạm vi sở hữu (không xung đột với nhóm khác)
- Chỉ cần làm việc trong thư mục `frontend/src/features/demographics/` và tạo migration mới riêng khi cần thêm RPC thống kê.
- **Không cần sửa** `map-workspace.tsx`, `map-canvas.tsx`, `detail-drawer.tsx`, `wemap-provider.ts` hay `map-workspace.css` (có thể tạo file `demographics.css` riêng trong thư mục này hoặc dùng Tailwind/CSS variables `--gis-*`).

## Đầu vào đã được Dashboard truyền sẵn
- `selectedAdminUnit`: phiên bản địa bàn (`id` = `admin_units.id`) do người dùng chọn từ bản đồ hoặc tab Địa giới.
- `useFilterStore().demographics` & `setDemographicsFilter({ periodStart, source, metric })`: đồng bộ trực tiếp với lớp `dan-so` trên bản đồ qua `get_layer_geojson`.
- `useMapStore().setLayerSetting("dan-so", { visible: true })`: bật/tắt lớp dân số trên WeMap.

## Các việc cần hoàn thiện (theo `docs/product-specification.md`)
1. `DEM-01`: Mặc định chọn kỳ mới nhất của `selectedAdminUnit.id`, hiển thị rõ `period_start`, `period_end` và `source`.
2. `DEM-02`: Hiển thị dân số (`người`), số hộ (`hộ`), thu nhập bình quân (`VND/người/tháng`), phân biệt rõ giá trị `0` với `null` ("Chưa có số liệu").
3. `DEM-03`: Vẽ biểu đồ chuỗi thời gian theo kỳ & phân biệt nguồn khi cùng kỳ có nhiều nguồn; thể hiện khoảng trống dữ liệu.
4. `DEM-04`: Gắn đúng phiên bản địa bàn và đánh dấu mốc biến động địa giới (`admin_lineage`).
