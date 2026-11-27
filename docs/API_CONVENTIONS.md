# Quy ước truy cập dữ liệu

Các truy vấn frontend đi qua repository. Dùng Data API cho truy vấn danh mục đơn giản và dùng RPC cho tính toán tổng hợp hoặc truy vấn không gian. RPC dùng `SECURITY INVOKER`, kiểm tra role với grant thực thi và áp dụng RLS. Chỉ lấy trường cần dùng, truyền AbortSignal từ TanStack Query và hiển thị lỗi thân thiện.

| Hợp đồng | Dữ liệu trả về |
| --- | --- |
| `layer_catalog` | Các trường `slug`, `name`, `description`, `kind`, sắp theo `sort_order` và `slug`. |
| `get_workspace_summary()` | Số lượng đơn vị tỉnh/xã hiện hành, POI, bản ghi nhân khẩu học và tối đa sáu nhóm POI. Phạm vi là toàn bộ dữ liệu tham chiếu người dùng đọc được. |
| `get_layer_geojson(layer_slug, west, south, east, north, map_zoom)` | GeoJSON FeatureCollection theo viewport, tối đa 250 feature. Từ zoom 8 hiển thị xã thay cho tỉnh. Lớp dân số lấy kỳ gần nhất sẵn có cho mỗi đơn vị. Lưới H3 bắt đầu từ zoom 8. |

Viewport dùng độ WGS84, kinh độ trước vĩ độ. RPC dùng bounding box để lọc nhanh, có thể trả geometry vượt ra ngoài khung nhìn. Khi cần phân trang, loại bỏ trùng kỳ dữ liệu theo bộ lọc người dùng hoặc phục vụ tập lớn, bổ sung hợp đồng versioned hoặc vector tiles.

`GET /api/wemap/` phục vụ tài nguyên bản đồ nền từ danh sách đường dẫn của WeMap. Khi thiếu token hoặc đường dẫn ngoài phạm vi, route trả 404. Khi nguồn gặp lỗi, route trả 502 để UI hiển thị trạng thái thử lại.

Đặt ràng buộc tính toàn vẹn trong SQL. Ghi theo quyền người dùng. Mọi vai trò được cấp riêng theo migration và kiểm thử bằng JWT thực tế hoặc role mô phỏng trong giao dịch kiểm thử cục bộ.
