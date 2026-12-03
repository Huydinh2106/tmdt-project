# Tích hợp WeMap

Adapter `features/map/providers/wemap-provider.ts` tải `wemap-gl-js@0.0.4` qua export ESM trong trình duyệt và tạo `Map` từ style vector v2 do WeMap cung cấp. Bản đồ đợi sự kiện `load` trước khi nhận lớp GeoJSON. Adapter quản lý thêm, cập nhật, gỡ lớp và dọn WebGL khi rời trang.

## Cấu hình

Đặt token WeMap vào `WEMAP_WEB_TOKEN` trong `frontend/.env.local`. Route `/api/wemap/` giữ token trên máy chủ và gắn `key` khi gọi API WeMap. Route có danh sách tài nguyên cố định cho style, TileJSON, tile, font và sprite. Các URL tài nguyên trong style được đổi sang cùng origin với ứng dụng. Cấu hình này xử lý lỗi HTTP 403 quan sát được với request trực tiếp từ Edge. Trên Vercel, đặt biến này ở môi trường cần dùng và kiểm tra quyền WeMap cho môi trường triển khai.

Khách dùng phiên minh họa với bản đồ nền Nam Bộ kết xuất bằng SDK WeMap. Khi đã đăng nhập, dashboard dùng bản đồ nền WeMap và GeoJSON theo quyền Supabase. Nếu để trống token hoặc đặt `WEMAP_MODE=mock`, dashboard dùng nền khu vực cho phiên đăng nhập. Nếu tải nền WeMap thất bại, giao diện cho phép thử lại hoặc chuyển sang nền khu vực.

Nền khu vực được đóng gói tại `frontend/public/maps/nam-bo.geojson`. Nguồn là Natural Earth 1:10m, phiên bản 5.1.2, thuộc phạm vi công cộng. Địa giới minh họa theo thời kỳ của bộ dữ liệu nguồn. Điểm quan tâm, dân số và điểm số trên lưới lục giác của phiên minh họa là số liệu giả lập cho kỳ 2024, được tạo ở frontend. [Dữ liệu nguồn](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson) · [Điều khoản sử dụng](https://www.naturalearthdata.com/about/terms-of-use/)

Trong phiên kết nối, KPI và biểu đồ tổng hợp kết quả GeoJSON theo khung nhìn và bộ lọc đang áp dụng. Công tắc và độ đục chỉ điều khiển hiển thị các lớp chuẩn. API trả tối đa 250 đối tượng mỗi lớp. Dashboard báo khi một lớp đạt giới hạn, và lưới H3 thật có dữ liệu từ zoom 8 theo hợp đồng RPC.

## Kiểm tra

Mở dashboard, đợi các nút phóng to/thu nhỏ và kiểm tra bản đồ tải style, TileJSON và vector tiles. Sau khi đăng nhập và có dữ liệu thật, bật/tắt lớp rồi di chuyển bản đồ để kiểm tra cập nhật GeoJSON theo viewport. Đối chiếu phạm vi ranh giới và dữ liệu nền trước khi dùng cho phân tích hoặc xuất kết quả.

- [WeMap SDK với npm](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/web-sdk/guides/get-started/use-with-npm/index.html)
- [Styles vector WeMap v2](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/api-docs/maps/v2/vector-styles/index.html)
- [Thêm nguồn và lớp WeMap](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/web-sdk/guides/map-styles/work-with-sources-and-layers/index.html)
