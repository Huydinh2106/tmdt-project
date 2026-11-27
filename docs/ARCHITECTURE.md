# Kiến trúc

Ứng dụng là một modular monolith. Next.js đảm nhiệm giao diện, server actions và session. Supabase Postgres/PostGIS giữ dữ liệu chuẩn. WeMap cung cấp bản đồ nền và kết xuất lớp GeoJSON. Python dành cho xử lý nặng và nạp dữ liệu theo lô.

| Thành phần | Trách nhiệm |
| --- | --- |
| `app/(dashboard)/page.tsx` | Đọc session và kết xuất dashboard theo cấu hình bản đồ. |
| `app/api/wemap/` | Phục vụ style và tài nguyên bản đồ từ nguồn cố định với token giữ ở server. |
| `app/(auth)/login/`, `features/auth/` | Biểu mẫu đăng nhập bằng email/mật khẩu và server actions đăng nhập, đăng xuất. |
| `features/map/` | Interface nhà cung cấp, adapter WeMap, vòng đời bản đồ, viewport và kết xuất lớp. |
| `features/layers/` | Danh mục, tìm theo tên, bật/tắt lớp và đọc GeoJSON qua RPC. |
| `features/analytics/` | Đọc chỉ tiêu tổng quan, hiển thị thống kê và biểu đồ POI. |
| `lib/supabase/`, `proxy.ts` | Client SSR, client browser, làm mới cookie session và kiểu dữ liệu sinh từ schema. |
| `stores/` | Trạng thái lớp hiển thị. TanStack Query giữ cache dữ liệu theo người dùng và viewport. |
| `supabase/` | PostGIS, Auth, RLS, Data API, RPC và Storage. |
| `python-services/` | Môi trường ETL và phân tích GIS offline. |

Dashboard mở bản đồ nền cho khách. Khi có session, UI đọc danh mục, tổng quan và lớp mà RLS cho phép. Mỗi lần bản đồ dừng di chuyển, những lớp đang bật lấy dữ liệu theo viewport. Bản đồ và Supabase có thể cấu hình độc lập.

Mở rộng với Deck.gl trong `features/map/` sau khi kiểm tra phương thức kết hợp với SDK đang dùng. Interface `MapProvider` giữ UI độc lập với kiểu SDK. Ở giai đoạn tiếp theo, thêm module nhân khẩu học, POI hoặc kịch bản khi có màn hình hoặc nghiệp vụ riêng. Các bảng và chỉ mục đã có để các module đó dùng chung nguồn dữ liệu.
