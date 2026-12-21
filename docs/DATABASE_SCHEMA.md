# Schema dữ liệu

Migrations theo thứ tự tạo PostGIS và bảng, áp dụng quyền cùng Storage, rồi thêm RPC đọc. PostGIS nằm ở schema `extensions`. Nếu DEV đã bật PostGIS ở schema khác, đối chiếu trước khi áp dụng vì migration dùng `extensions.geometry`. Chuẩn geometry là EPSG:4326. Các geometry có GiST index. Bản ghi nguồn cần nguồn thật, mã định danh ổn định và quyền sử dụng phù hợp.

| Bảng | Ý nghĩa |
| --- | --- |
| `profiles` | Một hàng theo mỗi `auth.users.id`, tạo bằng trigger. Chủ sở hữu xem và chỉnh tên hiển thị. |
| `admin_regions` | Vùng kinh tế theo mã và thời kỳ. Ranh giới đa vùng tùy tập dữ liệu. |
| `admin_units` | Phiên bản đơn vị tỉnh/huyện/xã, quan hệ cha và vùng, ranh giới MultiPolygon. Mã có thể tái sử dụng giữa các thời kỳ. Cấp huyện phục vụ lịch sử. |
| `admin_lineage` | Quan hệ nhiều-nhiều giữa các phiên bản đơn vị, ngày hiệu lực, loại thay đổi, nguồn và tỷ lệ diện tích nếu có. |
| `pois` | Điểm quan tâm dùng chung, định danh theo nguồn và mã bên ngoài. Dữ liệu cần ở mức địa điểm/cơ sở được phép chia sẻ. |
| `hanoi_enterprise_locations` | [Địa điểm doanh nghiệp Hà Nội](DATA_SOURCES.md#5-địa-điểm-doanh-nghiệp-hà-nội), khóa `(osm_ref, as_of)`, tọa độ Point 4326, phương pháp xác định vị trí và liên kết đến phường, xã. |
| `demographics_timeseries` | Dân số, số hộ và thu nhập VND/người/tháng theo phiên bản đơn vị, kỳ quan sát và nguồn. |
| `h3_market_grid` | Chỉ số theo ô H3, độ phân giải, kỳ và nguồn, cùng geometry để PostGIS hiển thị và truy vấn. |
| `layer_catalog` | Danh mục lớp dựng sẵn và lớp riêng của từng người dùng. Slug duy nhất. |
| `custom_layer_features` | GeoJSON được lưu thành geometry và thuộc tính JSONB, liên kết với lớp do người dùng sở hữu. |
| `sdss_scenarios` | Kịch bản cá nhân, tên mô hình và tham số có cấu trúc JSON. |
| `ai_conversations` | Danh sách phiên hội thoại **WebGIS AI** riêng theo chủ sở hữu (`owner_id`), hỗ trợ ghim, tiêu đề, địa bàn ngữ cảnh và thống kê tin nhắn tự động qua trigger. |
| `ai_messages` | Lịch sử tin nhắn chi tiết của từng phiên **WebGIS AI**, lưu nội dung Markdown kèm khối trực quan `visuals`, `citations`, `map_actions`, `suggested_follow_ups` và `tool_steps`. |
| `audit_logs` | Dòng sự kiện từ writer được tin cậy. Chưa có luồng nghiệp vụ tạo audit tự động. |

### Lớp doanh nghiệp

Lớp `doanh-nghiep` được khai báo trong ứng dụng để khách có thể xem bản GeoJSON công khai. Khi đăng nhập, ứng dụng ưu tiên `get_hanoi_enterprises()` (SECURITY INVOKER) đọc kỳ mới nhất của các địa điểm được RLS cho phép. Trong thời gian chưa triển khai RPC, chỉ lỗi thiếu hàm `PGRST202` cho phép dùng bản công khai. Công cụ chỉ đọc `search_hanoi_enterprises` của WebGIS AI cũng lọc theo danh sách phường, xã mà phiên được phép xem khi sử dụng bản công khai.

Khi triển khai theo [quy trình Cloud](DEVELOPMENT_GUIDE.md), sau migration `20261220101941` cần nạp cùng kỳ dữ liệu. Từ thư mục gốc, chạy `python-services/.venv/Scripts/python -m etl.hanoi_enterprises --sql-only` trong môi trường đã cài gói ETL, hoặc chạy `.venv/Scripts/python -m etl.hanoi_enterprises --sql-only` trong `python-services/`. Kiểm tra tệp `python-services/.cache/hanoi-enterprises.sql` và dự án đích trước khi nạp tệp bằng CLI. Lệnh nạp là một lần INSERT, bỏ qua khóa trùng, không xóa kỳ cũ. Đối chiếu kỳ 12/12/2026 với 604 điểm, 84 địa bàn và kiểm tra `ST_Covers` theo từng phường, xã. Sinh lại kiểu dữ liệu từ schema đã triển khai.

ETL cần kiểm tra hình học, quan hệ cha/con và tránh khoảng hiệu lực chồng lấn cho cùng mã. Dùng khoảng thời gian dạng `[bắt đầu, kết thúc)`. Bảng H3 lưu chỉ mục dạng chuỗi hex để đi qua PostgreSQL và JavaScript chính xác. Quy trình nạp xác thực ô H3 thật và độ phân giải bằng thư viện H3. Cơ sở dữ liệu hiện dùng PostGIS, chưa dùng h3-pg. Tìm kiếm danh mục hiện chuẩn hóa dấu ở frontend. Khi có tra cứu địa giới server-side, đánh giá `unaccent` và `pg_trgm` cùng chỉ mục phù hợp.

RLS được bật cho 13 bảng. Người dùng đăng nhập có quyền đọc bảng tham chiếu, đọc/chỉnh sửa dữ liệu theo chủ sở hữu ở những bảng cho phép. `service_role` quản lý dữ liệu tham chiếu và audit. `gis-uploads` và `report-exports` là bucket riêng tư. Upload cho phép người dùng quản lý tệp của họ dưới tiền tố `<user-id>/`. Export do backend ghi và người dùng đọc trong tiền tố của mình.
