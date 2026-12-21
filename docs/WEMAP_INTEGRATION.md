# Tích hợp WeMap

Adapter `features/map/providers/wemap-provider.ts` tải `wemap-gl-js@0.0.4` qua export ESM trong trình duyệt và tạo `Map` từ style vector v2 do WeMap cung cấp với khung nhìn ban đầu và nút về toàn cảnh cùng dùng phạm vi Hà Nội (`[[105.27, 20.53], [106.09, 21.42]]`). Bản đồ đợi sự kiện `load` trước khi nhận lớp GeoJSON, đồng thời quản lý chuyển nền vector/vệ tinh (`vector`, `hybrid`, `satellite`), lớp highlight ranh giới, thêm/cập nhật/gỡ lớp, `fitBounds`/`flyTo`, tự động `resize` và dọn WebGL khi rời trang.

## Chế độ bản đồ nền & Ảnh vệ tinh Esri World Imagery

Bộ chọn nền `features/map/components/basemap-switcher.tsx` được tích hợp trực tiếp vào popover **Lớp bản đồ** (`features/layers/layer-popover.tsx`), cho phép cả khách lẫn người đã đăng nhập chuyển đổi tức thời (không gọi `setStyle()`, giữ nguyên vị trí camera và các lớp đang bật) giữa 3 chế độ:

- **Bản đồ (`vector`, mặc định):** Hiển thị nền vector WeMap v2 (không gửi request tải ảnh vệ tinh khi chưa chuyển).
- **Vệ tinh + Nhãn (`hybrid`):** Tải lười (lazy-load) nguồn raster **Esri World Imagery** (`maxzoom: 18`, `tileSize: 256`, thứ tự `{z}/{y}/{x}`) nằm ngay dưới các lớp dữ liệu Supabase và giữ lớp nhãn tiếng Việt (`symbol` của WeMap, gồm Hoàng Sa và Trường Sa) ở tầng trên cùng với chữ trắng viền tối dễ đọc.
- **Vệ tinh (`satellite`):** Hiển thị ảnh vệ tinh Esri World Imagery và ẩn nhãn nền, chỉ giữ các lớp dữ liệu phân tích người dùng đang bật phía trên.

Trên chế độ vệ tinh (`hybrid` và `satellite`), lớp địa giới hành chính (`dia-gioi`) cùng trạng thái hover/highlight chỉ vẽ viền ranh giới sắc nét (không phủ màu nền lên ảnh vệ tinh) để giữ hình ảnh vệ tinh trong trẻo. Nếu trình duyệt không tải được tile ảnh vệ tinh, `MapCanvas` hiển thị thông báo nhẹ ở góc trên trái kèm nút quay về **Bản đồ**.

## Lớp đường giao thông Hà Nội

Trong **Lớp bản đồ**, bật **Đường giao thông Hà Nội** ngay dưới bộ chọn nền. Cả khách và người đăng nhập đều dùng được. Mặc định tắt. Adapter chỉ thêm nguồn ô vector khi bật, giữ lớp trên nền và dưới các lớp phân tích, không đổi camera. Tắt lớp sẽ gỡ cả nguồn và các đường viền, giữ nguyên chi tiết vốn có của nền. Nền dự phòng cũng dùng được lớp này khi thiếu token.

Kiểm tra ở toàn cảnh, sau đó phóng tới mức 10 và 12 để thấy lần lượt đường liên khu vực và đường nội bộ. Chuyển qua ba nền, kiểm tra trạng thái công tắc, thử lại khi tải ô lỗi và di chuyển ra ngoài thành phố để kiểm tra khung nhìn trống.

WebGIS AI nhận slug `duong-giao-thong` qua `visibleLayers`, điều khiển bằng `toggleLayer`. Công cụ chỉ đọc `get_hanoi_roads` gọi `get_admin_unit_detail` theo JWT và RLS, sau đó tra mã địa bàn được phép trong bản tổng hợp cùng kỳ với [dữ liệu đường](DATA_SOURCES.md#đường-giao-thông-hà-nội). Hình học và bản tổng hợp đóng gói cùng ứng dụng, không cần nạp từng đoạn đường lên Cloud.

## Cấu hình

Đặt token WeMap vào `WEMAP_WEB_TOKEN` trong `frontend/.env.local`. Route `/api/wemap/` giữ token trên máy chủ và gắn `key` khi gọi API WeMap. Route có danh sách tài nguyên cố định cho style, TileJSON, tile, font và sprite. Các URL tài nguyên trong style được đổi sang cùng origin với ứng dụng. Trên Vercel, đặt biến này ở môi trường cần dùng và kiểm tra quyền WeMap cho môi trường triển khai.

Khi có `WEMAP_WEB_TOKEN`, cả khách chưa đăng nhập, môi trường thiếu Supabase lẫn người đã đăng nhập đều mở bản đồ nền WeMap tại Hà Nội. Khi thiếu token hoặc đặt `WEMAP_MODE=mock`, khung bản đồ mở nền dự phòng tại Hà Nội ở chế độ mô phỏng. Nếu tải nền WeMap thất bại, giao diện cho phép thử lại hoặc chuyển sang nền dự phòng.

Nền dự phòng sử dụng hình học ranh giới đất liền Việt Nam và lân cận từ `frontend/public/maps/nam-bo.geojson` (nguồn Natural Earth 1:10m, phiên bản 5.1.2, thuộc phạm vi công cộng). [Dữ liệu nguồn](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson) · [Điều khoản sử dụng](https://www.naturalearthdata.com/about/terms-of-use/)

Trong phiên đã đăng nhập, chỉ các lớp đang bật (`visible && opacity > 0`) được gọi `get_layer_geojson` theo khung nhìn và bộ lọc của từng tính năng. API trả tối đa `1500` đối tượng cho lớp địa giới/nhân khẩu học (hỗ trợ lọc xã trực thuộc qua `filters.parentId`) và `250` đối tượng cho lớp POI, H3 và lớp cá nhân; lưới H3 tải từ zoom 8 theo hợp đồng RPC, và chỉ tiêu tổng quan toàn hệ thống lấy từ `get_workspace_summary()`.

## Kiểm tra

Mở dashboard, đợi các nút phóng to/thu nhỏ và kiểm tra bản đồ tải phạm vi Hà Nội (style, TileJSON và vector tiles). Mở nút **Lớp bản đồ** ở góc trên bên phải để chuyển thử qua **Vệ tinh + Nhãn** và **Vệ tinh**, xác nhận ảnh Esri World Imagery tải sắc nét không bị lớp màu địa giới phủ mờ, nhãn địa danh Việt Nam nổi rõ ở chế độ Hybrid và không mất trạng thái lớp/camera. Sau khi đăng nhập và có dữ liệu thật, bật/tắt lớp, tra cứu địa giới theo ngày tham chiếu rồi di chuyển bản đồ để kiểm tra cập nhật GeoJSON và lớp highlight.

- [WeMap SDK với npm](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/web-sdk/guides/get-started/use-with-npm/index.html)
- [Styles vector WeMap v2](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/api-docs/maps/v2/vector-styles/index.html)
- [Thêm nguồn và lớp WeMap](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/web-sdk/guides/map-styles/work-with-sources-and-layers/index.html)
