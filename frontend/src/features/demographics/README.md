# Module Dân số và thu nhập (Người 2 · `DEM-01`–`DEM-04`)

## Bản đồ phường, xã Hà Nội

Lớp `dan-so` dùng `get_layer_geojson` với cấp xã, mã cha Hà Nội và địa giới ngày 01/07/2025. Sáu kỳ 2020–2025 lấy từ chuỗi ước lượng hiệu chuẩn SAE để so sánh cùng 126 địa bàn. Xem [nguồn và điều kiện sử dụng](../../../../docs/DATA_SOURCES.md). Năm 2025 dùng kỳ bắt đầu ngày 01/07, các năm trước dùng ngày 01/01.

Trong **Lớp bản đồ**, bật **Dân số và thu nhập** rồi chọn chỉ tiêu và năm. Mỗi thang màu lấy ngưỡng dưới tại các vị trí 0%, 20%, 40%, 60%, 80% của dãy số tăng dần, làm tròn xuống chỉ số mảng. Các giá trị bằng nhau cùng nhóm. Giá trị 0 là hợp lệ, dữ liệu thiếu có màu xám. Chú giải dùng cùng ngưỡng với bản đồ. Cùng một sắc độ có thể biểu thị các khoảng khác nhau giữa các năm. Nền vệ tinh chỉ hiện viền.

Mật độ dân số tính bằng dân số chia diện tích km² của đa giác đầy đủ trên ellipsoid, làm tròn đến người/km². Khi đổi địa giới hoặc cập nhật chuỗi, từ `python-services/` chạy `python -m etl.hanoi-demographic-areas` bằng môi trường dự án đã liên kết Cloud. Kiểm tra lại tệp `hanoi-wards.json` dùng chung cho giao diện và công cụ chỉ đọc `get_hanoi_demographic_map`. Tệp chỉ chứa kỳ, tên nguồn và diện tích, các chỉ tiêu vẫn truy vấn theo phiên người dùng.

## Đầu vào đã được Dashboard truyền sẵn
- `selectedAdminUnit`: phiên bản địa bàn (`id` = `admin_units.id`) do người dùng chọn từ bản đồ hoặc tab Địa giới.
- `useFilterStore().demographics` & `setDemographicsFilter({ periodStart, source, metric })` đồng bộ chỉ tiêu và năm với bản đồ. Bộ lọc nguồn trong bảng chi tiết áp dụng cho bảng và biểu đồ của địa bàn.
- `useMapStore().setLayerSetting("dan-so", { visible: true })`: bật/tắt lớp dân số trên WeMap.

## Các việc cần hoàn thiện (theo `docs/product-specification.md`)
1. `DEM-01`: Mặc định chọn kỳ mới nhất của `selectedAdminUnit.id`, hiển thị rõ `period_start`, `period_end` và `source`.
2. `DEM-02`: Hiển thị dân số (`người`), số hộ (`hộ`), thu nhập bình quân (`VND/người/tháng`), phân biệt rõ giá trị `0` với `null` ("Chưa có số liệu").
3. `DEM-03`: Vẽ biểu đồ chuỗi thời gian theo kỳ & phân biệt nguồn khi cùng kỳ có nhiều nguồn; thể hiện khoảng trống dữ liệu.
4. `DEM-04`: Gắn đúng phiên bản địa bàn và đánh dấu mốc biến động địa giới (`admin_lineage`).
