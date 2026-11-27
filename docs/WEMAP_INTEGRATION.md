# Tích hợp WeMap

Adapter `features/map/providers/wemap-provider.ts` tải `wemap-gl-js@0.0.4` qua export ESM trong trình duyệt và tạo `Map` từ style vector v2 do WeMap cung cấp. Bản đồ đợi sự kiện `load` trước khi nhận lớp GeoJSON. Adapter quản lý thêm, cập nhật, gỡ lớp và dọn WebGL khi rời trang.

## Cấu hình

Đặt token WeMap vào `WEMAP_WEB_TOKEN` trong `frontend/.env.local`. Route `/api/wemap/` giữ token trên máy chủ và gắn `key` khi gọi API WeMap. Route có danh sách tài nguyên cố định cho style, TileJSON, tile, font và sprite. Các URL tài nguyên trong style được đổi sang cùng origin với ứng dụng. Cấu hình này xử lý lỗi HTTP 403 quan sát được với request trực tiếp từ Edge. Trên Vercel, đặt biến này ở môi trường cần dùng và kiểm tra quyền WeMap cho môi trường triển khai.

Để chạy chế độ mô phỏng, để trống token hoặc đặt `WEMAP_MODE=mock`. Khung mô phỏng cho biết cần cấu hình WeMap và hiển thị danh mục lớp tương ứng với trạng thái Supabase. Token có mặt nhưng SDK, mạng, xác thực hoặc WebGL gặp lỗi sẽ hiển thị trạng thái lỗi và nút tải lại.

## Kiểm tra

Mở dashboard, đợi các nút phóng to/thu nhỏ và kiểm tra bản đồ tải style, TileJSON và vector tiles. Sau khi đăng nhập và có dữ liệu thật, bật/tắt lớp rồi di chuyển bản đồ để kiểm tra cập nhật GeoJSON theo viewport. Đối chiếu phạm vi ranh giới và dữ liệu nền trước khi dùng cho phân tích hoặc xuất kết quả.

- [WeMap SDK với npm](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/web-sdk/guides/get-started/use-with-npm/index.html)
- [Styles vector WeMap v2](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/api-docs/maps/v2/vector-styles/index.html)
- [Thêm nguồn và lớp WeMap](https://github.com/wemap-project/WeMap-Documents/blob/master/docs/web-sdk/guides/map-styles/work-with-sources-and-layers/index.html)
