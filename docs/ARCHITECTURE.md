# Kiến trúc

Ứng dụng là một modular monolith. Next.js đảm nhiệm giao diện, server actions và session. Supabase Postgres/PostGIS giữ dữ liệu chuẩn. WeMap cung cấp bản đồ nền và kết xuất lớp GeoJSON. Python dành cho xử lý nặng và nạp dữ liệu theo lô.

| Thành phần | Trách nhiệm |
| --- | --- |
| `app/(dashboard)/page.tsx` | Đọc session và kết xuất dashboard theo cấu hình bản đồ. |
| `app/api/wemap/` | Phục vụ style và tài nguyên bản đồ từ nguồn cố định với token giữ ở server. |
| `app/(auth)/login/`, `features/auth/` | Biểu mẫu email OTP và server actions gửi mã, xác minh, đăng xuất. |
| `features/map/` | Interface nhà cung cấp, adapter WeMap toàn Việt Nam, vòng đời bản đồ, highlight, viewport và khung Dashboard. |
| `features/admin-units/` | Tra cứu địa giới hành chính theo tên/mã, ngày tham chiếu, lịch sử biến động và phạm vi phân tích dùng chung. |
| `features/layers/` | Danh mục lớp, tìm lớp tiếng Việt có/không dấu, bật/tắt, độ đục, thứ tự và đọc GeoJSON qua RPC. |
| `features/analytics/` | Đọc chỉ tiêu tổng quan toàn hệ thống (`get_workspace_summary`) và biểu đồ nhóm POI. |
| `features/demographics/` | Module độc lập của Người 2: dân số, số hộ, thu nhập theo phiên bản địa bàn và kỳ. |
| `features/poi/` | Module độc lập của Người 3: tìm kiếm, lọc nhóm và thống kê điểm quan tâm theo phạm vi. |
| `features/h3/` | Module độc lập của Minh: lưới thị trường H3 theo kỳ, độ phân giải, chỉ số và thang màu. |
| `features/custom-layers/` | Module độc lập của Thư: nhập GeoJSON, đổi tên, bật/tắt và xóa lớp cá nhân. |
| `lib/supabase/`, `proxy.ts` | Client SSR, client browser, làm mới cookie session và kiểu dữ liệu sinh từ schema. |
| `stores/` | Trạng thái bản đồ/địa bàn đang chọn (`map-store.ts`) và lát cắt bộ lọc riêng từng module (`filter-store.ts`). |
| `supabase/` | PostGIS, Auth, RLS, Data API, RPC và Storage. |
| `python-services/` | Môi trường ETL và phân tích GIS offline. |

Dashboard mở bản đồ nền cho khách. Khi có session, UI đọc danh mục, tổng quan và lớp mà RLS cho phép. Mỗi lần bản đồ dừng di chuyển, những lớp đang bật lấy dữ liệu theo viewport. Bản đồ và Supabase có thể cấu hình độc lập.

Mở rộng với Deck.gl trong `features/map/` sau khi kiểm tra phương thức kết hợp với SDK đang dùng. Interface `MapProvider` giữ UI độc lập với kiểu SDK. Ở giai đoạn tiếp theo, thêm module nhân khẩu học, POI hoặc kịch bản khi có màn hình hoặc nghiệp vụ riêng. Các bảng và chỉ mục đã có để các module đó dùng chung nguồn dữ liệu.
