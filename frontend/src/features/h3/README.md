# Module Lưới thị trường H3 (Minh · `H3-01`–`H3-04`)

## Phạm vi sở hữu (không xung đột với nhóm khác)
- Chỉ làm việc trong `frontend/src/features/h3/` và tạo migration mới riêng khi cần RPC lấy danh sách kỳ/độ phân giải/chỉ số H3.
- **Không cần sửa** `map-workspace.tsx`, `map-canvas.tsx`, `detail-drawer.tsx`, `wemap-provider.ts` hay `map-workspace.css`.

## Đầu vào đã được Dashboard truyền sẵn
- `viewport`: kiểm tra `viewport.zoom >= 8` trước khi tải lưới H3 (`H3-01`).
- `useFilterStore().h3` & `setH3Filter({ periodStart, resolution, source, metric })`: truyền thẳng xuống `get_layer_geojson` (RPC tự trích xuất `metricValue` ra top-level property để WeMap tô màu và phân biệt `0` với `null`).
- `useMapStore().setLayerChoropleth("h3", scale)`: cập nhật dải màu trên WeMap và thanh chú giải trên bản đồ mà không cần sửa `wemap-provider.ts`!

## Các việc cần hoàn thiện (theo `docs/product-specification.md`)
1. `H3-01`: Bật lớp H3, chọn kỳ, đọc chú giải; nhắc phóng to rõ ràng khi `zoom < 8`.
2. `H3-02`: Một lần hiển thị dùng đúng 1 chỉ số, 1 kỳ, 1 độ phân giải và 1 nguồn; mặc định kỳ mới nhất.
3. `H3-03`: Bấm vào ô xem mã H3, giá trị, đơn vị, kỳ, độ phân giải và nguồn.
4. `H3-04`: Phân biệt ô có giá trị `0` với vùng thiếu dữ liệu (`null`) trong cả màu sắc lẫn chi tiết.
