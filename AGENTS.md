# Hướng dẫn cho AI coding agent

Đọc tệp này trước khi thực hiện thay đổi lớn. Xem [kiến trúc](docs/ARCHITECTURE.md) và tài liệu của module đang sửa. Với Next.js, đối chiếu hướng dẫn đúng phiên bản trong `frontend/node_modules/next/dist/docs/` hoặc tài liệu chính thức.

- `frontend/src/app/` khai báo route và layout. `components/` chứa UI dùng chung, `features/` chứa luồng của từng tính năng, `lib/supabase/` chứa client và quản lý session, `stores/` quản lý trạng thái giao diện.
- `supabase/migrations/` quản lý schema, quyền, RPC và bucket. `supabase/tests/` chứa kiểm thử pgTAP chạy tự động trên GitHub Actions CI (`.github/workflows/verify.yml`).
- `python-services/` chuẩn bị môi trường phân tích GIS offline và ETL nạp dữ liệu lên Supabase Cloud. `docs/` lưu hợp đồng và quy trình phát triển.

Backend của dự án dùng **100% Supabase Cloud** (`tmdt-project` · `ttimfsuhvwvojklwrtbm`). Không cần cài đặt hay khởi chạy Docker / Supabase local trên máy phát triển.

Đặt tên file theo kebab-case, component theo PascalCase và định danh TypeScript theo camelCase. Giữ strict mode. Thu hẹp dữ liệu bên ngoài bằng kiểm tra kiểu. Chạy `npm run lint`, `npm run typecheck` và `npm run build` trong `frontend/`. Kiểm tra trạng thái loading, error, empty và cấu hình thiếu token khi thay đổi giao diện.

Đưa thao tác Supabase vào repository của feature. Dùng TanStack Query cho dữ liệu server và Zustand cho trạng thái giao diện. Lấy session bằng client SSR và xác định quyền trong RLS. Dùng `auth.uid()` cho quyền theo chủ sở hữu. Dùng role hoặc claim do backend cấp nếu dự án cần quản trị. Giữ service role và mật khẩu ở môi trường server hoặc CLI.

Tạo migration mới bằng `npx --yes supabase@3.4.0 migration new <ten>`. Giữ migration đã chia sẻ bất biến. Kiểm tra đối chiếu với Supabase Cloud bằng `npx --yes supabase@3.4.0 migration list --remote` và `npx --yes supabase@3.4.0 db push --dry-run --remote`; duyệt diff và mục tiêu trước khi chạy `db push --remote`, rồi tạo lại `database.types.ts` bằng `gen types --lang typescript --schema public --remote`. Tránh sửa schema trực tiếp qua Dashboard, `db reset --remote` hoặc chạy migration phá hủy dữ liệu khi chưa được phê duyệt.

Dùng adapter WeMap và xác minh tên package cùng API từ tài liệu hoặc bản SDK cài đặt. Cấu hình token Web ở `.env.local`, dùng token có quyền phù hợp với trình duyệt. Tránh commit credentials, đưa token vào log hoặc thay WeMap bằng nhà cung cấp khác.

Khi bổ sung tính năng giao diện, ưu tiên tích hợp vào điểm vào UI sẵn có (như popover Lớp bản đồ) thay vì thêm nút nổi dư thừa. Viết nhãn giao diện ngắn gọn như sản phẩm hoàn chỉnh cho người dùng cuối; không đưa tên thư viện/nhà cung cấp, ghi chú kỹ thuật cho lập trình viên hay nhãn kiểu bản demo vào UI (giữ nguồn và bản quyền ở thanh attribution bản đồ và `docs/`). Trên nền bản đồ vệ tinh, không phủ lớp tô màu bán trong suốt cho ranh giới hành chính, hover hay highlight mà chỉ hiển thị đường viền tương phản rõ nét (vẫn giữ hit-test tương tác).

Lưu geometry EPSG:4326, GeoJSON theo thứ tự kinh độ rồi vĩ độ. Ghi rõ thời kỳ, nguồn và giấy phép dữ liệu. Không nhập số liệu suy đoán hoặc dữ liệu kiểm thử vào kho dữ liệu dùng chung. Các thuật toán GIS chuyên sâu nằm trong SQL hoặc Python theo khối lượng và cách sử dụng.

Theo [quy trình phát triển](docs/DEVELOPMENT_GUIDE.md) để kết nối và đồng bộ Supabase Cloud. Thay đổi trong phạm vi yêu cầu, giữ lockfile cùng thay đổi dependency và xác minh đường đi thực tế từ UI tới dịch vụ.
