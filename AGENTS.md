# Hướng dẫn cho AI coding agent

Đọc tệp này trước khi thực hiện thay đổi lớn. Xem [kiến trúc](docs/ARCHITECTURE.md) và tài liệu của module đang sửa. Với Next.js, đối chiếu hướng dẫn đúng phiên bản trong `frontend/node_modules/next/dist/docs/` hoặc tài liệu chính thức.

- `frontend/src/app/` khai báo route và layout. `components/` chứa UI dùng chung, `features/` chứa luồng của từng tính năng, `lib/supabase/` chứa client và quản lý session, `stores/` quản lý trạng thái giao diện.
- `supabase/migrations/` quản lý schema, quyền, RPC và bucket. `supabase/tests/` kiểm tra hành vi cơ sở dữ liệu cục bộ.
- `python-services/` chuẩn bị môi trường phân tích GIS offline. `docs/` lưu hợp đồng và quy trình phát triển.

Đặt tên file theo kebab-case, component theo PascalCase và định danh TypeScript theo camelCase. Giữ strict mode. Thu hẹp dữ liệu bên ngoài bằng kiểm tra kiểu. Chạy `npm run lint`, `npm run typecheck` và `npm run build` trong `frontend/`. Kiểm tra trạng thái loading, error, empty và cấu hình thiếu token khi thay đổi giao diện.

Đưa thao tác Supabase vào repository của feature. Dùng TanStack Query cho dữ liệu server và Zustand cho trạng thái giao diện. Lấy session bằng client SSR và xác định quyền trong RLS. Dùng `auth.uid()` cho quyền theo chủ sở hữu. Dùng role hoặc claim do backend cấp nếu dự án cần quản trị. Giữ service role và mật khẩu ở môi trường server hoặc CLI.

Tạo migration mới bằng `npx --yes supabase@3.4.0 migration new <ten>`. Giữ migration đã chia sẻ bất biến. Kiểm tra migration trên local, chạy `test db` và tạo lại `database.types.ts`. Duyệt diff và mục tiêu trước mọi thao tác ghi vào DEV chung. Tránh sửa schema qua Dashboard, reset remote hoặc chạy migration phá hủy dữ liệu khi chưa được phê duyệt.

Dùng adapter WeMap và xác minh tên package cùng API từ tài liệu hoặc bản SDK cài đặt. Cấu hình token Web ở `.env.local`, dùng token có quyền phù hợp với trình duyệt. Tránh commit credentials, đưa token vào log hoặc thay WeMap bằng nhà cung cấp khác.

Lưu geometry EPSG:4326, GeoJSON theo thứ tự kinh độ rồi vĩ độ. Ghi rõ thời kỳ, nguồn và giấy phép dữ liệu. Không nhập số liệu suy đoán hoặc dữ liệu kiểm thử vào kho dữ liệu dùng chung. Các thuật toán GIS chuyên sâu nằm trong SQL hoặc Python theo khối lượng và cách sử dụng.

Theo [quy trình phát triển](docs/DEVELOPMENT_GUIDE.md) để chạy cơ sở dữ liệu cục bộ và đồng bộ DEV. Thay đổi trong phạm vi yêu cầu, giữ lockfile cùng thay đổi dependency và xác minh đường đi thực tế từ UI tới dịch vụ.
