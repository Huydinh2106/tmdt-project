# Quy ước truy cập dữ liệu

Các truy vấn frontend đi qua repository của từng feature (`features/<module>/repository.ts`). Dùng Data API cho truy vấn danh mục đơn giản và dùng RPC cho tính toán tổng hợp hoặc truy vấn không gian. RPC dùng `SECURITY INVOKER`, kiểm tra role với grant thực thi và áp dụng RLS. Chỉ lấy trường cần dùng, truyền `AbortSignal` từ TanStack Query và hiển thị lỗi thân thiện.

| Hợp đồng | Dữ liệu trả về |
| --- | --- |
| `layer_catalog` | Các trường `slug`, `name`, `description`, `kind`, sắp theo `sort_order` và `slug`. |
| `get_workspace_summary()` | Số lượng đơn vị tỉnh/xã hiện hành, POI, bản ghi nhân khẩu học và tối đa sáu nhóm POI. Phạm vi là toàn bộ dữ liệu tham chiếu người dùng đọc được. |
| `search_admin_units(search_query, as_of_date, level_filter, max_results)` | Tìm địa giới theo tên tiếng Việt có/không dấu hoặc mã tại ngày tham chiếu `as_of_date`. Trả về phạm vi ngày sẵn có (`coverage`) và danh sách đơn vị kèm cấp, mã, hiệu lực, đơn vị cha, vùng và `bounds`. |
| `get_admin_unit_detail(unit_id)` | Chi tiết đầy đủ một phiên bản địa bàn gồm metadata, `bounds`, GeoJSON `geometry`, lịch sử biến động (`predecessors`, `successors`) và các phiên bản cùng mã. |
| `get_layer_geojson(layer_slug, west, south, east, north, map_zoom, as_of_date?, admin_level?, filters?)` | GeoJSON `FeatureCollection` theo viewport, tối đa `1500` feature với lớp `admin`/`demographics` (sắp theo khoảng cách từ tâm khung nhìn) và `250` feature với lớp `poi`/`h3`/`custom`. Hỗ trợ ngày tham chiếu, cấp hành chính và bộ lọc JSONB theo lớp (`parentId`, `periodStart`, `source`, `category`, `query`, `adminUnitId`, `resolution`, `metric`). Từ zoom 8 hiển thị xã thay cho tỉnh khi `admin_level` để trống (hoặc lọc xã trực thuộc khi truyền `filters.parentId`); lưới H3 tải từ zoom 8 theo đúng một kỳ dữ liệu. |

Viewport dùng độ WGS84, kinh độ trước vĩ độ. RPC dùng bounding box để lọc nhanh, có thể trả geometry vượt ra ngoài khung nhìn. Các tính năng Người 2–5 thêm RPC nghiệp vụ riêng qua migration mới mà không cần sửa `get_layer_geojson`.

`GET /api/wemap/` phục vụ tài nguyên bản đồ nền từ danh sách đường dẫn của WeMap. Khi thiếu token hoặc đường dẫn ngoài phạm vi, route trả 404. Khi nguồn gặp lỗi, route trả 502 để UI hiển thị trạng thái thử lại.

Đặt ràng buộc tính toàn vẹn trong SQL. Ghi theo quyền người dùng. Mọi vai trò được cấp riêng theo migration và kiểm thử bằng JWT thực tế hoặc role mô phỏng trong giao dịch kiểm thử cục bộ.
