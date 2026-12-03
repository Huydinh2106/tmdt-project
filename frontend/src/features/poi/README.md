# Module Điểm quan tâm · POI (Người 3 · `POI-01`–`POI-04`)

## Phạm vi sở hữu (không xung đột với nhóm khác)
- Chỉ làm việc trong `frontend/src/features/poi/` và tạo migration mới riêng khi cần RPC tìm kiếm/đếm nhóm POI có phân trang.
- **Không cần sửa** `map-workspace.tsx`, `map-canvas.tsx`, `detail-drawer.tsx`, `wemap-provider.ts` hay `map-workspace.css`.

## Đầu vào đã được Dashboard truyền sẵn
- `selectedAdminUnit`: khi có địa bàn đang chọn và `poi.scope !== "viewport"`, phạm vi tra cứu là địa bàn đó; khi chưa chọn địa bàn, phạm vi là `viewport` bản đồ.
- `useFilterStore().poi` & `setPoiFilter({ query, category, scope })`: đồng bộ trực tiếp xuống `get_layer_geojson` của lớp `poi` (đã hỗ trợ `query` tiếng Việt không dấu, `category`, và `adminUnitId` kể cả fallback `ST_Intersects` khi `admin_unit_id` bị null).
- `useMapStore().focusPoint([lng, lat], 14)` + `onSelectFeature({ layerId: "poi", feature, at })`: di chuyển bản đồ tới điểm và mở `PoiDetail`.

## Các việc cần hoàn thiện (theo `docs/product-specification.md`)
1. `POI-01`: Tìm theo tên tiếng Việt có/không dấu, lọc theo nhóm, xóa bộ lọc, hiển thị rõ nhãn phạm vi đang áp dụng.
2. `POI-02`: Bấm 1 dòng kết quả đưa bản đồ tới vị trí điểm và mở chi tiết (tên, nhóm, tọa độ, nguồn, địa bàn).
3. `POI-03`: RPC đếm tổng số POI theo nhóm trên **toàn bộ tập kết quả** của phạm vi & bộ lọc (độc lập giới hạn 250 điểm trên bản đồ) + danh sách chia trang.
4. `POI-04`: Trạng thái rỗng gắn với phạm vi hiện tại và giữ điều kiện nhập khi lỗi để thử lại.
