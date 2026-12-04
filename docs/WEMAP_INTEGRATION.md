# Tích hợp WeMap

Adapter `features/map/providers/wemap-provider.ts` tải `wemap-gl-js@0.0.4` qua export ESM trong trình duyệt và tạo `Map` từ style vector v2 do WeMap cung cấp ở phạm vi toàn Việt Nam (`[[101.7, 7.0], [118.4, 24.0]]`). Bản đồ đợi sự kiện `load` trước khi nhận lớp GeoJSON, đồng thời quản lý lớp highlight ranh giới, thêm/cập nhật/gỡ lớp, `fitBounds`/`flyTo`, tự động `resize` và dọn WebGL khi rời trang.

## Cấu hình

Đặt token WeMap vào `WEMAP_WEB_TOKEN` trong `frontend/.env.local`. Route `/api/wemap/` giữ token trên máy chủ và gắn `key` khi gọi API WeMap. Route có danh sách tài nguyên cố định cho style, TileJSON, tile, font và sprite. Các URL tài nguyên trong style được đổi sang cùng origin với ứng dụng. Trên Vercel, đặt biến này ở môi trường cần dùng và kiểm tra quyền WeMap cho môi trường triển khai.

Khi có `WEMAP_WEB_TOKEN`, cả khách chưa đăng nhập, môi trường thiếu Supabase lẫn người đã đăng nhập đều mở bản đồ nền WeMap toàn Việt Nam. Khi thiếu token hoặc đặt `WEMAP_MODE=mock`, khung bản đồ mở nền dự phòng toàn Việt Nam ở chế độ mô phỏng. Nếu tải nền WeMap thất bại, giao diện cho phép thử lại hoặc chuyển sang nền dự phòng.

Nền dự phòng sử dụng hình học ranh giới đất liền Việt Nam và lân cận từ `frontend/public/maps/nam-bo.geojson` (nguồn Natural Earth 1:10m, phiên bản 5.1.2, thuộc phạm vi công cộng). [Dữ liệu nguồn](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson) · [Điều khoản sử dụng](https://www.naturalearthdata.com/about/terms-of-use/)

Trong phiên đã đăng nhập, chỉ các lớp đang bật (`visible && opacity > 0`) được gọi `get_layer_geojson` theo khung nhìn và bộ lọc của từng tính năng. API trả tối đa `1500` đối tượng cho lớp địa giới/nhân khẩu học (hỗ trợ lọc xã trực thuộc qua `filters.parentId`) và `250` đối tượng cho lớp POI, H3 và lớp cá nhân; lưới H3 tải từ zoom 8 theo hợp đồng RPC, và chỉ tiêu tổng quan toàn hệ thống lấy từ `get_workspace_summary()`.

## Kiểm tra

Mở dashboard, đợi các nút phóng to/thu nhỏ và kiểm tra bản đồ tải phạm vi toàn Việt Nam (style, TileJSON và vector tiles). Sau khi đăng nhập và có dữ liệu thật, bật/tắt lớp, tra cứu địa giới theo ngày tham chiếu rồi di chuyển bản đồ để kiểm tra cập nhật GeoJSON và lớp highlight.

- [WeMap SDK với npm](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/web-sdk/guides/get-started/use-with-npm/index.html)
- [Styles vector WeMap v2](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/api-docs/maps/v2/vector-styles/index.html)
- [Thêm nguồn và lớp WeMap](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/web-sdk/guides/map-styles/work-with-sources-and-layers/index.html)
